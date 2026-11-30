import {
  Fn,
  Loop,
  cos,
  float,
  rtt,
  sRGBTransferEOTF,
  sin,
  uniform,
  uniformArray,
  uv,
  vec2,
  vec3,
  vec4
} from "three/tsl"
import {
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  NearestFilter,
  SRGBColorSpace,
  UnsignedByteType
} from "three/webgpu"
import { LINE, SUBCARRIER, U_WEIGHT, V_WEIGHT } from "./pal"
import {
  TURN,
  add,
  capacitor,
  divide,
  divider,
  inductor,
  magnitude,
  multiply,
  parallel,
  resistor,
  series,
  taps,
  tuned
} from "./networks"
import Knob from "./knob"

// The receiver of Sony's KV-1400, read off the KV-1400E's own schematic (chassis SCC-192A-A), parts list and alignment pages [A], service manual pp. 15, 29–30 and 36: https://archive.org/download/manualslib-id-4267546/714b82.pdf. No document for the UK's KV-1400UB was found; it is taken to differ from the E only in its sound and where its IF stands, which the picture's path drawn here never reaches.
// Its IF response is not printed. Sony's own System I curve puts the chroma subcarrier "50%(6dB) below the peak" [A], KV-1320UB service manual p. 17: https://archive.org/download/manualslib-id-3799783/55e2c9.pdf, and the IF's fall is taken as a Gaussian through that point, a guess.
function intermediateGain(hertz) {
  const share = hertz / SUBCARRIER

  return Math.exp(-Math.LN2 * share * share)
}

// Luminance comes off delay line DL301, taken as a line of R301's 1.5 kΩ, past a shunt of L301 120 µH, C301 22 pF and R367 2.2 kΩ to the divider of R302 3.3 kΩ and R303 2.7 kΩ, which the signal sees as the two in parallel, through R304 680 Ω and a bridged-T trap, R305 470 Ω bridged by C302 and C303 7 pF with T301 from between them to IC301's pin 23, then R306 22 kΩ with C304 3.3 µF to pin 24. Pin 23 is taken as ground: the colour killer switches the trap in whenever burst is received. T301's Q, L301's and pin 24's input are not given: 40, 30 and 10 kΩ are taken.
// T301 is turned "to minimize the 4.43 MHz component" [A], p. 15. IC301's own peaking is fixed, its SHARPNESS pin tied to the rail, and how much it lifts is not documented; it is not drawn. DL301's delay is not printed: it is taken to delay the luminance exactly as the chroma path delays the colour, so both paths are drawn without phase.
const r301 = resistor(1.5e3),
  l301 = inductor(120e-6, 30),
  c301 = capacitor(22e-12),
  r367 = resistor(2.2e3),
  r302 = resistor(3.3e3),
  r303 = resistor(2.7e3),
  r304 = resistor(680),
  r305 = resistor(470),
  c302 = capacitor(7e-12),
  c303 = capacitor(7e-12),
  r306 = resistor(22e3),
  c304 = capacitor(3.3e-6),
  pin24 = resistor(10e3),
  tank = parallel(l301, c301, r367),
  divided = parallel(r302, r303),
  peaking = series(tank, divided),
  coupling = parallel(r306, c304),
  beyondCoupling = series(coupling, pin24),
  atPin = divider(coupling, pin24)

// Chroma is taken off the same detector through R312 150 Ω and C310 100 pF, L302 8.2 µH to ground, R313 1 kΩ and C311 10 nF to IC301's pin 1 [A], p. 29. The detector's output impedance, L302's Q and pin 1's input are not given: 220 Ω, 40 and 2 kΩ are taken. T303, the band-pass after it, has no figures printed and is not drawn; nor are the C board's cathode drivers, whose bandwidth turns on the tube's cathode capacitance, which is not given [A], p. 30. Both would take more of the ripple the colour differences keep at twice the subcarrier. The set's ACC holds the chroma to the burst's level, RV303 setting it [A], p. 29, so the path is taken at unit gain at the subcarrier and the burst's own gain on the way taken out.
const detector = resistor(220),
  r312 = resistor(150),
  c310 = capacitor(100e-12),
  l302 = inductor(8.2e-6, 40),
  r313 = resistor(1e3),
  c311 = capacitor(10e-9),
  pin1 = resistor(2e3),
  takingOff = series(detector, r312, c310),
  towardPin = series(r313, c311),
  pastCoil = series(towardPin, pin1),
  atCoil = parallel(l302, pastCoil),
  takeOff = divider(takingOff, atCoil),
  toPin = divider(towardPin, pin1)

