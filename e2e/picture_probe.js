import {
  MeshBasicNodeMaterial,
  PlaneGeometry,
  QuadMesh,
  RenderTarget,
  SRGBColorSpace,
  WebGPURenderer
} from "three/webgpu"
import Cpc from "../src/js/emulator/cpc.js"
import Lm1889 from "../src/js/models/lm1889.js"
import Modulator from "../src/js/models/modulator.js"
import Receiver from "../src/js/models/receiver.js"
import { ScreenMaterial } from "../src/js/models/index.js"
import Spectrum from "../src/js/emulator/spectrum.js"
import Tea2000 from "../src/js/models/tea2000.js"
import createModule from "../src/js/emulator/module.js"

// Four texels across and down the target unless asked for more, so the halves
// of the raster land in rows of their own with none of them straddling the
// seam. A line is read an eighth of the way in from each edge of a target, the
// first and last of four, and well inside each half of a taller one.
const ACROSS = 4,
  DOWN = 4,
  INSET = 1 / 8

const CHANNEL_MAX = 0xff

// The links a UK machine's board has, as cpc.js boots it.
const AMSTRAD = 0b111

// Each computer stood and never run, its raster and its colours being what is
// read, and the encoder that puts its picture on a television's aerial.
const COMPUTERS = {
  cpc6128: {
    stand(module, anisotropy) {
      module._desk_boot_cpc6128(AMSTRAD)

      return new Cpc(module, { anisotropy, boot: null })
    },
    Aerial: Modulator
  },
  spectrum48: {
    stand(module, anisotropy) {
      module._desk_boot_spectrum48()

      return new Spectrum(module, { anisotropy, computer: "spectrum48", boot: null })
    },
    Aerial: Lm1889
  },
  spectrumplus2: {
    stand(module, anisotropy) {
      module._desk_boot_spectrumplus2()

      return new Spectrum(module, { anisotropy, computer: "spectrumplus2", boot: null })
    },
    Aerial: Tea2000
  }
}

function channelsOf(pixels, texel) {
  const at = texel * 4

  return [pixels[at], pixels[at + 1], pixels[at + 2]]
}

function lineOf(pixels, first, across) {
  return Array.from({ length: across }, (_unused, texel) => channelsOf(pixels, first + texel))
}

// A half of the raster takes one code, or a run of codes repeated along each
// of its lines.
function fill(framebuffer, start, end, columns, laid) {
  const pattern = [laid].flat()

  for (let at = start; at < end; at++) {
    framebuffer[at] = pattern[(at % columns) % pattern.length]
  }
}

// The television's tube, a Trinitron.
const TELEVISION = "350LB22"

// A monitor is shown the machine's own picture; a television what its receiver
// makes of the aerial its encoder gives it, of the computer named.
function shownOn(tube, picture, { Aerial, anisotropy, computer }) {
  const televised = tube == TELEVISION

  if (!televised) {
    return { shown: picture, stages: [] }
  }

  const aerial = new Aerial(picture, computer),
    received = new Receiver(aerial, { anisotropy })

  return { shown: received, stages: [aerial, received] }
}

// Rasters of two halves, the first filling the top, laid through the light a
// screen of that tube makes of them, the CTM644's unless another is named, its
// settings turned as given, and read back off the target: the first texel of a
// line in each half, and the whole of those lines. A target the raster's own
// size reads its texels.
export default async function readPicture(
  frames,
  { tube = "3701B22-TC20", settings = {}, across = ACROSS, down = DOWN, computer = "cpc6128" } = {}
) {
  const emulator = await createModule(),
    renderer = new WebGPURenderer({ antialias: false })

  await renderer.init()

  const anisotropy = renderer.getMaxAnisotropy(),
    { stand, Aerial } = COMPUTERS[computer],
    machine = stand(emulator, anisotropy),
    { picture } = machine,
    { columns, lines: rows } = picture,
    framebufferAt = emulator._desk_framebuffer(),
    framebuffer = emulator.HEAPU8.subarray(framebufferAt, framebufferAt + columns * rows),
    half = Math.floor(rows / 2) * columns,
    rgb = code => emulator._desk_rgb(code),
    { shown, stages } = shownOn(tube, picture, { Aerial, anisotropy, computer }),
    glass = new PlaneGeometry(),
    screen = new ScreenMaterial(glass, shown, tube),
    material = new MeshBasicNodeMaterial(),
    quad = new QuadMesh(material),
    target = new RenderTarget(across, down, { depthBuffer: false })

  material.colorNode = shown.node
  material.toneMapped = false
  target.texture.colorSpace = SRGBColorSpace

  for (const [name, value] of Object.entries(settings)) {
    screen.settings[name].value = value
  }

  function wanted(laid) {
    const [code] = [laid].flat(),
      packed = rgb(code)

    return [(packed >> 16) & CHANNEL_MAX, (packed >> 8) & CHANNEL_MAX, packed & CHANNEL_MAX]
  }

  const inset = Math.floor(down * INSET),
    bottomRow = across * inset,
    topRow = across * (down - 1 - inset),
    reads = []

  for (const [topLaid, bottomLaid] of frames) {
    fill(framebuffer, 0, half, columns, topLaid)
    fill(framebuffer, half, framebuffer.length, columns, bottomLaid)
    picture.refresh()
    renderer.setRenderTarget(target)
    quad.render(renderer)
    renderer.setRenderTarget(null)

    const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, across, down)

    reads.push({
      // A readback starts at the bottom of a target and ends at its top.
      bottom: channelsOf(pixels, bottomRow),
      top: channelsOf(pixels, topRow),
      bottomLine: lineOf(pixels, bottomRow, across),
      topLine: lineOf(pixels, topRow, across),
      wantTop: wanted(topLaid),
      wantBottom: wanted(bottomLaid)
    })
  }

  for (const stage of stages) {
    stage.dispose()
  }

  machine.dispose()
  screen.dispose()
  glass.dispose()
  material.dispose()
  target.dispose()
  renderer.dispose()

  return reads
}
