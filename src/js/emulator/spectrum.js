import {
  CAPS_SHIFT,
  KEY_GUIDE,
  KEY_MATRIX,
  PLUS2_KEY_MATRIX,
  PLUS2_TAPPING,
  SYMBOL_SHIFT,
  TAPPING
} from "./spectrum_keys"
import Machine from "./machine"
import createModule from "./module"
import fetchFirmware from "./firmware"

// Where the 48 BASIC ROM keeps what its keys give, and how it reads them [C],
// The Complete Spectrum ROM Disassembly: the token table at 0095, each token
// ending in a code with bit 7 set, the first standing for no token:
// https://skoolkid.github.io/rom/asm/0095.html; the main key table at 0205, in
// the order its keys are scanned in, each bit from the fifth down and in each
// the half rows from the last: https://skoolkid.github.io/rom/asm/0205.html;
// the tables after it as K_DECODE reaches them, adding a key's main code to a
// base: https://skoolkid.github.io/rom/asm/0333.html; and the mode it decodes
// in, from MODE and from FLAGS bit 3, which OUT_CURS sets from bit 2 as it
// prints the cursor, with FLAGS2 bit 3 for capitals:
// https://skoolkid.github.io/rom/asm/18E1.html
const ROM = { tokens: 0x0095, mainKeys: 0x0205 },
  BASES = {
    extended: 0x01eb,
    extendedShifted: 0x0205,
    symbolShifted: 0x0229,
    extendedDigits: 0x0254
  },
  SYSTEM = { flags: 0x5c3b, mode: 0x5c41, flags2: 0x5c6a },
  FIRST_TOKEN = 0xa5,
  NO_TOKEN = 0xbf,
  LAST_OF_TOKEN = 0x80,
  LETTER_MODE = 0b1000,
  CAPS_LOCKED = 0b1000,
  // The codes its own characters take where ASCII has others.
  CHARACTERS = { 0x5e: "↑", 0x60: "£", 0x7f: "©" }

// A sample is the ULA's four bits, brightness over green, red and blue:
// ula.h in the emulator.
const SAMPLE_CODES = 16,
  BRIGHT = 0b1000,
  GUNS = [0b0010, 0b0100, 0b0001]

// The +2's RGB socket takes each gun through a 75R of RN1, and BRIGHT into all three through R12–R14, 75R, and D9–D11, which pull a lit gun down while BRIGHT is low and leave an unlit one at nothing [A], the +2's service manual p. 7: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Repair/Service%20Manual%20%2B2.pdf. A gun stands at nothing, at its full with BRIGHT up, or below that without it.
// How far below was never measured on the +2's ULA, the 7K010. Farrow measured the 128's, the 7C001, under load [D], 128_rgb.pdf p. 17: https://web.archive.org/web/20111215233655/http://mts.speccy.cz:80/doc/128_rgb.pdf, and on that curve, through the same parts into 75 Ω, a lit gun gives about 1.02 V with BRIGHT up and 0.84 to 1.0 of that without, by how low BRIGHT and the diode stand [E], weak. With a 1N4148's 0.62 V over a low of 0.2 V, figures of their kind, it gives 0.91, which is taken, a guess.
const PLUS2_GUESSES = { normalLevel: 0.91 }

// What the +2's RGB socket carries for one sample, each gun as a share of
// what it gives with BRIGHT up.
const PLUS2_SIGNALS = {
  RGB: function ({ code, settings }) {
    const bright = (code & BRIGHT) != 0,
      level = bright ? 1 : settings.normalLevel.value

    return GUNS.map(function (gun) {
      const lit = (code & gun) != 0

      return lit ? level : 0
    })
  }
}