// IC302's B−Y, G−Y and R−Y each leave through R351 560 Ω with C347 270 pF to ground and R352 1.5 kΩ at the pin [A], p. 30. The pin's output and the C board's input are not given: 100 Ω and 6 kΩ are taken.
const differencePin = resistor(100),
  r352 = resistor(1.5e3),
  r351 = resistor(560),
  c347 = capacitor(270e-12),
  cBoard = resistor(6e3),
  smoothing = parallel(c347, cBoard),
  pastR351 = series(r351, smoothing),
  fromPin = parallel(r352, pastR351),
  leavingPin = divider(differencePin, fromPin),
  smoothed = divider(r351, smoothing)

// Luminance and colour are both taken from the aerial over the same span either side of a sample, 1.5 µs. Drawn so, the trap stands 27 dB down at the subcarrier, where its circuit with the Q taken stands 33 and with a Q from 20 to 80 stands 41 to 23 [E].
const TAPS = 97,
  REACH = (TAPS - 1) / 2

// DL302, a 1H delay line [A], p. 30, averages each line's colour with the line's before it, in the standard PAL-D arrangement its alignment shows [A], p. 16: 63.943 µs, the odd number of the subcarrier's half periods nearest a line, which keeps the carrier's phase across it [E]. The C board matrixes the colour differences with luminance; its figures are taken as PAL's, "E′Y = 0.299 E′R + 0.587 E′G + 0.114 E′B" [A], ITU-R BT.470-6, Table 2 item 2.4: https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.470-6-199811-S!!PDF-E.pdf
const LUMA = [0.299, 0.587, 0.114]

// The owner turns PICTURE, COLOR and BRIGHTNESS under the lid [A], RV401–RV403, p. 29; there is no hue or sharpness control. Where they rest is a guess. The tube's curve is not documented for the 350LB22, and sRGB's stands in for it as for the monitors' tubes; BT.470's "assumed gamma value of the receiver", 2.8, is what the broadcaster corrected for, not a figure of this tube.
const PICTURE = 1,
  COLOUR = 1,
  BRIGHTNESS = 0

// Two impedances side by side.
function together(one, other) {
  const product = multiply(one, other),
    sum = add(one, other)

  return divide(product, sum)
}

// The trap's three arms meet at T301's top, which nothing else touches, so
// they load the line as the triangle between their far ends would.
function lumaOf(t301) {
  return function (hertz) {
    const left = c302(hertz),
      right = c303(hertz),
      leg = t301(hertz),
      leftRight = multiply(left, right),
      rightLeg = multiply(right, leg),
      legLeft = multiply(leg, left),
      pairs = add(leftRight, rightLeg),
      products = add(pairs, legLeft),
      bridged = divide(products, leg),
      bridge = r305(hertz),
      across = together(bridge, bridged),
      toGroundBefore = divide(products, right),
      toGroundAfter = divide(products, left),
      coupled = beyondCoupling(hertz),
      beyond = together(toGroundAfter, coupled),
      onward = add(across, beyond),
      afterFeed = together(toGroundBefore, onward),
      fed = r304(hertz),
      intoFeed = add(fed, afterFeed),
      peaked = peaking(hertz),
      atLine = together(peaked, intoFeed),
      line = r301(hertz),
      intoLine = add(line, atLine),
      fromLine = divide(atLine, intoLine),
      pastFeed = divide(afterFeed, intoFeed),
      pastTrap = divide(beyond, onward),
      reachingPin = atPin(hertz),
      throughFeed = multiply(fromLine, pastFeed),
      throughTrap = multiply(pastTrap, reachingPin)

    return multiply(throughFeed, throughTrap)
  }
}

