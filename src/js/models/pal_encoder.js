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
import { HalfFloatType, NearestFilter } from "three/webgpu"
import { TURN, magnitude, phaseOf, taps } from "./networks"

// The aerial is carried at 2048 samples a line, twice a CPC's sixteen a microsecond, so the subcarrier's products, up to twice its 4.43 MHz, stand below half the rate; at the raster's own rate they would fold back into the picture [E].
const SAMPLES_A_LINE = 2048

// Which way PAL turns V's carrier on a line: over on alternate lines.
function swingOf(row) {
  return row.mod(2).mul(-2).add(1)
}

function filtered(pass, columns, lines) {
  return rtt(pass, columns, lines, {
    type: HalfFloatType,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    generateMipmaps: false,
    autoUpdate: false
  })
}

// A board's colour encoder between a computer's raster and a television's
// aerial: each code's luminance and colour differences, filtered as the board
// passes them in, the differences modulated on the subcarrier and banded as the
// board bands them on the way out, and added to the luminance. The aerial is
// laid as a television times it, from the line sync's middle and from the
// frame sync's first line.
export default class PalEncoder {
  node
  columns = SAMPLES_A_LINE
  lines

  // How long a line lasts, in seconds.
  line

  // How much stronger the burst reaches the aerial than a burst of PAL's own
  // size against the colours, left at the chip, would: by the band they share
  // on the way, and by the size the chip gives it.
  burstGain

  #burstTurns
  #followers = []
  #frame = uniform(0)
  #input
  #turnsAFrame
  #turnsALine
  #turnsASample

  // The signals are each code's luminance and colour differences. The raster's
  // line sync stands at the raster sample given, and the frame sync began the
  // rows given before its first row. The luma and the differences answer for
  // what reaches the chip of each, low-passed over the taps given, and the
  // chroma for what the board makes of the modulated colour on its way out;
  // the burst is its size against PAL's own, against the colours it carries.
  constructor(
    picture,
    { signals, line, subcarrier, syncMiddle, rowsBefore, luma, differences, chroma, burst }
  ) {
    const { lines } = picture,
      rate = SAMPLES_A_LINE / line,
      rasterSamplesASample = picture.columns / SAMPLES_A_LINE,
      turnsASample = subcarrier / rate,
      inputCount = Math.max(luma.taps, differences.taps),
      lumaWeights = this.#inputTaps(luma, { rate, count: inputCount }),
      differenceWeights = this.#inputTaps(differences, { rate, count: inputCount }),
      [chromaReal, chromaImaginary] = this.#turnedTaps(chroma, { rate, turnsASample, subcarrier }),
      palette = uniformArray(signals, "vec3"),
      lumaTaps = uniformArray(lumaWeights, "float"),
      differenceTaps = uniformArray(differenceWeights, "float"),
      chromaRealTaps = uniformArray(chromaReal, "float"),
      chromaImaginaryTaps = uniformArray(chromaImaginary, "float"),
      // Burst rides through the same band, so a set locked to it turns with it.
      burstBand = chroma.answer(subcarrier)

    this.lines = lines
    this.line = line
    this.burstGain = magnitude(burstBand) * burst
    this.#burstTurns = phaseOf(burstBand) / TURN
    this.#turnsASample = turnsASample
    this.#turnsALine = (subcarrier * line) % 1
    this.#turnsAFrame = (subcarrier * lines * line) % 1

    const filtering = Fn(function () {
        const at = uv(),
          column = at.x.mul(SAMPLES_A_LINE).floor(),
          row = at.y.mul(lines).floor(),
          rasterRow = row.add(lines - rowsBefore).mod(lines),
          rasterLine = int(rasterRow),
          sum = vec3(0).toVar()

        Loop(inputCount, function ({ i }) {
          const tap = float(i),
            back = column.sub(tap),
            sample = back.mul(rasterSamplesASample).floor().add(syncMiddle),
            beforeEnd = sample.lessThan(picture.columns),
            onRaster = sample.greaterThanEqual(0).and(beforeEnd),
            held = sample.clamp(0, picture.columns - 1),
            heldSample = int(held),
            code = picture.codeAt(heldSample, rasterLine),
            signal = palette.element(code),
            present = float(onRaster),
            lumaWeight = lumaTaps.element(i).mul(present),
            differenceWeight = differenceTaps.element(i).mul(present),
            lumaPart = signal.x.mul(lumaWeight),
            differencesPart = signal.yz.mul(differenceWeight),
            contribution = vec3(lumaPart, differencesPart)

          sum.addAssign(contribution)
        })

        return vec4(sum, 1)
      }),
      filteredInput = filtering(),
      inputNode = filtered(filteredInput, SAMPLES_A_LINE, lines),
      turnsAt = this.#turnsAt.bind(this)

    const modulating = Fn(function () {
        const at = uv(),
          column = at.x.mul(SAMPLES_A_LINE).floor(),
          row = at.y.mul(lines).floor(),
          height = row.add(0.5).div(lines),
          hereAt = vec2(at.x, height),
          here = inputNode.sample(hereAt).level(0),
          swing = swingOf(row),
          real = float(0).toVar(),
          imaginary = float(0).toVar()

        Loop(chroma.taps, function ({ i }) {
          const tap = float(i),
            back = column.sub(tap),
            started = back.greaterThanEqual(0),
            onLine = float(started),
            across = back.add(0.5).div(SAMPLES_A_LINE),
            backAt = vec2(across, height),
            signal = inputNode.sample(backAt).level(0),
            u = signal.y.mul(onLine),
            v = signal.z.mul(swing).mul(onLine),
            tapReal = chromaRealTaps.element(i),
            tapImaginary = chromaImaginaryTaps.element(i),
            realV = tapReal.mul(v),
            imaginaryU = tapImaginary.mul(u),
            imaginaryV = tapImaginary.mul(v),
            realU = tapReal.mul(u),
            realPart = realV.add(imaginaryU),
            imaginaryPart = imaginaryV.sub(realU)

          real.addAssign(realPart)
          imaginary.addAssign(imaginaryPart)
        })

        const turns = turnsAt(column, row),
          angle = turns.mul(TURN),
          cosine = cos(angle),
          sine = sin(angle),
          inPhase = real.mul(cosine),
          quadrature = imaginary.mul(sine),
          modulated = inPhase.sub(quadrature),
          composite = here.x.add(modulated)

        return vec4(composite, 0, 0, 1)
      }),
      composite = modulating()

    this.node = filtered(composite, SAMPLES_A_LINE, lines)
    this.#input = inputNode
    picture.passTo(this)
  }

