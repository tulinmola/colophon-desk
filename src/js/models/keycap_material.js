import {
  attribute,
  materialColor,
  mix,
  positionLocal,
  select,
  texture,
  uniform,
  uniformArray,
  uv,
  vec3
} from "three/tsl"
import { MeshStandardNodeMaterial } from "three/webgpu"

const MILLIMETRES = 0.001

// How far a cap sinks when its key is held. No source here gives the travel of
// a CPC's keys or a Spectrum's and no unit has been measured, so this is a
// guess, and the knob on the page is the whole of what stands behind it.
const KEY_TRAVEL = 3

function addedAt(key, entries) {
  const shift = attribute("_SHIFT", "float"),
    added = shift.notEqual(key),
    places = entries / 2

  return key.add(select(added, places, 0))
}

export default class KeycapMaterial extends MeshStandardNodeMaterial {
  static settings() {
    return { keyTravel: uniform(KEY_TRAVEL) }
  }

  // A keyboard whose keys carry a shift, as the +2's do, holds a key closing
  // a shift with its own place after every place, apart from the key whose
  // place it shares.
  constructor(keycap, atlas, keys, settings, shifting) {
    const { color, roughness, metalness } = keycap

    super({ color, roughness, metalness })

    const legend = attribute("_LEGEND", "vec4"),
      legendCorner = legend.xy,
      legendSize = legend.zw,
      top = uv(),
      fromMiddle = top.sub(0.5).abs(),
      onTop = fromMiddle.x.max(fromMiddle.y).lessThanEqual(0.5),
      stretched = top.mul(legendSize),
      printedAt = legendCorner.add(stretched),
      printed = texture(atlas, printedAt),
      ink = select(onTop, printed.a, 0)

    this.colorNode = mix(materialColor, printed.rgb, ink)

    const pressable = Boolean(keys)

    if (pressable) {
      const key = attribute("_KEY", "float"),
        at = shifting ? addedAt(key, keys.length) : key,
        held = uniformArray(keys, "float").element(at.toInt()),
        sunk = settings.keyTravel.mul(held).mul(MILLIMETRES)

      this.positionNode = positionLocal.sub(vec3(0, sunk, 0))
    }
  }
}
