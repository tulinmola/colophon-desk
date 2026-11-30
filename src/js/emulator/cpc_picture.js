import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NearestFilter,
  RedFormat,
  SRGBColorSpace,
  UnsignedByteType
} from "three/webgpu"
import { ivec2, rtt, texture, textureLoad, uniformArray, uv, vec3 } from "three/tsl"

// Every value the Gate Array can put on the cable, which is the five bits the
// INKR command keeps: gate_array_rgb in the emulator's gate_array.c.
const COLOUR_CODES = 32

const CHANNEL_MAX = 0xff

// The 6128 mixes R, G and B into the MONITOR socket's pin 6, LUM, through R131 3.3K, R132 1K and R133 10K taken at the Gate Array's pins, into the follower Q102 [A], CPC6128 Service Manual p17: https://archive.org/details/amstrad-cpc-6128-micro-computer-ctm-644-color-monitor-gt-65-green-monitor-service-manual, and the 664 through the same parts by the same numbers [A], CPC664 Service Manual p19: https://archive.org/details/amstrad-cpc-664-service-manual
// gate_array_rgb holds those pins' levels as measured on a 40010 with a monitor plugged in [D], "The Gate Array" (Grim), Appendix I: http://web.archive.org/web/20260710174425id_/https://www.grimware.org/doku.php/documentations/devices/gatearray. They are linear in volts, so LUM is their mean weighted by each resistor's conductance [E]; the sync resistor and the follower's load move it by an offset and a scale alone, which the monitor's own knobs take up.
const LUM_CONDUCTANCES = [1 / 3.3, 1 / 1, 1 / 10],
  LUM_TOTAL = LUM_CONDUCTANCES[0] + LUM_CONDUCTANCES[1] + LUM_CONDUCTANCES[2]

// What the pins a screen reads carry for one code, from R, G and B as shares
// of the Gate Array's full output.
const SIGNALS = {
  RGB: levels => levels,
  LUM: function (levels) {
    let weighted = 0

    for (const [pin, level] of levels.entries()) {
      weighted += level * LUM_CONDUCTANCES[pin]
    }

    return weighted / LUM_TOTAL
  }
}

// A palette position means nothing between one entry and the next, so the
// codes become light before anything filters, mips or blurs them.
export default class CpcPicture {
  node
  columns
  lines

  #followers = []
  #indices
  #palette
  #rgb

  constructor(framebuffer, { columns, rows, rgb, anisotropy }) {
    const indices = new DataTexture(framebuffer, columns, rows, RedFormat, UnsignedByteType)

    indices.minFilter = NearestFilter
    indices.magFilter = NearestFilter
    indices.generateMipmaps = false
    indices.needsUpdate = true

    const colours = Array.from({ length: COLOUR_CODES }, () => new Color()),
      palette = uniformArray(colours, "color"),
      sample = texture(indices, uv()),
      // A byte read from an R8 texture arrives as a fraction of 255, and the
      // code is what it was before that division.
      code = sample.r.mul(CHANNEL_MAX).add(0.5).floor().toInt(),
      entry = palette.element(code),
      converted = vec3(entry)

    // Nothing here changes but the bytes and the light a screen makes of them,
    // so the pass is run when either moves rather than on every frame drawn.
    const node = rtt(converted, columns, rows, {
      type: UnsignedByteType,
      colorSpace: SRGBColorSpace,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
      autoUpdate: false,
      anisotropy
    })

    this.#indices = indices
    this.#palette = colours
    this.#rgb = rgb
    this.node = node
    this.columns = columns
    this.lines = rows
  }

  // R, G and B on the pins for a code, as shares of the Gate Array's full
  // output.
  levelsOf(code) {
    const packed = this.#rgb(code),
      channels = [packed >> 16, packed >> 8, packed]

    return channels.map(channel => (channel & CHANNEL_MAX) / CHANNEL_MAX)
  }

  // The code on one sample of the raster, for a pass that reads the raster
  // sample by sample rather than through the light a screen makes of it.
  codeAt(column, row) {
    const at = ivec2(column, row),
      sample = textureLoad(this.#indices, at)

    return sample.r.mul(CHANNEL_MAX).add(0.5).floor().toInt()
  }

  // Whatever is made from the raster is made again each time it moves.
  passTo(follower) {
    this.#followers.push(follower)
  }

  // A screen reads R, G and B or LUM alone, and its tube makes light of what
  // they carry: each code is laid through that light, as linear light.
  feed(pins, light) {
    const signalOf = SIGNALS[pins]

    for (const [code, colour] of this.#palette.entries()) {
      const levels = this.levelsOf(code),
        signal = signalOf(levels),
        lit = light(signal)

      colour.copy(lit)
    }

    this.refresh()
  }

  // The bytes are the machine's own, so a frame is drawn by saying they moved.
  refresh() {
    this.#indices.needsUpdate = true
    this.node.textureNeedsUpdate = true

    for (const follower of this.#followers) {
      follower.refresh()
    }
  }

  dispose() {
    this.#indices.dispose()
    this.node.dispose()
  }
}
