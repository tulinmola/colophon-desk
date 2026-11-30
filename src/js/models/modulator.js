import {
  Fn,
  Loop,
  cos,
  float,
  fract,
  int,
  rtt,
  sin,
  uniform,
  uniformArray,
  uv,
  vec2,
  vec3,
  vec4
} from "three/tsl"
import { HalfFloatType, NearestFilter, Vector3 } from "three/webgpu"
import { LINE, SUBCARRIER, U_WEIGHT, V_WEIGHT } from "./pal"
import {
  TURN,
  capacitor,
  divide,
  divider,
  inductor,
  magnitude,
  multiply,
  parallel,
  phaseOf,
  resistor,
  series,
  taps,
  tuned
} from "./networks"

// Amstrad's circuit, as Schneider documented it for the MP-1 [A], Kundendienst-Handbuch Modulator-Netzteil MP-1, Ident-Nr. 16 996, p. 2 Schaltbild and p. 3 Ersatzteilliste: https://acpc.me/ACME/DOCUMENTS_TECHNIQUES/SERVICE_MANUALS/MP-1_SCHNEIDER_Service_Manual%5BGER%5D(acme).pdf
// Schneider's MP-2 carries the same "Id. Nr. 16996" on its plate [A], https://acpc.me/ACME/HARDWARE/HARDWARE_PERIPHERIQUES/TUNERS_TV_RADIO_MODULATEURS/MP2_SCHNEIDER.pdf p. 13, and its own circuit was not found, so the MP-1's stands for it, a choice. Its board carries coils the MP-1's drawing lacks, three marked 101 and three 6R8 [D], https://oldwiki.cpcwiki.eu/imgs/8/8d/Schneider_mp_2_inside.png, which may make the luma delay the MP-1 has none of.

// The aerial is carried at twice the Gate Array's sixteen samples a microsecond, so the subcarrier's products, up to twice its 4.43 MHz, stand below half the rate; at the Gate Array's own rate they would fold back into the picture [E].
const SAMPLES_A_LINE = 2048,
  RATE = SAMPLES_A_LINE / LINE

// The CPC's raster starts at its line sync's leading edge, the middle of the Gate Array's 4 µs pulse 32 samples in, and at its frame sync's first line [A], CPC_LINE_SYNC_CENTRE in the emulator's src/cpc.h and the retrace in its src/monitor.c: https://github.com/tulinmola/colophon-emulator/blob/e0ab265/src/cpc.h. The aerial is laid as a television times it, from the line sync's middle, at 16 samples a microsecond in the raster.
const LINE_SYNC_MIDDLE = 32,
  RASTER_SAMPLES_A_SAMPLE = 0.5

// "Y = .59G + .30R + .11B" [A], Motorola AN932, "Application of the MC1377 Color Encoder", DL413/D Rev 1 (1994) p. 165: https://ftp.mirrorservice.org/sites/www.bitsavers.org/components/motorola/_appNotes/DL413_Rev_1_Motorola_Radio_RF_and_Video_Applications_1994.pdf. Its colour difference signals are weighted as PAL's: the datasheet's colour angles and its "1.7" Vpp of chroma over "1.4" of luminance fit them within 4 % [E], MC1377/D (1995) p. 3 and Fig. 21: https://pe2bz.philpem.me.uk/chips_transistor_datasheets_alpabeticallyordered/m_datasheets/mc1377.pdf.zip
// R, G and B go in at 470, 3K9 and 820 Ω, which would drive one colour a quarter low and tint white; but the drawing sends the DIN's blue to the chip's green input and its green to blue's, which no unit sold can have done, so which colour takes the 3K9 is not known, and the three are driven alike, a choice.
const LUMA = [0.3, 0.59, 0.11]

// Each of R, G and B leaves the CPC through 270 Ω with 220 pF at the socket [A]: the 6128's R126–R130 and C139–C141, CPC6128 Service Manual p. 17: https://archive.org/details/amstrad-cpc-6128-micro-computer-ctm-644-color-monitor-gt-65-green-monitor-service-manual, and the 664's R126, R128, R130 and C133–C135, CPC664 Service Manual pp. 19 and 21: https://archive.org/details/amstrad-cpc-664-service-manual. The Gate Array's own output impedance was not found and is taken as nothing.
// In the MP it meets C23 1 nF to ground, Dr1 10 µH bridged by C22 18 pF, C24 1 nF and R9 100 Ω to ground, then R8 470 Ω into the chip's 10 kΩ [A], the drawing above and MC1377/D p. 3. The chokes' Q is not given; 40 is taken.
const r126 = resistor(270),
  c139 = capacitor(220e-12),
  c23 = capacitor(1e-9),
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
  socket = parallel(c139, c23, beyondSocket),
  cable = divider(r126, socket),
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