  // The subcarrier a set locked to the burst regenerates, in turns, at a
  // sample of the aerial.
  carrierAt(column, row) {
    const sent = this.#turnsAt(column, row),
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

  // Turns of the subcarrier at a sample of the aerial, from where the frame's
  // first line began it.
  #turnsAt(column, row) {
    const line = fract(row.mul(this.#turnsALine)),
      along = column.mul(this.#turnsASample),
      turns = this.#frame.add(line).add(along)

    // A sine is only good across one turn on a GPU, so whole turns are dropped.
    return fract(turns)
  }

  // A causal low-pass's taps, as many as asked, those past its own count none.
  #inputTaps({ answer, taps: count }, { rate, count: padded }) {
    const shape = { rate, first: 0, count, real: true, trueAt: 0 },
      weights = taps(answer, shape),
      none = new Array(padded - count).fill(0)

    return [...weights, ...none]
  }

  // The subcarrier's turns through the chroma's taps: the band works on the
  // modulated colour, so each tap turns with the carrier it meets.
  #turnedTaps(chroma, { rate, turnsASample, subcarrier }) {
    const shape = { rate, first: 0, count: chroma.taps, real: true, trueAt: subcarrier },
      real = taps(chroma.answer, shape),
      turnedReal = [],
      turnedImaginary = []

    for (const [tap, weight] of real.entries()) {
      const angle = -TURN * tap * turnsASample

      turnedReal.push(weight * Math.cos(angle))
      turnedImaginary.push(weight * Math.sin(angle))
    }

    return [turnedReal, turnedImaginary]
  }
}
