import { KEY_MATRIX, PLUS2_KEY_MATRIX } from "./spectrum_keys"
import Machine from "./machine"
import createModule from "./module"
import fetchFirmware from "./firmware"

// A sample is the ULA's four bits, brightness over green, red and blue:
// ula.h in the emulator.
const SAMPLE_CODES = 16,
  BRIGHT = 0b1000,
  GUNS = [0b0010, 0b0100, 0b0001]

// The +2's RGB socket takes each gun through a 75R of RN1, and BRIGHT into all three through R12–R14, 75R, and D9–D11, which pull a lit gun down while BRIGHT is low and leave an unlit one at nothing [A], the +2's service manual p. 5: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Repair/Service%20Manual%20%2B2.pdf. A gun stands at nothing, at its full with BRIGHT up, or below that without it.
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
// how the host boots it, where the reader's keys land on its matrix, what its
// sockets give a monitor and the guesses that rests on, and the full scale of
// what it sounds, in tenths of a millivolt.
const SPECTRUMS = {
  // It has no socket for a monitor. Its sound is the voltage across its own
  // loudspeaker, at most 2.30V with both bits up, as spectrum_sound gives it;
  // full scale stands above it by more than the tenth a band-limited step
  // overshoots by, as the player takes it.
  spectrum48: {
    versions: { en: "spectrum48" },
    boot: module => module._desk_boot_spectrum48(),
    keyMatrix: KEY_MATRIX,
    signals: {},
    guesses: {},
    fullScale: 26000
  },
  // Its sound is what it sends the television, the voltage at the MC1376's
  // audio input as spectrum_sound gives it, at most 2.56V with every channel
  // of the sound chip silent and the beeper's bits and the tape's line up; full
  // scale stands a tenth above [E]. No French firmware is known, and France's
  // keys were England's [D]: https://www.sinclaircollection.site/?page_id=5918
  spectrumplus2: {
    versions: { en: "spectrumplus2", es: "spectrumplus2es", fr: "spectrumplus2" },
    boot: module => module._desk_boot_spectrumplus2(),
    keyMatrix: PLUS2_KEY_MATRIX,
    signals: PLUS2_SIGNALS,
    guesses: PLUS2_GUESSES,
    fullScale: 28200
  }
}

export default class Spectrum extends Machine {
  keyMatrix

  // Its SYMBOL SHIFT is the browser's CONTROL, so a chord holding CONTROL is
  // the machine's alone.
  shiftsWithControl = true

  fullScale

  static async create(signal, { anisotropy, computer, language }) {
    const { versions, boot } = SPECTRUMS[computer],
      image = versions[language],
      module = await createModule(),
      rom = await fetchFirmware(image, signal),
      romAt = module._desk_rom(),
      bootMachine = () => boot(module)

    module.HEAPU8.set(rom, romAt)
    bootMachine()
    module._desk_make_resampler()

    return new Spectrum(module, { anisotropy, computer, boot: bootMachine })
  }

  constructor(module, { anisotropy, computer, boot }) {
    const { keyMatrix, signals, guesses, fullScale } = SPECTRUMS[computer]

    super(module, { boot, codes: SAMPLE_CODES, signals, guesses, anisotropy })
    this.keyMatrix = keyMatrix
    this.fullScale = fullScale
  }
}