// The MP's own crystal makes the subcarrier, "Quarz 4.43 MHz" [A], the parts list above, and nothing from the computer reaches it, so it keeps no step with the raster. Its trimmer moves it "about 1.0 kHz" [A], MC1377/D p. 9; where it rests is not known, and the standard's frequency is taken.
const TURNS_A_SAMPLE = SUBCARRIER / RATE,
  TURNS_A_LINE = (SUBCARRIER * LINE) % 1

// Turns of the subcarrier at a sample of the aerial, from where the frame's
// first line began it.
function turnsAt(frame, column, row) {
  const line = fract(row.mul(TURNS_A_LINE)),
    along = column.mul(TURNS_A_SAMPLE),
    turns = frame.add(line).add(along)

  // A sine is only good across one turn on a GPU, so whole turns are dropped.
  return fract(turns)
}

// Which way PAL turns V's carrier on a line: over on alternate lines.
function swingOf(row) {
  return row.mod(2).mul(-2).add(1)
}

function inputAnswer(hertz) {
  const cabled = cable(hertz),
    filtered = filter(hertz),
    reaching = multiply(cabled, filtered),
    cabledSteadily = cable(1),
    filteredSteadily = filter(1),
    steady = multiply(cabledSteadily, filteredSteadily)

  return divide(reaching, steady)
}

function coilOf(inductance) {
  const coil = inductor(inductance, 60),
    load = parallel(coil, coilLoad)

  return divider(coilFeed, load)
}

// The subcarrier's turns through a coil's taps: the coil works on the
// modulated chroma, so each tap turns with the carrier it meets.
function turnedTaps(answer) {
  const shape = { rate: RATE, first: 0, count: COIL_TAPS, real: true, trueAt: SUBCARRIER },
    real = taps(answer, shape),
    turnedReal = [],
    turnedImaginary = []

  for (const [tap, weight] of real.entries()) {
    const angle = -TURN * tap * TURNS_A_SAMPLE

    turnedReal.push(weight * Math.cos(angle))
    turnedImaginary.push(weight * Math.sin(angle))
  }

  return [turnedReal, turnedImaginary]
}

// Scored negatively, so the least found is the most subcarrier through.
function throughCoil(inductance) {
  const coil = coilOf(inductance),
    reaching = coil(SUBCARRIER)

  return -magnitude(reaching)
}

// Amstrad's MP-1 and MP-2 between a CPC and a television: R, G and B
// low-passed, matrixed by a Motorola MC1377 and modulated on its own crystal's
// subcarrier through one coil, carried at 32 MHz across the line from its
// sync's middle, line by line from its frame sync's first.
export default class Modulator {
  node
  columns = SAMPLES_A_LINE
  lines

  // How much stronger than it left the chip the burst reaches the aerial,
  // through the same coil as the chroma.
  burstGain

  #burstTurns
  #followers = []
  #frame = uniform(0)
  #input
  #turnsAFrame

