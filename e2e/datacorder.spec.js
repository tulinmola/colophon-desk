import {
  SLOW_WAIT,
  blank,
  filesLaidOut,
  pointAt,
  pressInBar,
  settled,
  standAs
} from "./desk_scene.js"
import { expect, test } from "@playwright/test"
import archive from "./archive.js"
import { resolve } from "node:path"

const FIRMWARE = "/js/emulator/firmware.js",
  MACHINE_PROBE = resolve(import.meta.dirname, "machine_probe.js"),
  TEXT_PROBE = resolve(import.meta.dirname, "text_probe.js")

// Where the lid and two of the keys stand on the canvas in the datacorder's
// view, and a place on the monitor's glass where the border shows, as
// fractions of its size.
const LID = { x: 0.5, y: 0.42 },
  PLAY = { x: 0.41, y: 0.81 },
  STOP_EJECT = { x: 0.67, y: 0.75 },
  BORDER = { x: 0.5, y: 0.13 }

// A tape made as the 464's firmware writes one [A], SOFT 968, ch. 8: https://archive.org/details/SOFT968TheAmstrad6128FirmwareManual
// A record is a leader of 2048 one bits, a zero bit, a sync byte — &2C for a header, &16 for data — then 256 bytes, the logical NOT of their CRC high byte first, and a trailer of 32 one bits. The CRC is CCITT's, &1021 from a seed of &FFFF: the manual prints its polynomial "X15 +X12 +X5 +1", and the firmware's checksum is the sixteen-bit one.
// At the faster of the firmware's two speeds a zero bit is two pulses of 167 µs and a one bit two of 333 µs: "The commonly used faster setting is 167 microseconds (2000 baud)".
// The header names the file and gives its block number, that it is the last, its type, its length, where it loads, that it is the first, its length again and its entry, each at its own offset.
// The image is the TZX format's, which the CPC's .cdt is [A]: https://worldofspectrum.net/TZXformat.html — a pause block, then a turbo block for each record carrying its timings in a Spectrum's T-states, 3.5 to the microsecond.
const TZX_SIGNATURE = "ZXTape!\u001a",
  PAUSE_BLOCK = 0x20,
  TURBO_BLOCK = 0x11,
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
function programOf(tokens) {
  const line = [0x0a, 0x00, ...tokens, 0x00],
    length = line.length + 2

  return Buffer.from([length, 0x00, ...line, 0x00, 0x00])
}

function printing(word) {
  const quoted = Buffer.from(`"${word}"`, "latin1")

  return programOf([0xbf, 0x20, ...quoted])
}

