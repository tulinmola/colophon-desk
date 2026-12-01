import { LINE, SUBCARRIER, U_WEIGHT, V_WEIGHT } from "./pal"
import {
  capacitor,
  divide,
  divider,
  inductor,
  magnitude,
  multiply,
  parallel,
  resistor,
  series,
  tuned
} from "./networks"
import PalEncoder from "./pal_encoder"
import { Vector3 } from "three/webgpu"

// Amstrad's circuit, as Schneider documented it for the MP-1 [A], Kundendienst-Handbuch Modulator-Netzteil MP-1, Ident-Nr. 16 996, p. 2 Schaltbild and p. 3 Ersatzteilliste: https://acpc.me/ACME/DOCUMENTS_TECHNIQUES/SERVICE_MANUALS/MP-1_SCHNEIDER_Service_Manual%5BGER%5D(acme).pdf
// Schneider's MP-2 carries the same "Id. Nr. 16996" on its plate [A], https://acpc.me/ACME/HARDWARE/HARDWARE_PERIPHERIQUES/TUNERS_TV_RADIO_MODULATEURS/MP2_SCHNEIDER.pdf p. 13, and its own circuit was not found, so the MP-1's stands for it, a choice. Its board carries coils the MP-1's drawing lacks, three marked 101 and three 6R8 [D], https://oldwiki.cpcwiki.eu/imgs/8/8d/Schneider_mp_2_inside.png, which may make the luma delay the MP-1 has none of.

// The CPC's raster starts at its line sync's leading edge, the middle of the Gate Array's 4 µs pulse 32 samples in, and at its frame sync's first line [A], CPC_LINE_SYNC_CENTRE in the emulator's src/cpc.h and the retrace in its src/monitor.c: https://github.com/tulinmola/colophon-emulator/blob/e0ab265/src/cpc.h
const LINE_SYNC_MIDDLE = 32

// "Y = .59G + .30R + .11B" [A], Motorola AN932, "Application of the MC1377 Color Encoder", DL413/D Rev 1 (1994) p. 165: https://ftp.mirrorservice.org/sites/www.bitsavers.org/components/motorola/_appNotes/DL413_Rev_1_Motorola_Radio_RF_and_Video_Applications_1994.pdf. Its colour difference signals are weighted as PAL's: the datasheet's colour angles and its "1.7" Vpp of chroma over "1.4" of luminance fit them within 4 % [E], MC1377/D (1995) p. 3 and Fig. 21: https://pe2bz.philpem.me.uk/chips_transistor_datasheets_alpabeticallyordered/m_datasheets/mc1377.pdf.zip
// R, G and B go in at 470, 3K9 and 820 Ω, which would drive one colour a quarter low and tint white; but the drawing sends the DIN's blue to the chip's green input and its green to blue's, which no unit sold can have done, so which colour takes the 3K9 is not known, and the three are driven alike, a choice.
const LUMA = [0.3, 0.59, 0.11]

// Each of R, G and B leaves the CPC through a resistor, with a capacitor to ground at the socket where its board has one [A]: the 6128 through R126–R130, 270 Ω, and C139–C141, 220 pF, CPC6128 Service Manual p. 17: https://archive.org/details/amstrad-cpc-6128-micro-computer-ctm-644-color-monitor-gt-65-green-monitor-service-manual; the 664 through R126, R128, R130 and C133–C135, the same, CPC664 Service Manual pp. 19 and 21: https://archive.org/details/amstrad-cpc-664-service-manual; and the 464 through R126, R128 and R130, 220 Ω, with none, CPC464 Service Manual pp. 15–16: https://archive.org/details/Amstrad_CPC464_Service_Manual_1985_Amstrad_Consumer_Electronics. The Gate Array's own output impedance was not found and is taken as nothing.
const SOCKETS = {
  cpc464: { through: resistor(220), toGround: [] },
  cpc664: { through: resistor(270), toGround: [capacitor(220e-12)] },
  cpc6128: { through: resistor(270), toGround: [capacitor(220e-12)] }
}