  constructor(picture) {
    const lines = picture.lines,
      signals = [],
      inductance = tuned(1e-6, 50e-6, throughCoil),
      coil = coilOf(inductance)

    for (let code = 0; code < 32; code++) {
      const [red, green, blue] = picture.levelsOf(code),
        luma = LUMA[0] * red + LUMA[1] * green + LUMA[2] * blue,
        signal = new Vector3(luma, U_WEIGHT * (blue - luma), V_WEIGHT * (red - luma))

      signals.push(signal)
    }

    const palette = uniformArray(signals, "vec3"),
      inputShape = { rate: RATE, first: 0, count: INPUT_TAPS, real: true, trueAt: 0 },
      inputWeights = taps(inputAnswer, inputShape),
      inputTaps = uniformArray(inputWeights, "float"),
      [coilReal, coilImaginary] = turnedTaps(coil),
      coilRealTaps = uniformArray(coilReal, "float"),
      coilImaginaryTaps = uniformArray(coilImaginary, "float"),
      // Burst rides through the same coil, so a set locked to it turns with it.
      burst = coil(SUBCARRIER)

    const filtering = Fn(function () {
        const at = uv(),
          column = at.x.mul(SAMPLES_A_LINE).floor(),
          row = at.y.mul(lines).floor(),
          line = int(row),
          filtered = vec3(0).toVar()

        Loop(INPUT_TAPS, function ({ i }) {
          const tap = float(i),
            back = column.sub(tap),
            sample = back.mul(RASTER_SAMPLES_A_SAMPLE).floor().add(LINE_SYNC_MIDDLE),
            beforeEnd = sample.lessThan(picture.columns),
            onRaster = sample.greaterThanEqual(0).and(beforeEnd),
            held = sample.clamp(0, picture.columns - 1),
            heldSample = int(held),
            code = picture.codeAt(heldSample, line),
            signal = palette.element(code),
            weight = inputTaps.element(i),
            present = float(onRaster),
            counted = weight.mul(present),
            contribution = signal.mul(counted)

          filtered.addAssign(contribution)
        })

        return vec4(filtered, 1)
      }),
      filteredInput = filtering(),
      input = rtt(filteredInput, SAMPLES_A_LINE, lines, {
        type: HalfFloatType,
        minFilter: NearestFilter,
        magFilter: NearestFilter,
        generateMipmaps: false,
        autoUpdate: false
      })

    const frame = this.#frame,
      modulating = Fn(function () {
        const at = uv(),
          column = at.x.mul(SAMPLES_A_LINE).floor(),
          row = at.y.mul(lines).floor(),
          height = row.add(0.5).div(lines),
          hereAt = vec2(at.x, height),
          here = input.sample(hereAt).level(0),
          swing = swingOf(row),
          real = float(0).toVar(),
          imaginary = float(0).toVar()

        Loop(COIL_TAPS, function ({ i }) {
          const tap = float(i),
            back = column.sub(tap),
            started = back.greaterThanEqual(0),
            onLine = float(started),
            across = back.add(0.5).div(SAMPLES_A_LINE),
            backAt = vec2(across, height),
            signal = input.sample(backAt).level(0),
            u = signal.y.mul(onLine),
            v = signal.z.mul(swing).mul(onLine),
            tapReal = coilRealTaps.element(i),
            tapImaginary = coilImaginaryTaps.element(i),
            realV = tapReal.mul(v),
            imaginaryU = tapImaginary.mul(u),
            imaginaryV = tapImaginary.mul(v),
            realU = tapReal.mul(u),
            realPart = realV.add(imaginaryU),
            imaginaryPart = imaginaryV.sub(realU)

          real.addAssign(realPart)
          imaginary.addAssign(imaginaryPart)
        })

        const turns = turnsAt(frame, column, row),
          angle = turns.mul(TURN),
          cosine = cos(angle),
          sine = sin(angle),
          inPhase = real.mul(cosine),
          quadrature = imaginary.mul(sine),
          chroma = inPhase.sub(quadrature),
          composite = here.x.add(chroma)

        return vec4(composite, 0, 0, 1)
      }),
      modulated = modulating()

    this.node = rtt(modulated, SAMPLES_A_LINE, lines, {
      type: HalfFloatType,
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      generateMipmaps: false,
      autoUpdate: false
    })
    this.lines = lines
    this.burstGain = magnitude(burst)
    this.#burstTurns = phaseOf(burst) / TURN
    this.#input = input
    this.#turnsAFrame = (SUBCARRIER * lines * LINE) % 1
    picture.passTo(this)
  }

  // The subcarrier a set locked to the burst regenerates, in turns, at a
  // sample of the aerial.
  carrierAt(column, row) {
    const sent = turnsAt(this.#frame, column, row),
      turns = sent.add(this.#burstTurns)

    return fract(turns)
  }

  swingAt(row) {
    return swingOf(row)
  }

  passTo(follower) {
    this.#followers.push(follower)
  }

  // Each frame the glass is given starts the subcarrier that much further
  // round.
  refresh() {
    this.#frame.value = (this.#frame.value + this.#turnsAFrame) % 1
    this.#input.textureNeedsUpdate = true
    this.node.textureNeedsUpdate = true

    for (const follower of this.#followers) {
      follower.refresh()
    }
  }

  dispose() {
    this.#input.dispose()
    this.node.dispose()
  }
}
