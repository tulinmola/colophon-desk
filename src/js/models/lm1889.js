import { capacitor, divider, parallel, resistor } from "./networks"
import { BURST as PAL_BURST } from "./pal"
import PalEncoder from "./pal_encoder"
import { Vector3 } from "three/webgpu"

// A 48K makes its own PAL inside its ULA: an inverted luminance with its sync on pin 17, and the colour differences U and V on pins 15 and 16 carrying the burst and the line switch already; an LM1889, IC14, only multiplies them onto its own crystal's subcarrier [A], the 48K's service manual §5.2.4–5.2.6 and its Issue 3B drawing and parts list: https://spectrumcomputing.co.uk/pub/sinclair/technical-docs/ZXSpectrum48K_ServiceManual.pdf and https://spectrumforeveryone.com/technical/zx-spectrum-pcb-schematics-layout/; "a negative pulse on pin 4 during the burst gate period will produce the … 'burst'" [A], National's LM1889 datasheet p. 8: https://www.electrokit.com/upload/product/11081/110816/LM1889.pdf. The board drawn is the Issue 3B's, whose ULA is a 6C001.

// A sample is the ULA's four bits, brightness over green, red and blue: ula.h in the emulator, which counts the colours as the attribute byte does.
const SAMPLES = 16,
  BRIGHT = 0b1000,
  COLOUR = 0b0111,
  [BLUE, RED, GREEN] = [0b0001, 0b0010, 0b0100]

// Ȳ for each colour by its number, black to white, and with BRIGHT, as Ferranti's resistor ladder in the 6C001 gives them unloaded, modelled to within about 3 % of the 5C102's into its 1K load, Ferranti's own figures [E], the 6C001 drawing SPEC-FER-SCH-016: https://wiki.retrotechcollection.com/images/2/2a/Ferranti_Archives_SPEC-FER-SCH-016_ULA_6C001_video_encoder%2C_oscillator_and_tape_interface_circuits%2C_issue_4%2C_15_June_1983.pdf, and the 5C102 model, SPEC-FER-DAT-089 p. 7 [A]: https://wiki.retrotechcollection.com/images/4/4f/Ferranti_Archives_SPEC-FER-DAT-089_ULA_5C102_specification_with_handwritten_probe_and_package_test_notes.pdf. It falls as the light rises; luminance is taken from black to bright white, and its weights are the ladder's, green four to red's two and blue's one, not PAL's.
const Y_NORMAL = [2.42, 2.265, 2.109, 1.954, 1.813, 1.658, 1.502, 1.347],
  Y_BRIGHT = [2.42, 2.216, 2.012, 1.808, 1.623, 1.419, 1.215, 1.011]

// U and V move from black by each gun lit, BRIGHT moving neither: "ΔBlue = −0.963 / ΔRed = +0.321 / ΔGreen = +0.642 / ΔBurst = 0.876" for U, "ΔBlue = −0.227 / ΔRed = +1.364 / ΔGreen = −1.136 / ΔBurst = +0.909" for V on even lines, "for odd lines (K*=1) Multiply each of the ΔVoltages by −1" [A], Ferranti's test levels for the 5C102, SPEC-FER-NOT-094 p. 6: https://wiki.retrotechcollection.com/images/6/6f/Ferranti_Archives_SPEC-FER-NOT-094_Handwritten_test_procedure_for_the_ZX_Spectrum_ULA_5C102.pdf. They stand in PAL's own proportions, U at −2.20 V and V at 2.22 V to each of its units [E], so the burst is 2.67 times PAL's own size against the colours, which a set holding its burst steady takes out of them; that size was never measured on a unit's colours, though owners' scopes find the burst's own swing [D]: https://spectrumcomputing.co.uk/forums/viewtopic.php?p=72493
const U_STEPS = { [BLUE]: -0.963, [RED]: 0.321, [GREEN]: 0.642 },
  V_STEPS = { [BLUE]: -0.227, [RED]: 1.364, [GREEN]: -1.136 },
  U_VOLTS = -2.2,
  V_VOLTS = 2.22,
  BURST = { u: 0.876, v: 0.909 }

// The crystal X2, "4.433619 MHz" [A], the Issue 3 parts list, feeds the LM1889 alone, and the 14 MHz the ULA counts comes from another, so the subcarrier keeps no step with the raster: 283.75 turns to a line, and half a turn more each frame, the "dot crawl" owners trimmed TC1 against on Issue 2 [A], the service manual §3 1.5. How far any one unit's crystals stand off is not known. A line is 224 T-states of the 48K's 3.5 MHz, SPECTRUM_48K_CLOCK_HERTZ in the emulator's src/spectrum.h.
const SUBCARRIER = 4433619,
  LINE = 224 / 3500000