function bordering(colour) {
  return programOf([0x82, 0x20, 0x19, colour])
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
    bytes = Buffer.concat([
      Buffer.from([sync]),
      segment,
      Buffer.from([checksum >> 8, checksum & 0xff]),
      Buffer.alloc(TRAILER, 0xff)
    ])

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

function tapeOf(name, program) {
  const header = Buffer.alloc(64)

  header.write(name, 0, "latin1")
  header[16] = 1
  header[17] = 0xff
  header.writeUInt16LE(program.length, 19)
  header.writeUInt16LE(BASIC_START, 21)
  header[23] = 0xff
  header.writeUInt16LE(program.length, 24)

  const opening = Buffer.from([...Buffer.from(TZX_SIGNATURE, "latin1"), 1, 20]),
    pause = Buffer.from([PAUSE_BLOCK, LEAD_IN & 0xff, LEAD_IN >> 8])

  return Buffer.concat([
    opening,
    pause,
    record(HEADER_SYNC, header, BETWEEN_RECORDS),
    record(DATA_SYNC, program, AFTER_DATA)
  ])
}

const OCTETS = "application/octet-stream",
  PRINTING = tapeOf("WORD", printing("LOADED")),
  // The firmware's colour 26 is its brightest white.
  WHITE_BORDER = { name: "border.cdt", mimeType: OCTETS, buffer: tapeOf("BORDER", bordering(26)) }

// A stream writes in ink 1 at start-up, which starts as colour 24, the
// firmware's characters from &3800, mode 1: machine.spec.js says where each
// comes from.
const CPC_TEXT = { pens: [0x0a], matrices: 0x3800, pixel: 2 }

// Places along the tape, in milliseconds: the image's lead-in is 3 seconds of
// silence, which ends 5.7 seconds in behind the leader tape the emulator's
// tzx.c plays first, and the header's record about 2 seconds after it, inside
// the data's leader.
const INTO_LEAD_IN = 4000,
  PAST_HEADER = 8500

// How long the machine is left once the tape plays: the leader tape, the lead
// in, two records of 2048 bits of leader and 259 bytes each, and the program's
// run, at most, with room.
const LOADING = 20000

// RUN" is CONTROL and the small ENTER, which the user instructions give for
// loading the first program on a tape, and the firmware then asks for PLAY and
// a key: https://archive.org/details/cpc464.en. It empties the keyboard as it
// asks, so the key waits a second behind.
const RUN_TAPE = [["ControlLeft", "NumpadEnter"], 1000, "Space"]

// A 464 run with nothing drawn, given a tape wound to a place and asked to
// load it, then left for a while again and again, its head on the tape or not
// through each: the lines it shows after each.
function loadOnMachine(page, tape, { windTo = 0, playing }) {
  return page.evaluate(
    async function ([
      machineUrl,
      textUrl,
      firmwareUrl,
      encoded,
      windingTo,
      heads,
      strokes,
      waiting,
      reading
    ]) {
      const { default: machineAtPrompt } = await import(machineUrl),
        { default: readText } = await import(textUrl),
        { default: fetchFirmware } = await import(firmwareUrl),
        { machine, run, type } = await machineAtPrompt("cpc464", "en"),
        firmware = await fetchFirmware("cpc464"),
        decoded = atob(encoded),
        bytes = Uint8Array.from(decoded, letter => letter.charCodeAt(0)),
        seen = []

      machine.insertTape(bytes)
      machine.windTape(windingTo)
      type(strokes)

      for (const onTape of heads) {
        machine.engageTape(onTape)
        run(waiting)

        const lines = await readText(machine.picture, firmware, reading)

        seen.push(lines.map(line => line.trim()).filter(line => line != ""))
      }

      machine.dispose()

      return seen
    },
    [
      `/@fs${MACHINE_PROBE}`,
      `/@fs${TEXT_PROBE}`,
      FIRMWARE,
      tape.toString("base64"),
      windTo,
      playing,
      RUN_TAPE,
      LOADING,
      CPC_TEXT
    ]
  )
}

test("a 464 loads the program on a tape while PLAY holds the head on it, and not before", async function ({
  page
}) {
  await blank(page)

  const [waiting, played] = await loadOnMachine(page, PRINTING, { playing: [false, true] })

  expect(waiting).toContain("Press PLAY then any key:")
  expect(waiting).not.toContain("LOADED")
  expect(played).toContain("LOADED")
})

test("a tape wound into its lead-in still loads, and one wound past its header has nothing to load", async function ({
  page
}) {
  await blank(page)

  const [intoLeadIn] = await loadOnMachine(page, PRINTING, {
      windTo: INTO_LEAD_IN,
      playing: [true]
    }),
    [pastHeader] = await loadOnMachine(page, PRINTING, { windTo: PAST_HEADER, playing: [true] })

  expect(intoLeadIn).toContain("LOADED")
  expect(pastHeader).not.toContain("LOADED")
})

// What a pixel of the picture may stand above the dark it started from before
// it counts as lit.
const LIT = 40

async function standListening(page) {
  const laidOut = filesLaidOut(page)

  await page.emulateMedia({ reducedMotion: "reduce" })
  await standAs(page, 'computer="cpc464" monitor="ctm644"')
  await pressInBar(page, "Datacorder")

  return laidOut
}

async function clickAt(page, place) {
  const point = await pointAt(page, place)

  await page.mouse.click(point.x, point.y)
}

async function chooseAtLid(page, laidOut, file) {
  laidOut.push(file)
  await clickAt(page, LID)
}

async function borderLight(page) {
  const point = await pointAt(page, BORDER),
    shot = await page.screenshot({ clip: { x: point.x, y: point.y, width: 1, height: 1 } }),
    pixels = await page.evaluate(async function (encoded) {
      const image = new Image()

      image.src = `data:image/png;base64,${encoded}`
      await image.decode()

      const canvas = new OffscreenCanvas(1, 1),
        context = canvas.getContext("2d")

      context.drawImage(image, 0, 0)

      return Array.from(context.getImageData(0, 0, 1, 1).data)
    }, shot.toString("base64")),
    [red, green, blue] = pixels

  return Math.max(red, green, blue)
}

test("a tape chosen at the lid goes into the datacorder, and the program on it runs once PLAY is pressed", async function ({
  page
}) {
  const allowed = SLOW_WAIT.timeout * 6

  test.setTimeout(allowed)

  const laidOut = await standListening(page),
    controls = page.locator("colophon-desk-controls"),
    held = page.locator(".holder[data-view='datacorder'] output")

  await chooseAtLid(page, laidOut, WHITE_BORDER)
  await expect(held).toHaveText("border.cdt")
  await pressInBar(page, "Screen")

  const dark = await borderLight(page)

  await controls.focus()
  await page.keyboard.down("Control")
  await page.keyboard.press("NumpadEnter")
  await page.keyboard.up("Control")
  await settled(page)
  await pressInBar(page, "Datacorder")
  await clickAt(page, PLAY)
  await pressInBar(page, "Screen")
  await page.keyboard.press("Space")
  await expect.poll(() => borderLight(page), { timeout: allowed }).toBeGreaterThan(dark + LIT)
})

test("a file that is not a tape is refused", async function ({ page }) {
  const laidOut = await standListening(page),
    notice = page.locator("output[name='datacorder']"),
    notATape = { ...WHITE_BORDER, name: "notes.cdt", buffer: Buffer.from("notes") }

  await chooseAtLid(page, laidOut, notATape)
  await expect(notice).toHaveText(
    "notes.cdt was refused: carries no .cdt signature, and a bare .tap is a Spectrum's alone"
  )
})

test("an archive holding a tape puts that tape in, under its own name", async function ({ page }) {
  const laidOut = await standListening(page),
    held = page.locator(".holder[data-view='datacorder'] output"),
    zipped = archive("cpc-power.zip", [
      { name: "readme.txt", contents: Buffer.from("notes") },
      { name: "BORDER.CDT", contents: WHITE_BORDER.buffer }
    ])

  await chooseAtLid(page, laidOut, zipped)
  await expect(held).toHaveText("BORDER.CDT", SLOW_WAIT)
})

test("an archive holding a tape, dropped on a 464 with a DDI-1 beside it, goes into the datacorder", async function ({
  page
}) {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await standAs(page, 'computer="cpc464" monitor="ctm644" drive="ddi1"')

  const controls = page.locator("colophon-desk-controls"),
    held = page.locator(".holder[data-view='datacorder'] output"),
    zipped = archive("cpc-power.zip", [{ name: "BORDER.CDT", contents: WHITE_BORDER.buffer }]),
    bytes = Array.from(zipped.buffer),
    carried = await page.evaluateHandle(
      function ([name, contents]) {
        const transfer = new DataTransfer(),
          file = new File([new Uint8Array(contents)], name)

        transfer.items.add(file)

        return transfer
      },
      [zipped.name, bytes]
    )

  await controls.dispatchEvent("dragenter", { dataTransfer: carried })
  await controls.dispatchEvent("drop", { dataTransfer: carried })
  await expect(held).toHaveText("BORDER.CDT", SLOW_WAIT)
})

test("STOP/EJECT lets PLAY up first, and only pressed again opens the lid", async function ({
  page
}) {
  const laidOut = await standListening(page),
    held = page.locator(".holder[data-view='datacorder'] output")

  await chooseAtLid(page, laidOut, WHITE_BORDER)
  await expect(held).toHaveText("border.cdt")
  await clickAt(page, PLAY)
  await clickAt(page, STOP_EJECT)
  await expect(held).toHaveText("border.cdt")
  await clickAt(page, STOP_EJECT)
  await expect(held).toHaveText("empty")
})

test("with nothing down, STOP/EJECT opens the lid at once", async function ({ page }) {
  const laidOut = await standListening(page),
    held = page.locator(".holder[data-view='datacorder'] output")

  await chooseAtLid(page, laidOut, WHITE_BORDER)
  await expect(held).toHaveText("border.cdt")
  await clickAt(page, STOP_EJECT)
  await expect(held).toHaveText("empty")
})
