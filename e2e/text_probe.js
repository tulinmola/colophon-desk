import {
  Color,
  MeshBasicNodeMaterial,
  QuadMesh,
  RenderTarget,
  SRGBColorSpace,
  WebGPURenderer
} from "three/webgpu"

// A character is eight lines of eight pixels, a byte a line from the top, bit 7
// the leftmost [A], SOFT 968, TXT GET MATRIX:
// https://archive.org/details/SOFT968TheAmstrad6128FirmwareManual. The
// firmware keeps them in its lower ROM from &3800 [E], read on its image.
const MATRICES_AT = 0x3800,
  SIDE = 8

const PRINTABLE = { from: 0x20, to: 0x7e }

const CHANNEL_MAX = 0xff

function charactersOf(image) {
  const known = new Map()

  for (let code = PRINTABLE.from; code <= PRINTABLE.to; code++) {
    const at = MATRICES_AT + code * SIDE,
      matrix = image.subarray(at, at + SIDE),
      key = matrix.join(),
      letter = String.fromCharCode(code)

    known.set(key, letter)
  }

  return known
}

// The picture laid white where the pen's code is and black elsewhere, read
// back one sample a texel, a true where it is lit.
async function penOf(picture, pen) {
  const renderer = new WebGPURenderer({ antialias: false }),
    material = new MeshBasicNodeMaterial(),
    quad = new QuadMesh(material),
    { columns, lines } = picture,
    target = new RenderTarget(columns, lines, { depthBuffer: false }),
    penLevels = picture.levelsOf(pen).join()

  function light(levels) {
    const lit = levels.join() == penLevels ? 1 : 0

    return new Color(lit, lit, lit)
  }

  await renderer.init()
  picture.feed("RGB", light)
  material.colorNode = picture.node
  material.toneMapped = false
  target.texture.colorSpace = SRGBColorSpace
  renderer.setRenderTarget(target)
  quad.render(renderer)
  renderer.setRenderTarget(null)

  const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, columns, lines),
    inked = new Array(columns * lines)

  // A readback starts at the bottom of a target and ends at its top.
  for (let line = 0; line < lines; line++) {
    for (let column = 0; column < columns; column++) {
      const texel = (lines - 1 - line) * columns + column

      inked[line * columns + column] = pixels[texel * 4] > CHANNEL_MAX / 2
    }
  }

  target.dispose()
  material.dispose()
  renderer.dispose()

  return inked
}

// What a machine standing at its prompt shows in the pen's code, a string a
// line from the top of its picture down to the cursor's, read against the
// characters of the firmware image given. The cursor, the last cell and the
// one lit whole, says where the cells stand and how wide a pixel is; a cell
// matching no printable character reads as a space.
export default async function readText(picture, image, pen) {
  const { columns } = picture,
    inked = await penOf(picture, pen),
    known = charactersOf(image),
    last = inked.lastIndexOf(true),
    bottom = Math.floor(last / columns),
    left = inked.indexOf(true, bottom * columns),
    beyond = inked.indexOf(false, left),
    width = beyond - left,
    pixel = width / SIDE,
    first = left - bottom * columns,
    top = bottom - SIDE + 1,
    read = []

  for (let line = top % SIDE; line < top; line += SIDE) {
    let text = ""

    for (let column = first; column + width <= columns; column += width) {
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

    const shown = text.trimEnd()

    read.push(shown)
  }

  return read
}