function difference(hertz) {
  const leaving = leavingPin(hertz),
    reaching = smoothed(hertz)

  return multiply(leaving, reaching)
}

function chromaGain(hertz) {
  const taken = takeOff(hertz),
    reaching = toPin(hertz)

  return magnitude(taken) * magnitude(reaching) * intermediateGain(hertz)
}

// The taps of the colour path as one filter on the aerial before the set's
// own carrier is taken out of it: the take-off's band about the subcarrier,
// then each colour difference's low-pass, both drawn without phase.
function colourTaps(rate, burstGain) {
  const atSubcarrier = chromaGain(SUBCARRIER),
    steadyDifference = difference(1),
    steady = magnitude(steadyDifference),
    shifted = function (hertz) {
      const banded = Math.max(Math.abs(hertz + SUBCARRIER), 1),
        lowered = Math.max(Math.abs(hertz), 1),
        band = chromaGain(banded) / atSubcarrier,
        loweredDifference = difference(lowered),
        smoothedShare = magnitude(loweredDifference) / steady

      return [(2 * band * smoothedShare) / burstGain, 0]
    },
    shape = { rate, first: -REACH, count: TAPS, real: false, trueAt: 0 },
    [real, imaginary] = taps(shifted, shape),
    turnsASample = SUBCARRIER / rate,
    turnedReal = [],
    turnedImaginary = []

  // Taken back to the aerial's own band: each tap turns with the carrier it
  // will meet there.
  for (let index = 0; index < TAPS; index++) {
    const angle = TURN * (index - REACH) * turnsASample,
      turn = [Math.cos(angle), Math.sin(angle)],
      weight = [real[index], imaginary[index]],
      [a, b] = multiply(weight, turn)

    turnedReal.push(a)
    turnedImaginary.push(b)
  }

  return [turnedReal, turnedImaginary]
}

// Scored by what of the subcarrier reaches the pin, which the alignment
// turns T301 to bring least.
function trapScore(inductance) {
  const trap = inductor(inductance, 40),
    luma = lumaOf(trap),
    reaching = luma(SUBCARRIER)

  return magnitude(reaching)
}

function lumaTaps(rate) {
  const trapInductance = tuned(40e-6, 150e-6, trapScore),
    trap = inductor(trapInductance, 40),
    luma = lumaOf(trap),
    steadily = luma(1e5),
    steady = magnitude(steadily),
    answer = function (hertz) {
      const reaching = luma(hertz)

      return [(magnitude(reaching) / steady) * intermediateGain(hertz), 0]
    }

  const shape = { rate, first: -REACH, count: TAPS, real: true, trueAt: 0 }

  return taps(answer, shape)
}

// What a KV-1400 makes of an aerial's PAL: luminance and colour taken apart,
// the colour decoded against the carrier its burst gives and averaged over
// two lines, and the three matrixed back for the tube, as light.
export default class Receiver {
  node
  lines
  settings

  #decoded

