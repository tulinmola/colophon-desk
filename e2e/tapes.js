import { resolve } from "node:path"

const FIRMWARE = "/js/emulator/firmware.js",
  MACHINE_PROBE = resolve(import.meta.dirname, "machine_probe.js"),
  TEXT_PROBE = resolve(import.meta.dirname, "text_probe.js")

// How long a machine is left each time a tape plays to it: the leader tape the
// emulator's tzx.c plays first, a CPC's lead in and two records or a
// Spectrum's two blocks of pilot, bytes and pause, and the program's run, at
// most, with room.
const PLAYING = 20000

// A .tzx opens with its signature and the version it was written to, 1.20; a
// pause block asks for silence, and of none, stops a Spectrum's tape [A]:
// https://worldofspectrum.net/TZXformat.html
const TZX_SIGNATURE = Buffer.from("ZXTape!\u001a", "latin1"),
  TZX_OPENING = Buffer.from([...TZX_SIGNATURE, 1, 20]),
  PAUSE_BLOCK = 0x20

// A tape made as the 464's firmware writes one [A], SOFT 968, ch. 8: https://archive.org/details/SOFT968TheAmstrad6128FirmwareManual
// A record is a leader of 2048 one bits, a zero bit, a sync byte — &2C for a header, &16 for data — then 256 bytes, the logical NOT of their CRC high byte first, and a trailer of 32 one bits. The CRC is CCITT's, &1021 from a seed of &FFFF: the manual prints its polynomial "X15 +X12 +X5 +1", and the firmware's checksum is the sixteen-bit one.
// At the faster of the firmware's two speeds a zero bit is two pulses of 167 µs and a one bit two of 333 µs: "The commonly used faster setting is 167 microseconds (2000 baud)".
// The header names the file and gives its block number, that it is the last, its type, its length, where it loads, that it is the first, its length again and its entry, each at its own offset.
// The image is the TZX format's, which the CPC's .cdt is [A]: https://worldofspectrum.net/TZXformat.html — a pause block, then a turbo block for each record carrying its timings in a Spectrum's T-states, 3.5 to the microsecond.
const TURBO_BLOCK = 0x11,
  HEADER_SYNC = 0x2c,
  DATA_SYNC = 0x16,
  SEGMENT = 256,
  LEADER_PULSES = 4096,
  TRAILER = 4,
  ZERO_PULSE = 583,
  ONE_PULSE = 1167,
  LEAD_IN = 3000,
  BETWEEN_RECORDS = 15,
  AFTER_DATA = 2000,
  BASIC_START = 0x0170

// One line of Locomotive BASIC as the 464 keeps it in memory: its length, its
// number, its tokens and its end, then two zeros ending the program; PRINT is
// &BF and BORDER &82 [E], read on the firmware's keyword table, and the
// machine runs the line.
function cpcProgramOf(tokens) {
  const line = [0x0a, 0x00, ...tokens, 0x00],
    length = line.length + 2

  return Buffer.from([length, 0x00, ...line, 0x00, 0x00])
}

function cpcPrinting(word) {
  const quoted = Buffer.from(`"${word}"`, "latin1")

  return cpcProgramOf([0xbf, 0x20, ...quoted])
}

function cpcBordering(colour) {
  return cpcProgramOf([0x82, 0x20, 0x19, colour])
}

function crc(bytes) {
  let sum = 0xffff

  for (const byte of bytes) {
    sum ^= byte << 8

    for (let bit = 0; bit < 8; bit++) {
      const carried = (sum & 0x8000) != 0

      sum = carried ? ((sum << 1) ^ 0x1021) & 0xffff : (sum << 1) & 0xffff
    }
  }

  return ~sum & 0xffff
}

function record(sync, contents, pause) {
  const segment = Buffer.alloc(SEGMENT),
    block = Buffer.alloc(0x13)

  contents.copy(segment)

  const checksum = crc(segment),
    synced = Buffer.from([sync]),
    summed = Buffer.from([checksum >> 8, checksum & 0xff]),
    trailer = Buffer.alloc(TRAILER, 0xff),
    bytes = Buffer.concat([synced, segment, summed, trailer])

  block[0] = TURBO_BLOCK
  block.writeUInt16LE(ONE_PULSE, 0x01)
  block.writeUInt16LE(ZERO_PULSE, 0x03)
  block.writeUInt16LE(ZERO_PULSE, 0x05)
  block.writeUInt16LE(ZERO_PULSE, 0x07)
  block.writeUInt16LE(ONE_PULSE, 0x09)
  block.writeUInt16LE(LEADER_PULSES, 0x0b)
  block[0x0d] = 8
  block.writeUInt16LE(pause, 0x0e)
  block.writeUIntLE(bytes.length, 0x10, 3)

  return Buffer.concat([block, bytes])
}

