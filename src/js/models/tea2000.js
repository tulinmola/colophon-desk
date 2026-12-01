import { LUMA, U_WEIGHT, V_WEIGHT } from "./pal"
import {
  capacitor,
  divider,
  inductor,
  magnitude,
  parallel,
  resistor,
  series,
  tuned
} from "./networks"
import PalEncoder from "./pal_encoder"
import { Vector3 } from "three/webgpu"

// The +2's colour encoder is IC2, "IC. TEA 2000", part 172048 [A], its service manual's parts list, PDF p. 7: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Repair/Service%20Manual%20%2B2.pdf, the 128's IC36 under a new number, with the 128's networks round it under new numbers but for its chroma's band and its drive into the modulator [E], the two service manuals compared, the 128's §5.3: https://archive.org/download/zx-spectrum-128-service-manual/EN%20-%20ZX%20Spectrum%20128%20Service%20Manual.pdf. Philips's datasheet [A], Data Handbook IC02b (1986), pp. 1653–1659: https://ftp.mirrorservice.org/sites/www.bitsavers.org/components/philips/_dataBooks/1986_IC02b_Philips_Video_and_Associated_Systems_TDA1524A_to_TEA2000.pdf

// A sample is the ULA's four bits, brightness over green, red and blue: ula.h in the emulator.
const SAMPLES = 16,
  BRIGHT = 0b1000,
  GUNS = [0b0010, 0b0100, 0b0001]

// The chip takes two bits a gun, and the +2's diodes D1, D2, D5, D6, D24 and D25 drive the low bit only while BRIGHT is up [A], the +2's drawing: a gun lit is code 2 of 3, and 3 with BRIGHT [E]. "Each of the equally spaced intensity levels (for each primary colour) is combined", and "gamma correction is applied to the resultant luminance and chrominance levels" [A], the datasheet; its gamma is not printed, and PAL's, "the assumed gamma value of the receiver" of 2.8, is taken [A], ITU-R BT.470-6, Table 2 item 2.3: https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.470-6-199811-S!!PDF-E.pdf, a choice; the levels the chip gives a code are not printed at all.
const LEVELS = 3,
  LIT = 2,
  GAMMA = 2.8

// Its weights are not printed either, and PAL's are taken, as pal.js holds them [A]; nor is its burst's size, and PAL's own against the colours is taken. Both are guesses, and the burst's sets every colour's saturation on a set that holds its burst steady.
const BURST = 1

// The +2's clock, SPECTRUM_PLUS2_CLOCK_HERTZ in the emulator's src/spectrum.h, is a fifth of the 17.73 MHz the ULA counts; the ULA hands the chip that count halved, as its 8.8M pair, and the chip halves it again into its subcarrier [A], the datasheet's Fig. 2 and the +2's drawing: a quarter of the count, so 285 turns to the 228 T-states of a line and none left over, which is why "dot crawl is eliminated" [A], the 128's service manual §5.3.
const CLOCK = 3546895,
  LINE = 228 / CLOCK,
  SUBCARRIER = (CLOCK * 5) / 4

// No document gives where the 7K010's line sync stands. The 128's oscillogram J, at TR11's emitter, read against its own 64.28 µs line, shows 4.50 µs of sync, 16 T-states, and 7.07 µs of back porch, 25, before the border [E], the 128's service manual, PDF p. 37, as the emulator reads it, the frames in its src/ula.c: https://github.com/tulinmola/colophon-emulator/blob/b7e1b8b/src/ula.c. It starts each row of its raster at the sync's leading edge, so the pulse's middle stands at sample 16 [A], its src/spectrum.h: https://github.com/tulinmola/colophon-emulator/blob/b7e1b8b/src/spectrum.h. Nothing found measures the 7K010's frame sync, and the emulator takes it to be the 6C001's, four whole lines from the interrupt, its src/ula.h: https://github.com/tulinmola/colophon-emulator/blob/b7e1b8b/src/ula.h, and raises the interrupt 60 T-states into the row four above the raster's first [E], by its frames and line_origin. The encoder starts each line, and so the field, at a row's sync middle, so the field is taken 52 T-states early, a rounding.
const SYNC_MIDDLE = 16,
  ROWS_BEFORE = 4

// Nothing filters the luminance on its way: LUMO goes to LUMI through R32 1K over R31 820R, with no delay line [A], the +2's drawing, and the datasheet describes no filter inside.
const UNFILTERED = { answer: () => [1, 0], taps: 1 }

// The chroma's summing junction, CHRBL, "has a nominal internal impedance of 1,5 kΩ" [A], the datasheet; on the +2 it meets C3 10 nF into L2, a TOKO 7KL/4097 with a capacitor of its own, beside R7 3K3 to ground [A], the +2's drawing. L2's inductance is not documented, and the datasheet's own band for PAL, 15 µH beside 82 pF, is taken [A], its Fig. 2, a guess; its Q, 40, is a guess. Its slug is turned for the most subcarrier through it.
const chrbl = resistor(1.5e3),
  c3 = capacitor(10e-9),
  tank = capacitor(82e-12),
  r7 = resistor(3.3e3),
  feed = series(chrbl, c3),
  CHROMA_TAPS = 64

function bandOf(inductance) {
  const l2 = inductor(inductance, 40),
    load = parallel(l2, tank, r7)

  return divider(feed, load)
}

// Scored negatively, so the least found is the most subcarrier through.
function throughBand(inductance) {
  const band = bandOf(inductance),
    reaching = band(SUBCARRIER)

  return -magnitude(reaching)
}

// A gun's two bits as the chip's level, gamma corrected.
function levelOf(sample, gun) {
  const lit = (sample & gun) != 0,
    bright = (sample & BRIGHT) != 0,
    level = bright ? LEVELS : LIT

  return lit ? (level / LEVELS) ** (1 / GAMMA) : 0
}

function signalOf(sample) {
  const [red, green, blue] = GUNS.map(gun => levelOf(sample, gun)),
    luma = LUMA[0] * red + LUMA[1] * green + LUMA[2] * blue

  return new Vector3(luma, U_WEIGHT * (blue - luma), V_WEIGHT * (red - luma))
}

// The +2's TEA2000 between its ULA and its modulator: each gun's two bits
// made a level, matrixed, and the colour differences modulated on the
// computer's own clock and banded by L2 on their way out, added to the
// luminance, which nothing filters.
export default class Tea2000 extends PalEncoder {
  constructor(picture) {
    const inductance = tuned(5e-6, 50e-6, throughBand),
      band = bandOf(inductance),
      signals = Array.from({ length: SAMPLES }, (_unused, sample) => signalOf(sample))

    super(picture, {
      signals,
      line: LINE,
      subcarrier: SUBCARRIER,
      syncMiddle: SYNC_MIDDLE,
      rowsBefore: ROWS_BEFORE,
      luma: UNFILTERED,
      differences: UNFILTERED,
      chroma: { answer: band, taps: CHROMA_TAPS },
      burst: BURST
    })
  }
}