  constructor(aerial, { anisotropy }) {
    const { columns, lines } = aerial,
      rate = columns / LINE,
      [colourReal, colourImaginary] = colourTaps(rate, aerial.burstGain),
      lumaWeights = lumaTaps(rate),
      lumaTapWeights = uniformArray(lumaWeights, "float"),
      colourRealWeights = uniformArray(colourReal, "float"),
      colourImaginaryWeights = uniformArray(colourImaginary, "float")

    const decoding = Fn(function () {
        const at = uv(),
          column = at.x.mul(columns).floor(),
          row = at.y.mul(lines).floor(),
          height = row.add(0.5).div(lines),
          luma = float(0).toVar(),
          real = float(0).toVar(),
          imaginary = float(0).toVar()

        Loop(TAPS, function ({ i }) {
          const tap = float(i),
            sample = column.sub(tap).add(REACH),
            beforeEnd = sample.lessThan(columns),
            onLine = sample.greaterThanEqual(0).and(beforeEnd),
            across = sample.add(0.5).div(columns),
            sampleAt = vec2(across, height),
            carried = aerial.node.sample(sampleAt).level(0),
            present = float(onLine),
            signal = carried.x.mul(present),
            lumaWeight = lumaTapWeights.element(i),
            realWeight = colourRealWeights.element(i),
            imaginaryWeight = colourImaginaryWeights.element(i),
            lumaPart = signal.mul(lumaWeight),
            realPart = signal.mul(realWeight),
            imaginaryPart = signal.mul(imaginaryWeight)

          luma.addAssign(lumaPart)
          real.addAssign(realPart)
          imaginary.addAssign(imaginaryPart)
        })

        const carrier = aerial.carrierAt(column, row),
          angle = carrier.mul(TURN),
          cosine = cos(angle),
          sine = sin(angle),
          swing = aerial.swingAt(row),
          // The carrier taken out: the band turned down to nothing.
          realCosine = real.mul(cosine),
          imaginarySine = imaginary.mul(sine),
          imaginaryCosine = imaginary.mul(cosine),
          realSine = real.mul(sine),
          inPhase = realCosine.add(imaginarySine),
          quadrature = imaginaryCosine.sub(realSine),
          u = quadrature.negate(),
          v = inPhase.mul(swing)

        return vec4(luma, u, v, 1)
      }),
      decodedSignal = decoding(),
      decoded = rtt(decodedSignal, columns, lines, {
        type: HalfFloatType,
        minFilter: NearestFilter,
        magFilter: NearestFilter,
        generateMipmaps: false,
        autoUpdate: false
      })

    const picture = uniform(PICTURE),
      colour = uniform(COLOUR),
      brightness = uniform(BRIGHTNESS),
      matrixing = Fn(function () {
        const at = uv(),
          row = at.y.mul(lines).floor(),
          before = row.sub(1).max(0),
          height = before.add(0.5).div(lines),
          beforeAt = vec2(at.x, height),
          here = decoded.sample(at).level(0),
          earlier = decoded.sample(beforeAt).level(0),
          bothU = here.y.add(earlier.y),
          bothV = here.z.add(earlier.z),
          u = bothU.mul(0.5).mul(colour),
          v = bothV.mul(0.5).mul(colour),
          redShare = v.div(V_WEIGHT),
          blueShare = u.div(U_WEIGHT),
          red = here.x.add(redShare),
          blue = here.x.add(blueShare),
          redPart = red.mul(LUMA[0]),
          bluePart = blue.mul(LUMA[2]),
          green = here.x.sub(redPart).sub(bluePart).div(LUMA[1]),
          driven = vec3(red, green, blue),
          drive = driven.mul(picture).add(brightness).clamp(0, 1),
          light = sRGBTransferEOTF(drive)

        return vec4(light, 1)
      }),
      matrixed = matrixing(),
      node = rtt(matrixed, columns, lines, {
        type: UnsignedByteType,
        colorSpace: SRGBColorSpace,
        generateMipmaps: true,
        minFilter: LinearMipmapLinearFilter,
        magFilter: LinearFilter,
        autoUpdate: false,
        anisotropy
      })

    function turned(control) {
      return function (value) {
        control.value = value
        node.textureNeedsUpdate = true
      }
    }

    this.node = node
    this.lines = lines
    this.settings = {
      picture: new Knob(PICTURE, turned(picture)),
      colour: new Knob(COLOUR, turned(colour)),
      brightness: new Knob(BRIGHTNESS, turned(brightness))
    }
    this.#decoded = decoded
    aerial.passTo(this)
  }

  refresh() {
    this.#decoded.textureNeedsUpdate = true
    this.node.textureNeedsUpdate = true
  }

  dispose() {
    this.#decoded.dispose()
    this.node.dispose()
  }
}