// Each Spectrum in each language its keys were lettered in, with its firmware,
// how the host boots it before a kind of display, where the reader's keys land
// on its matrix, what its sockets give a monitor and the guesses that rests on,
// and the full scale of what it sounds before each kind of display, in tenths
// of a millivolt.
const SPECTRUMS = {
  // It has no socket for a monitor. Its sound is the voltage across its own loudspeaker, at most 2.30V with both bits up, as spectrum_sound gives it; full scale stands above it by more than the tenth a band-limited step overshoots by, as the player takes it.
  spectrum48: {
    versions: { en: "spectrum48" },
    boot: module => module._desk_boot_spectrum48(),
    keyMatrix: KEY_MATRIX,
    tapping: TAPPING,
    signals: {},
    guesses: {},
    fullScaleBefore: { television: 26000 }
  },
  // Before a television its sound is what it sends the set, the voltage at the MC1376's audio input as spectrum_sound gives it, at most 2.56V with every channel of the sound chip silent and the beeper's bits and the tape's line up; full scale stands a tenth above [E].
  // Before a monitor it is heard at its SOUND socket: "If the monitor has an audio input, then this should be connected to the SOUND socket at the back of the +2" [A], user manual p. 199: https://archive.org/download/sinclair-zx-spectrum-plus-2-manual/page/n199.jpg, and the French +2's lead carries the same mix to the monitor: its RGB socket's pin 3, joined to that socket by LK8 [A], the +2's service manual p. 7: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Repair/Service%20Manual%20%2B2.pdf, goes to SCART 2 and 6 [D], traced by its owner: https://www.system-cfg.com/detailcollection.php?ident=84; a British or Spanish +2 sends it by a lead from that socket into the monitor's AUDIO IN, as tools/models/spectrumplus2.js draws it. The socket's voltage is taken into no current, as spectrum_sound_socket gives it, at most 3.21V with the same sources up; full scale stands a tenth above [E]. The user manual gives the socket "200mV pk-pk", and BEEP "the same as that of all three channels of PLAY", neither of which the board's values give there; the emulator follows the board.
  // The CM8833 takes its sound at "150 mV – 2 Veff/10 kOhm" [A], its user manual p. 4: https://archive.org/download/philips-cm-8833-user-manual/Philips%20CM8833%20User%20Manual.pdf. A load of resistance takes the same share of every level, which full scale would take with it, so the load is left out [E]. So are C26, C28 and C46, 100nF behind each of the socket's three sources [A], the service manual p. 7, which weaken the notes below about 40 Hz, where their 300nF meets the socket's 3.3K and the load's 10K [E].
  // No French firmware is known, and France's keys were England's [D]: https://www.sinclaircollection.site/?page_id=5918
  spectrumplus2: {
    versions: { en: "spectrumplus2", es: "spectrumplus2es", fr: "spectrumplus2" },
    boot: (module, displayKind) => module._desk_boot_spectrumplus2(displayKind == "monitor"),
    keyMatrix: PLUS2_KEY_MATRIX,
    tapping: PLUS2_TAPPING,
    signals: PLUS2_SIGNALS,
    guesses: PLUS2_GUESSES,
    fullScaleBefore: { television: 28200, monitor: 35300 }
  }
}

export default class Spectrum extends Machine {
  keyMatrix
  keyGuide = KEY_GUIDE
  tapping

  // Its SYMBOL SHIFT is the browser's CONTROL, so a chord holding CONTROL is
  // the machine's alone.
  shiftsWithControl = true

  // Its tapes, as the timings a .tzx records or the bare blocks a .tap holds
  // [C]: https://worldofspectrum.org/faq/reference/formats.htm
  tapeSuffixes = [".tzx", ".tap"]

  fullScale

  static async create({ anisotropy, computer, language, displayKind }) {
    const { boot } = SPECTRUMS[computer],
      module = await createModule(),
      rom = await Spectrum.fetchFirmware({ computer, language }),
      romAt = module._desk_rom(),
      bootMachine = () => boot(module, displayKind)

    module.HEAPU8.set(rom, romAt)
    bootMachine()
    module._desk_make_resampler()

    return new Spectrum(module, { anisotropy, computer, displayKind, boot: bootMachine })
  }

  // The firmware it boots with.
  static fetchFirmware({ computer, language }) {
    const image = SPECTRUMS[computer].versions[language]

    return fetchFirmware(image)
  }