// In the MP it meets C23 1 nF to ground, Dr1 10 µH bridged by C22 18 pF, C24 1 nF and R9 100 Ω to ground, then R8 470 Ω into the chip's 10 kΩ [A], the drawing above and MC1377/D p. 3. The chokes' Q is not given; 40 is taken.
const c23 = capacitor(1e-9),
  dr1 = inductor(10e-6, 40),
  c22 = capacitor(18e-12),
  c24 = capacitor(1e-9),
  r9 = resistor(100),
  r8 = resistor(470),
  pin3 = resistor(10e3),
  choke = parallel(dr1, c22),
  intoChip = series(r8, pin3),
  termination = parallel(c24, r9, intoChip),
  beyondSocket = series(choke, termination),
  filter = divider(choke, termination),
  INPUT_TAPS = 40

// The chip's chroma leaves pin 13 through its own 50 Ω [A], MC1377/D p. 2, then R20 220 Ω and C17 68 pF into L1, a coil in a can marked "4,43MHz" with a capacitor whose value is not given, R21 4.7 kΩ to ground, and pin 10's 10 kΩ through C13 10 nF [A], the drawing above. 150 pF is taken for the capacitor, which draws the ±0.5 MHz Motorola recommends for a set with no comb filter [A], MC1377/D p. 10, and Q 60 for the coil; both are guesses. The coil is turned for the most subcarrier through it. There is no luma delay line: pin 6 goes to pin 8 through 1 kΩ [A], the drawing above, so the chroma comes late by the coil's delay.
const pin13 = resistor(50),
  r20 = resistor(220),
  c17 = capacitor(68e-12),
  tank = capacitor(150e-12),
  r21 = resistor(4.7e3),
  pin10 = resistor(10e3),
  coilFeed = series(pin13, r20, c17),
  coilLoad = parallel(tank, r21, pin10),
  COIL_TAPS = 64

// What reaches the chip of what the computer's socket gives, as a share of
// what a steady level gives.
function inputAnswerFrom({ through, toGround }) {
  const socket = parallel(...toGround, c23, beyondSocket),
    cable = divider(through, socket)

  return function (hertz) {
    const cabled = cable(hertz),
      filtered = filter(hertz),
      reaching = multiply(cabled, filtered),
      cabledSteadily = cable(1),
      filteredSteadily = filter(1),
      steady = multiply(cabledSteadily, filteredSteadily)

    return divide(reaching, steady)
  }
}

function coilOf(inductance) {
  const coil = inductor(inductance, 60),
    load = parallel(coil, coilLoad)

  return divider(coilFeed, load)
}

// Scored negatively, so the least found is the most subcarrier through.
function throughCoil(inductance) {
  const coil = coilOf(inductance),
    reaching = coil(SUBCARRIER)

  return -magnitude(reaching)
}

// Amstrad's MP-1 and MP-2 between a CPC and a television: R, G and B, as the
// computer named gives them, low-passed, matrixed by a Motorola MC1377 and
// modulated on its own crystal's subcarrier through one coil.
export default class Modulator extends PalEncoder {
  constructor(picture, computer) {
    const inductance = tuned(1e-6, 50e-6, throughCoil),
      coil = coilOf(inductance),
      answer = inputAnswerFrom(SOCKETS[computer]),
      input = { answer, taps: INPUT_TAPS },
      signals = []

    for (let code = 0; code < 32; code++) {
      const [red, green, blue] = picture.levelsOf(code),
        luma = LUMA[0] * red + LUMA[1] * green + LUMA[2] * blue,
        signal = new Vector3(luma, U_WEIGHT * (blue - luma), V_WEIGHT * (red - luma))

      signals.push(signal)
    }

    // The MP's own crystal makes the subcarrier, "Quarz 4.43 MHz" [A], the
    // parts list above, and nothing from the computer reaches it, so it keeps
    // no step with the raster. Its trimmer moves it "about 1.0 kHz" [A],
    // MC1377/D p. 9; where it rests is not known, and the standard's frequency
    // is taken.
    super(picture, {
      signals,
      line: LINE,
      subcarrier: SUBCARRIER,
      syncMiddle: LINE_SYNC_MIDDLE,
      rowsBefore: 0,
      luma: input,
      differences: input,
      chroma: { answer: coil, taps: COIL_TAPS },
      burst: 1
    })
  }
}
