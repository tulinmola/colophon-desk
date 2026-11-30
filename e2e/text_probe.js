import { MeshBasicNodeMaterial, QuadMesh, RenderTarget, WebGPURenderer } from "three/webgpu"
import { float, select, uv, vec3 } from "three/tsl"

// A character is eight lines of eight pixels, a byte a line from the top, bit 7
// the leftmost [A], SOFT 968, TXT GET MATRIX:
// https://archive.org/details/SOFT968TheAmstrad6128FirmwareManual, and a
// Spectrum's are kept the same way [E], read on its image.
const SIDE = 8

const PRINTABLE = { from: 0x20, to: 0x7e }

const CHANNEL_MAX = 0xff

// The firmware's characters by their matrices, each kept from the address
// given for character 0.
function charactersOf(image, matrices) {
  const known = new Map()

  for (let code = PRINTABLE.from; code <= PRINTABLE.to; code++) {
    const at = matrices + code * SIDE,
      matrix = image.subarray(at, at + SIDE),
      key = matrix.join(),
      letter = String.fromCharCode(code)

    known.set(key, letter)
  }

  return known
}

// The raster read back one sample a texel, a true where one of the pens' codes
// is.
async function penOf(picture, pens) {
  const renderer = new WebGPURenderer({ antialias: false }),
    material = new MeshBasicNodeMaterial(),
    quad = new QuadMesh(material),
    { columns, lines } = picture,
    target = new RenderTarget(columns, lines, { depthBuffer: false }),
    at = uv(),
    column = at.x.mul(columns).floor().toInt(),
    row = at.y.mul(lines).floor().toInt(),
    code = picture.codeAt(column, row),
    penned = pens.map(pen => code.equal(pen)).reduce((either, other) => either.or(other)),
    lit = select(penned, float(1), float(0))

  await renderer.init()
  material.colorNode = vec3(lit)
  material.toneMapped = false
  renderer.setRenderTarget(target)
  quad.render(renderer)
  renderer.setRenderTarget(null)

  const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, columns, lines),
    inked = new Array(columns * lines)

  // A readback starts at the bottom of a target and ends at its top.
  for (let line = 0; line < lines; line++) {
    for (let sample = 0; sample < columns; sample++) {
      const texel = (lines - 1 - line) * columns + sample

      inked[line * columns + sample] = pixels[texel * 4] > CHANNEL_MAX / 2
    }
  }

  target.dispose()
  material.dispose()
  renderer.dispose()

  return inked
}

// The cells laid from one corner, a string a row of them, a cell matching no
// printable character reading as a space.
function cellsFrom(inked, { columns, lines, known, pixel, left, top }) {
  const width = SIDE * pixel,
    read = []

  for (let line = top; line + SIDE <= lines; line += SIDE) {
    let text = ""

    for (let column = left; column + width <= columns; column += width) {
      const matrix = []

      for (let row = 0; row < SIDE; row++) {
        let byte = 0

        for (let bit = 0; bit < SIDE; bit++) {
          const at = (line + row) * columns + column + bit * pixel + Math.floor(pixel / 2),
            on = inked[at] ? 1 : 0

          byte = (byte << 1) | on
        }

        matrix.push(byte)
      }

      const key = matrix.join()

      text += known.get(key) ?? " "
    }

    read.push(text.trimEnd())
  }

  return read
}

// Letters and digits only: the edge of a black band reads as a run of
// underscores wherever the cells straddle it.
function lettersIn(rows) {
  const letters = rows.join("").match(/[A-Za-z0-9]/gu) ?? []

  return letters.length
}

// What a machine shows in the pens' codes, a string a row of cells from the
// top of its picture down, read against the characters of the firmware image
// given, kept from the address given for character 0, at the width of a pixel
// in samples. The cells stand wherever the most characters are read.
export default async function readText(picture, image, { pens, matrices, pixel }) {
  const { columns, lines } = picture,
    inked = await penOf(picture, pens),
    known = charactersOf(image, matrices)

  let best = []

  for (let top = 0; top < SIDE; top++) {
    for (let left = 0; left < SIDE * pixel; left++) {
      const rows = cellsFrom(inked, { columns, lines, known, pixel, left, top }),
        better = lettersIn(rows) > lettersIn(best)

      if (better) {
        best = rows
      }
    }
  }

  return best
}