// The 6C001 holds its line sync for 32 of the 448 pixel clocks, from clock 344 to 375, 24 after its blanking starts [C], its gates as emu-russia's netlist recovers them, https://github.com/emu-russia/ula, and ZX-Uno's pal_sync_generator.v: https://raw.githubusercontent.com/zxdos/zxuno/master/cores/Spectrum/common/pal_sync_generator.v — on the emulator's raster, from its retrace's start, samples 32 to 63, the middle at 48 [E], the paper standing 8 clocks behind the ULA's count [A], Ferranti's timing diagram SPEC-FER-NOT-079: https://wiki.retrotechcollection.com/images/e/ea/Ferranti_Archives_SPEC-FER-NOT-079_ULA_5C102_timing_diagram_3%2C_line_timing_with_sync%2C_blanking_and_burst%2C_4_January_1982.pdf, as ZX-Uno lays it [C]. Its frame sync begins on the interrupt's line, the emulator's line 0, and the raster's first row is the emulator's line 8, after the eight ULA_VSYNC_LINES its src/ula.h holds the sync for.
const SYNC_MIDDLE = 48,
  ROWS_BEFORE = 8

// Nothing filters the luminance: Ȳ goes to TR1's base through R48 2K2 over R50 4K7, and the chroma is added at its collector [A], the Issue 3 parts list and the service manual §5.2.6.
const UNFILTERED = { answer: () => [1, 0], taps: 1 }

// Each colour difference reaches the LM1889 through C69 or C71 100 nF, clamped to the chroma's bias at every sync by TR9 or TR8, then R76 or R77 1K0 with C52 or C53 150 pF to the 12 V rail, into the pin's "500 kΩ ∥ 2 pF" [A], the Issue 3B drawing and the datasheet. The ULA's own output impedance was not found and is taken as nothing. The clamp's blocking capacitor passes all a line holds.
const r76 = resistor(1e3),
  c52 = capacitor(150e-12),
  pin4 = parallel(resistor(500e3), capacitor(2e-12)),
  smoothing = divider(r76, parallel(c52, pin4)),
  DIFFERENCES = { answer: smoothing, taps: 40 }

// The LM1889's modulators are flat within a decibel to about 12 MHz [A], the datasheet p. 5, and nothing bands the chroma after them: it is added to the luminance as it leaves pin 13. The lead and lag networks turn the carrier 90.0° apart at amplitudes of 0.677 and 0.736 [E], which tints V and its burst alike by 8 %, and is not drawn; nor is the clamp clipping blue's U, of which Sinclair wrote to Ferranti [A], SPEC-SIN-LET-043: https://wiki.retrotechcollection.com/images/0/0c/Ferranti_Archives_SPEC-SIN-LET-043_Sinclair_letter_to_Ferranti_on_a_clamp_circuit_to_replace_the_Spectrum_tuning_pots%2C_28_January_1983.pdf; nor the UM1233's own 6.8 MHz [B], far wider than the set's IF.
const MODULATED = { answer: () => [1, 0], taps: 1 }

function signalOf(sample) {
  const colour = sample & COLOUR,
    bright = (sample & BRIGHT) != 0,
    lightened = bright ? Y_BRIGHT : Y_NORMAL,
    darkest = Y_NORMAL[0],
    lightest = Y_BRIGHT[COLOUR],
    luma = (darkest - lightened[colour]) / (darkest - lightest)

  let u = 0,
    v = 0

  for (const gun of [BLUE, RED, GREEN]) {
    const lit = (colour & gun) != 0

    if (lit) {
      u += U_STEPS[gun]
      v += V_STEPS[gun]
    }
  }

  return new Vector3(luma, u / U_VOLTS, v / V_VOLTS)
}

// The burst's size in PAL's units against its own.
function burstSize() {
  const u = BURST.u / U_VOLTS,
    v = BURST.v / V_VOLTS,
    size = Math.hypot(u, v)

  return size / PAL_BURST
}

// The 48K's ULA and its LM1889 between the computer and its modulator: the
// ULA's luminance, unfiltered, and its colour differences, smoothed, modulated
// on a crystal of the LM1889's own and added.
export default class Lm1889 extends PalEncoder {
  constructor(picture) {
    const signals = Array.from({ length: SAMPLES }, (_unused, sample) => signalOf(sample)),
      burst = burstSize()

    super(picture, {
      signals,
      line: LINE,
      subcarrier: SUBCARRIER,
      syncMiddle: SYNC_MIDDLE,
      rowsBefore: ROWS_BEFORE,
      luma: UNFILTERED,
      differences: DIFFERENCES,
      chroma: MODULATED,
      burst
    })
  }
}