function cpcTapeOf(name, program) {
  const header = Buffer.alloc(64)

  header.write(name, 0, "latin1")
  header[16] = 1
  header[17] = 0xff
  header.writeUInt16LE(program.length, 19)
  header.writeUInt16LE(BASIC_START, 21)
  header[23] = 0xff
  header.writeUInt16LE(program.length, 24)

  const pause = Buffer.from([PAUSE_BLOCK, LEAD_IN & 0xff, LEAD_IN >> 8])

  return Buffer.concat([
    TZX_OPENING,
    pause,
    record(HEADER_SYNC, header, BETWEEN_RECORDS),
    record(DATA_SYNC, program, AFTER_DATA)
  ])
}

// A tape as the 48K's own SAVE writes one: each block opens with its flag, 0
// for a header and FF for data, and closes with its parity, every byte before
// it XORed together from the flag on [C], SA-BYTES:
// https://skoolkid.github.io/rom/asm/04C2.html. A program's header holds its
// type, 0, its name in ten letters, the length of the program and its
// variables, the line it runs from and the length of the program alone, at
// IX+00, +01, +0B, +0D and +0F [C], SAVE-ETC:
// https://skoolkid.github.io/rom/asm/0605.html
// In a .tap each block is preceded by "two bytes specifying how many bytes
// will follow" [C]: https://worldofspectrum.org/faq/reference/formats.htm; in a
// .tzx the standard block carries one whole at the ROM's timings, its pause
// after it first [A], the TZX format above.
const HEADER_FLAG = 0x00,
  DATA_FLAG = 0xff,
  PROGRAM = 0,
  NAME_LETTERS = 10,
  LINE = 10,
  RUN_FROM = LINE,
  STANDARD_BLOCK = 0x10,
  PAUSE_AFTER = 1000

// One line of Sinclair BASIC as the 48K keeps it: its number, the more
// significant byte first, the length of its text and ENTER, the text and
// ENTER; a number written in it is followed by CHR$ 14 and its five bytes, a
// whole one's being 0, its sign, its less and more significant bytes and 0
// [A], ch. 24, "Each line of BASIC program has the form:":
// https://worldofspectrum.org/ZXBasicManual/zxmanchap24.html. PRINT, PAPER,
// BORDER and CLS are the keywords with codes 245, 218, 231 and 251 [A],
// appendix A: https://worldofspectrum.org/ZXBasicManual/zxmanappa.html; and 4
// is green [A], ch. 16: https://worldofspectrum.org/ZXBasicManual/zxmanchap16.html
const PRINT_TOKEN = 0xf5,
  PAPER_TOKEN = 0xda,
  BORDER_TOKEN = 0xe7,
  CLS_TOKEN = 0xfb,
  NUMBER = 0x0e,
  ENTER = 0x0d,
  GREEN = 4

function spectrumLineOf(text) {
  const line = Buffer.from([...text, ENTER]),
    opening = Buffer.alloc(4)

  opening.writeUInt16BE(LINE, 0)
  opening.writeUInt16LE(line.length, 2)

  return Buffer.concat([opening, line])
}

function spectrumPrinting(word) {
  const quoted = Buffer.from(`"${word}"`, "latin1")

  return spectrumLineOf([PRINT_TOKEN, ...quoted])
}

function written(number) {
  const decimal = String(number),
    digits = Buffer.from(decimal, "latin1")

  return [...digits, NUMBER, 0, 0, number & 0xff, number >> 8, 0]
}

// BORDER 4: PAPER 4: CLS, which leaves the whole glass green.
function spectrumGreening() {
  const colon = ":".charCodeAt(0)

  return spectrumLineOf([
    BORDER_TOKEN,
    ...written(GREEN),
    colon,
    PAPER_TOKEN,
    ...written(GREEN),
    colon,
    CLS_TOKEN
  ])
}

function savedBlock(flag, contents) {
  const bytes = Buffer.from([flag, ...contents])

  let parity = 0

  for (const byte of bytes) {
    parity ^= byte
  }

  const closing = Buffer.from([parity])

  return Buffer.concat([bytes, closing])
}

