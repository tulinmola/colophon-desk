import {
  MeshBasicNodeMaterial,
  PlaneGeometry,
  QuadMesh,
  RenderTarget,
  SRGBColorSpace,
  WebGPURenderer
} from "three/webgpu"
import CpcPicture from "../src/js/emulator/cpc_picture.js"
import Modulator from "../src/js/models/modulator.js"
import Receiver from "../src/js/models/receiver.js"
import { ScreenMaterial } from "../src/js/models/index.js"
import createModule from "../src/js/emulator/module.js"

// Four texels across and down the target unless asked for more, so the halves
// of the raster land in rows of their own with none of them straddling the
// seam. A line is read an eighth of the way in from each edge of a target, the
// first and last of four, and well inside each half of a taller one.
const ACROSS = 4,
  DOWN = 4,
  INSET = 1 / 8

const CHANNEL_MAX = 0xff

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

// A monitor is shown the machine's own picture; a television what its receiver
// makes of the aerial the CPC's modulator gives it.
function shownOn(pins, picture, anisotropy) {
  const televised = pins == "RF"

  if (!televised) {
    return { shown: picture, stages: [] }
  }

  const aerial = new Modulator(picture),
    received = new Receiver(aerial, { anisotropy })

  return { shown: received, stages: [aerial, received] }
}

// Rasters of two halves, the first filling the top, laid through the light a
// screen reading those pins makes of them, its settings turned as given, and
// read back off the target: the first texel of a line in each half, and the
// whole of those lines. A target the raster's own size reads its texels.
export default async function readPicture(
  frames,
  { pins = "RGB", settings = {}, across = ACROSS, down = DOWN } = {}
) {
  const emulator = await createModule(),
    renderer = new WebGPURenderer({ antialias: false })

  await renderer.init()

  const columns = emulator._desk_framebuffer_width(),
    rows = emulator._desk_framebuffer_height(),
    framebuffer = new Uint8Array(columns * rows),
    half = Math.floor(rows / 2) * columns,
    rgb = code => emulator._desk_rgb(code),
    anisotropy = renderer.getMaxAnisotropy(),
    picture = new CpcPicture(framebuffer, { columns, rows, rgb, anisotropy }),
    { shown, stages } = shownOn(pins, picture, anisotropy),
    glass = new PlaneGeometry(),
    screen = new ScreenMaterial(glass, shown, pins),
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

  picture.dispose()
  screen.dispose()
  glass.dispose()
  material.dispose()
  target.dispose()
  renderer.dispose()

  return reads
}
