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
import Knob from "../knob"

const CHANNEL_MAX = 0xff

// A palette position means nothing between one entry and the next, so the
// codes become light before anything filters, mips or blurs them.
export default class Picture {
  node
  columns
  lines

  // The figures the machine's signals are worked out with that are guesses,
  // each a knob the reader may turn.
  settings

  #fed = null
  #followers = []
  #indices
  #palette
  #rgb
  #signals

  // The raster of a machine's codes, and what its sockets carry for each: the
  // signals a tube may read, by the pins it reads them on, each worked out
  // from the code, from its R, G and B as shares of the chip's full output,
  // and from the guesses given, as they stand.
  constructor(framebuffer, { columns, rows, codes, rgb, signals, guesses, anisotropy }) {
    const indices = new DataTexture(framebuffer, columns, rows, RedFormat, UnsignedByteType)

    indices.minFilter = NearestFilter
    indices.magFilter = NearestFilter
    indices.generateMipmaps = false
    indices.needsUpdate = true

    const colours = Array.from({ length: codes }, () => new Color()),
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

    const feedAgain = () => this.#feedAgain(),
      knobs = Object.entries(guesses).map(([name, value]) => [name, new Knob(value, feedAgain)])

    this.#indices = indices
    this.#palette = colours
    this.#rgb = rgb
    this.#signals = signals
    this.settings = Object.fromEntries(knobs)
    this.node = node
    this.columns = columns
    this.lines = rows
  }

  // R, G and B for a code, as shares of the chip's full output.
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

  // A tube reads the pins it names, and makes light of what they carry: each
  // code is laid through that light, as linear light.
  feed(pins, light) {
    const signalOf = this.#signals[pins],
      { settings } = this

    for (const [code, colour] of this.#palette.entries()) {
      const levels = this.levelsOf(code),
        signal = signalOf({ code, levels, settings }),
        lit = light(signal)

      colour.copy(lit)
    }

    this.#fed = { pins, light }
    this.refresh()
  }

  #feedAgain() {
    const { pins, light } = this.#fed

    this.feed(pins, light)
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
