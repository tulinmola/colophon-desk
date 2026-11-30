import { KEY_MATRIX, PLUS2_KEY_MATRIX } from "./spectrum_keys"
import Machine from "./machine"
import createModule from "./module"
import fetchFirmware from "./firmware"

// A sample is the ULA's four bits, brightness over green, red and blue:
// ula.h in the emulator.
const SAMPLE_CODES = 16

// Each Spectrum in each language its keys were lettered in, with its firmware,
// how the host boots it, where the reader's keys land on its matrix, and the
// full scale of what it sounds, in tenths of a millivolt.
const SPECTRUMS = {
  // Its sound is the voltage across its own loudspeaker, at most 2.30V with
  // both bits up, as spectrum_sound gives it; full scale stands above it by
  // more than the tenth a band-limited step overshoots by, as the player takes
  // it.
  spectrum48: {
    versions: { en: "spectrum48" },
    boot: module => module._desk_boot_spectrum48(),
    keyMatrix: KEY_MATRIX,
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
    const { versions, boot, keyMatrix, fullScale } = SPECTRUMS[computer],
      image = versions[language],
      module = await createModule(),
      rom = await fetchFirmware(image, signal),
      romAt = module._desk_rom(),
      bootMachine = () => boot(module)

    module.HEAPU8.set(rom, romAt)
    bootMachine()
    module._desk_make_resampler()

    return new Spectrum(module, { anisotropy, boot: bootMachine, keyMatrix, fullScale })
  }

  // Neither Spectrum's picture reaches a monitor's pins here: a 48K has no
  // socket for one, and what the +2's RGB socket gives a monitor through its
  // lead was not found.
  constructor(module, { anisotropy, boot, keyMatrix, fullScale }) {
    super(module, { boot, codes: SAMPLE_CODES, signals: {}, anisotropy })
    this.keyMatrix = keyMatrix
    this.fullScale = fullScale
  }
}