function blocksOf(name, program) {
  const header = Buffer.alloc(17, 0x20),
    padded = name.padEnd(NAME_LETTERS)

  header[0] = PROGRAM
  header.write(padded, 1, "latin1")
  header.writeUInt16LE(program.length, 11)
  header.writeUInt16LE(RUN_FROM, 13)
  header.writeUInt16LE(program.length, 15)

  return [savedBlock(HEADER_FLAG, header), savedBlock(DATA_FLAG, program)]
}

function spectrumTapOf(name, program) {
  const blocks = blocksOf(name, program).map(function (bytes) {
    const length = Buffer.alloc(2)

    length.writeUInt16LE(bytes.length)

    return Buffer.concat([length, bytes])
  })

  return Buffer.concat(blocks)
}

function standard(bytes) {
  const heading = Buffer.alloc(5)

  heading[0] = STANDARD_BLOCK
  heading.writeUInt16LE(PAUSE_AFTER, 1)
  heading.writeUInt16LE(bytes.length, 3)

  return Buffer.concat([heading, bytes])
}

// The same two blocks, with a stop marked between them, as a multiload marks
// one between its parts.
function spectrumStoppingOf(name, program) {
  const [header, data] = blocksOf(name, program),
    stop = Buffer.from([PAUSE_BLOCK, 0, 0]),
    headed = standard(header),
    followed = standard(data)

  return Buffer.concat([TZX_OPENING, headed, stop, followed])
}

// A computer run with nothing drawn, given a tape wound to a place and typed
// at, then left for a while again and again, its head on the tape or not
// through each: after each, the lines it shows, whether its tape stands where
// its image marks a stop, and whether it lets a recorder's motor run.
function playOnMachine(page, { computer, tape, windTo = 0, strokes, playing, reading }) {
  return page.evaluate(
    async function ([
      machineUrl,
      textUrl,
      firmwareUrl,
      chosen,
      encoded,
      windingTo,
      typed,
      heads,
      waiting,
      read
    ]) {
      const { default: machineAtPrompt } = await import(machineUrl),
        { default: readText } = await import(textUrl),
        { default: fetchFirmware } = await import(firmwareUrl),
        { machine, run, type } = await machineAtPrompt(chosen, "en"),
        firmware = await fetchFirmware(chosen),
        decoded = atob(encoded),
        bytes = Uint8Array.from(decoded, letter => letter.charCodeAt(0)),
        seen = []

      machine.insertTape(bytes)
      machine.windTape(windingTo)
      type(typed)

      for (const onTape of heads) {
        machine.engageTape(onTape)
        run(waiting)

        const lines = await readText(machine.picture, firmware, read),
          shown = lines.map(line => line.trim()).filter(line => line != ""),
          halted = machine.tapeHalted(),
          motor = machine.motorAllowed()

        seen.push({ shown, halted, motor })
      }

      machine.dispose()

      return seen
    },
    [
      `/@fs${MACHINE_PROBE}`,
      `/@fs${TEXT_PROBE}`,
      FIRMWARE,
      computer,
      tape.toString("base64"),
      windTo,
      strokes,
      playing,
      PLAYING,
      reading
    ]
  )
}

const OCTETS = "application/octet-stream"

// The programs the tests load, each printing LOADED or turning the glass white
// or green; the firmware's colour 26 is its brightest white.
const CPC_PRINTS = cpcPrinting("LOADED"),
  CPC_WHITENS = cpcBordering(26),
  SPECTRUM_PRINTS = spectrumPrinting("LOADED"),
  SPECTRUM_GREENS = spectrumGreening()

// The tapes they are loaded from, a Spectrum's among them stopping between its
// blocks, and two as files a reader would offer.
const CPC_PRINTING = cpcTapeOf("WORD", CPC_PRINTS),
  CPC_WHITE = cpcTapeOf("BORDER", CPC_WHITENS),
  CPC_WHITE_BORDER = { name: "border.cdt", mimeType: OCTETS, buffer: CPC_WHITE },
  SPECTRUM_PRINTING = spectrumTapOf("word", SPECTRUM_PRINTS),
  SPECTRUM_STOPPING = spectrumStoppingOf("word", SPECTRUM_PRINTS),
  SPECTRUM_GREEN_TAPE = spectrumTapOf("green", SPECTRUM_GREENS),
  SPECTRUM_GREEN = { name: "green.tap", mimeType: OCTETS, buffer: SPECTRUM_GREEN_TAPE }

export {
  CPC_PRINTING,
  CPC_WHITE_BORDER,
  SPECTRUM_GREEN,
  SPECTRUM_PRINTING,
  SPECTRUM_STOPPING,
  playOnMachine
}
