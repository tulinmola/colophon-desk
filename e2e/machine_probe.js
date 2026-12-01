import { Cpc, Spectrum } from "../src/js/emulator/index.js"

// How long a machine is run to stand at its prompt, and how long a key is held
// and then left, in the machine's own milliseconds; and the most one advance
// runs, as the machine owes no more.
const BOOT_MILLISECONDS = 6400,
  KEY_MILLISECONDS = 80,
  ADVANCE_MILLISECONDS = 80

const MACHINES = {
  cpc464: Cpc,
  cpc664: Cpc,
  cpc6128: Cpc,
  spectrum48: Spectrum,
  spectrumplus2: Spectrum
}

// A computer run with nothing drawn, standing at its prompt, before the kind
// of display given where what is heard of it follows that, and beside the
// drive given where one stands beside it. Its clock starts where the machine's
// own did, as it was made, so the whole of its boot is run however long its
// firmware took to fetch.
export default async function machineAtPrompt(computer, language, displayKind, drive) {
  const made = new AbortController(),
    machine = await MACHINES[computer].create(made.signal, {
      anisotropy: 1,
      computer,
      language,
      displayKind,
      drive
    })

  let clock = performance.now()

  function run(milliseconds) {
    for (let ran = 0; ran < milliseconds; ran += ADVANCE_MILLISECONDS) {
      clock += Math.min(ADVANCE_MILLISECONDS, milliseconds - ran)
      machine.advance(clock)
    }
  }

  // Each browser key, or each chord of them, held, then let go; a number is
  // that many milliseconds run with nothing held.
  function type(strokes) {
    for (const stroke of strokes) {
      const pause = typeof stroke == "number"

      if (pause) {
        run(stroke)
        continue
      }

      const codes = [stroke].flat(),
        keys = codes.flatMap(code => machine.keyMatrix[code])

      for (const key of keys) {
        machine.pressKey(key)
      }

      run(KEY_MILLISECONDS)

      for (const key of keys) {
        machine.releaseKey(key)
      }

      run(KEY_MILLISECONDS)
    }
  }

  run(BOOT_MILLISECONDS)

  return { machine, run, type }
}