  constructor(module, { anisotropy, computer, displayKind, boot }) {
    const { keyMatrix, tapping, signals, guesses, fullScaleBefore } = SPECTRUMS[computer]

    super(module, { boot, codes: SAMPLE_CODES, signals, guesses, anisotropy })
    this.keyMatrix = keyMatrix
    this.tapping = tapping
    this.fullScale = fullScaleBefore[displayKind]
  }

  // The letter of the cursor the 48 BASIC ROM shows, K, L, C, E or G; none
  // while another ROM stands where it is read, as the +2's own does.
  cursor() {
    const standing = this.peek(ROM.tokens) == NO_TOKEN

    if (!standing) {
      return null
    }

    const mode = this.peek(SYSTEM.mode),
      flags = this.peek(SYSTEM.flags),
      flags2 = this.peek(SYSTEM.flags2),
      lettered = (flags & LETTER_MODE) != 0,
      locked = (flags2 & CAPS_LOCKED) != 0

    switch (mode) {
      case 1:
        return "E"
      case 2:
        return "G"
      default:
        break
    }

    if (!lettered) {
      return "K"
    }

    return locked ? "C" : "L"
  }

  // What each key gives now that its print is too small to say, by its
  // number: the keyword where one is due, the word extended mode gives, and
  // the sign SYMBOL SHIFT gives, each with the ink it is printed in.
  givenNow(cursor, held) {
    const given = new Map(),
      symbol = held.has(SYMBOL_SHIFT),
      shifted = symbol || held.has(CAPS_SHIFT),
      extended = cursor == "E",
      graphic = cursor == "G"

    for (const [key, main] of this.#mainCodes()) {
      const letter = main >= 0x41 && main <= 0x5a,
        digit = main >= 0x30 && main <= 0x39,
        extendedLetter = letter && extended,
        signed = letter && symbol && !graphic,
        keyword = letter && cursor == "K",
        extendedDigit = digit && extended && symbol

      if (extendedLetter) {
        const table = shifted ? BASES.extendedShifted : BASES.extended,
          code = this.peek(table + main),
          text = this.#textOf(code)

        given.set(key, { text, ink: shifted ? "red" : "green" })
      } else if (signed) {
        const code = this.peek(BASES.symbolShifted + main),
          text = this.#textOf(code)

        given.set(key, { text, ink: "red" })
      } else if (keyword) {
        const text = this.#textOf(main + FIRST_TOKEN)

        given.set(key, { text, ink: "white" })
      } else if (extendedDigit) {
        const code = this.peek(BASES.extendedDigits + main),
          text = this.#textOf(code)

        given.set(key, { text, ink: "red" })
      }
    }

    return given
  }

  // Each key's number, with its main code, for the forty keys bar CAPS SHIFT.
  *#mainCodes() {
    for (let bit = 4; bit >= 0; bit--) {
      for (let halfRow = 7; halfRow >= 0; halfRow--) {
        const index = (4 - bit) * 8 + (7 - halfRow),
          key = halfRow * 8 + bit,
          capsShift = key == CAPS_SHIFT

        if (capsShift) {
          continue
        }

        const main = this.peek(ROM.mainKeys + index)

        yield [key, main]
      }
    }
  }

  #textOf(code) {
    const token = code >= FIRST_TOKEN

    if (token) {
      return this.#tokenText(code - FIRST_TOKEN + 1)
    }

    return CHARACTERS[code] ?? String.fromCharCode(code)
  }

  #tokenText(index) {
    let address = ROM.tokens

    for (let skipped = 0; skipped < index; skipped++) {
      while (this.peek(address) < LAST_OF_TOKEN) {
        address++
      }

      address++
    }

    let text = ""

    for (;;) {
      const code = this.peek(address),
        last = code >= LAST_OF_TOKEN,
        character = last ? code - LAST_OF_TOKEN : code

      text += CHARACTERS[character] ?? String.fromCharCode(character)
      address++

      if (last) {
        return text.trim()
      }
    }
  }
}
