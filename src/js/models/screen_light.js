import {
  AnalyticLightNode,
  Data3DTexture,
  DataTexture,
  DataUtils,
  HalfFloatType,
  Light,
  LinearFilter,
  Matrix3,
  PhysicalLightingModel,
  RGBAFormat,
  Vector2,
  Vector3
} from "three/webgpu"
import {
  EnvironmentBRDF,
  cameraPosition,
  diffuseContribution,
  normalWorld,
  positionWorld,
  reflect,
  roughness,
  specularColorBlended,
  specularF90,
  step,
  texture,
  texture3D,
  uniform,
  uv,
  vec2,
  vec4
} from "three/tsl"

// What a reader kept waiting is told is still coming.
const LIGHT = "the screen's light"

// Which part of the picture lights a point: a lookup into its mip chain at a place and a width, as Hill and Heitz light a polygon with a texture: https://www.advances.realtimerendering.com/s2016/s2016_ltc_rnd.pdf
// How much, on the display's own parts and before it, was worked where the model was made, in tools/screen_light.js, and is read here from an atlas or a field.
// The sheen takes the lobe as a box as wide as its half-maximum and keeps the share of the box that falls on the glass, of the light a whole sky would give: three's EnvironmentBRDF [E]. A GGX lobe falls to half at tan θh = 0.644 α, so the box is as wide as twice that angle at the distance its mirror ray runs [E].
// The light carried is looked up as wide as twice its spread on the glass: a choice of how a lookup stands for the facets it sums, not a figure of any machine.
const LOBE_HALF = 0.644,
  SPREAD_WIDTH = 2

// The bytes of a display's light, as the builder packed them: gzipped, the
// length of a heading, the heading, and then the atlas, the field's Φ and its
// spots, each four bytes to a point in planes.
async function bytesOf(name) {
  const url = new URL(`../../assets/light/${name}.bin`, import.meta.url),
    response = await fetch(url),
    found = response.ok

  if (!found) {
    throw new Error(`The light the ${name} throws could not be fetched: ${response.status}`)
  }

  const unpacking = new DecompressionStream("gzip"),
    stream = response.body.pipeThrough(unpacking),
    unpacked = new Response(stream)

  return unpacked.arrayBuffer()
}

// Bytes four to a point, each channel in a plane of its own, every byte the
// difference from the one before it in its plane.
function pointsOf(planes) {
  const channels = 4,
    count = planes.length / channels,
    bytes = new Uint8Array(planes.length)

  for (let channel = 0; channel < channels; channel++) {
    const start = channel * count

    let byte = 0

    for (let at = 0; at < count; at++) {
      byte = (byte + planes[start + at]) & 255
      bytes[at * channels + channel] = byte
    }
  }

  return bytes
}

// The amount of light a step other than 0 stands for, as the builder kept it
// over the halvings given: 255 the glass filling all the sky, each step below
// it a 254th of the halvings less.
function amountOf(amountStep, stops) {
  const halvings = (stops * (amountStep - 255)) / 254

  return 2 ** halvings
}

// Where on the glass a light comes from and how widely, the first three of the
// four figures at a point, as half floats in the same place, from the shares
// of the glass's width, height and half its diagonal the builder kept.
function placeInto(halves, bytes, at, { width, height }) {
  const reach = Math.hypot(width, height) / 2,
    across = (bytes[at] / 255 - 0.5) * width,
    down = (bytes[at + 1] / 255 - 0.5) * height,
    spread = (bytes[at + 2] / 255) * reach

  halves[at] = DataUtils.toHalfFloat(across)
  halves[at + 1] = DataUtils.toHalfFloat(down)
  halves[at + 2] = DataUtils.toHalfFloat(spread)
}

// The atlas as half floats, four to a texel: across and down on the glass, the
// spread and the share; a texel holding no light wholly empty.
function atlasOf(planes, glass, stops) {
  const bytes = pointsOf(planes),
    halves = new Uint16Array(bytes.length)

  for (let at = 0; at < bytes.length; at += 4) {
    const amountStep = bytes[at + 3],
      lit = amountStep != 0

    if (lit) {
      const amount = amountOf(amountStep, stops)

      placeInto(halves, bytes, at, glass)
      halves[at + 3] = DataUtils.toHalfFloat(amount)
    }
  }

  return halves
}

// The field's Φ and spots as half floats, four to a point: Φ from its
// direction and its length, and where its light comes from as the atlas keeps
// it; a point no light reaches wholly empty.
function fieldOf(fluxPlanes, spotPlanes, glass, stops) {
  const directions = pointsOf(fluxPlanes),
    places = pointsOf(spotPlanes),
    flux = new Uint16Array(directions.length),
    spot = new Uint16Array(places.length)

  for (let at = 0; at < directions.length; at += 4) {
    const amountStep = directions[at + 3],
      lit = amountStep != 0

    if (lit) {
      const x = (directions[at] / 255 - 0.5) * 2,
        y = (directions[at + 1] / 255 - 0.5) * 2,
        z = (directions[at + 2] / 255 - 0.5) * 2,
        amount = amountOf(amountStep, stops),
        length = Math.hypot(x, y, z),
        scale = amount / length

      flux[at] = DataUtils.toHalfFloat(x * scale)
      flux[at + 1] = DataUtils.toHalfFloat(y * scale)
      flux[at + 2] = DataUtils.toHalfFloat(z * scale)
      placeInto(spot, places, at, glass)
    }
  }

  return { flux, spot }
}

function filtered(dataTexture) {
  dataTexture.type = HalfFloatType
  dataTexture.format = RGBAFormat
  dataTexture.minFilter = LinearFilter
  dataTexture.magFilter = LinearFilter
  dataTexture.needsUpdate = true

  return dataTexture
}

// The share of a width centred on a place that falls within half a length
// either side of zero.
function shareWithin(place, half, width) {
  const halfWidth = width.mul(0.5),
    low = place.sub(halfWidth).max(-half),
    high = place.add(halfWidth).min(half)

  return high.sub(low).max(0).div(width)
}

// The light a display's glass throws on whatever stands before it, as it was
// worked where the display was made: the picture its tube shows, as bright as
// the tube draws it, so that a perfect mirror would show the glass as bright as
// it is, and lifted by the light's intensity as everything else the room is lit
// by. Nothing stands between the glass and what it lights.
export default class ScreenLight extends Light {
  #atlas
  #field
  #glass
  #picture
  #screen
  #texelsPerMetre

  // A display's light is one of the things the tally given counts.
  static load(name, { tally }) {
    const loading = ScreenLight.#carried(name)

    return tally.expect(loading, LIGHT)
  }

  static async #carried(name) {
    const buffer = await bytesOf(name),
      bytes = new Uint8Array(buffer),
      length = new DataView(buffer).getUint32(0, true),
      heading = bytes.subarray(4, 4 + length),
      text = new TextDecoder().decode(heading),
      { glass, atlas, field, stops } = JSON.parse(text),
      [across, up, ahead] = field.counts,
      atlasSize = atlas * atlas * 4,
      fieldSize = across * up * ahead * 4,
      start = 4 + length,
      atlasPlanes = bytes.subarray(start, start + atlasSize),
      fluxPlanes = bytes.subarray(start + atlasSize, start + atlasSize + fieldSize),
      spotPlanes = bytes.subarray(start + atlasSize + fieldSize),
      atlasHalves = atlasOf(atlasPlanes, glass, stops),
      fieldHalves = fieldOf(fluxPlanes, spotPlanes, glass, stops),
      atlasTexture = new DataTexture(atlasHalves, atlas, atlas),
      flux = new Data3DTexture(fieldHalves.flux, across, up, ahead),
      spot = new Data3DTexture(fieldHalves.spot, across, up, ahead)

    return {
      glass,
      atlas: filtered(atlasTexture),
      field: {
        flux: filtered(flux),
        spot: filtered(spot),
        low: new Vector3(...field.low),
        high: new Vector3(...field.high),
        counts: new Vector3(...field.counts)
      }
    }
  }

  // The light carried, laid on the display where the desk has stood it, which
  // never moves after; the picture its glass shows, and the tube that shows it.
  constructor({ glass, atlas, field }, display, picture, screen) {
    super()

    const placing = display.matrixWorld,
      centre = new Vector3(...glass.centre).applyMatrix4(placing),
      turned = direction => new Vector3(...direction).transformDirection(placing),
      [across, down, facing] = [glass.across, glass.down, glass.facing].map(turned),
      uvPerMetre = new Vector2(glass.uAcross, glass.vDown),
      uvMiddle = new Vector2(...glass.uvMiddle),
      fromWorld = placing.clone().invert(),
      toWorld = new Matrix3().setFromMatrix4(placing),
      { low, high, counts } = field,
      span = high.clone().sub(low),
      inner = counts.clone().subScalar(1).divide(counts),
      edge = new Vector3(0.5, 0.5, 0.5).divide(counts),
      texelsAcross = Math.abs(glass.uAcross) * picture.columns,
      texelsDown = Math.abs(glass.vDown) * picture.lines

    this.#glass = {
      width: glass.width,
      height: glass.height,
      centre: uniform(centre),
      across: uniform(across),
      down: uniform(down),
      facing: uniform(facing),
      uvPerMetre: uniform(uvPerMetre),
      uvMiddle: uniform(uvMiddle)
    }
    this.#atlas = atlas
    this.#field = {
      flux: field.flux,
      spot: field.spot,
      low: uniform(low),
      span: uniform(span),
      inner: uniform(inner),
      edge: uniform(edge),
      fromWorld: uniform(fromWorld),
      toWorld: uniform(toWorld)
    }
    this.#picture = picture.node
    this.#screen = screen
    this.#texelsPerMetre = Math.sqrt(texelsAcross * texelsDown)
  }

  // The light on a surface laid out in the display's atlas, at its place there.
  heldAt(place) {
    const held = texture(this.#atlas, place),
      width = held.z.mul(SPREAD_WIDTH),
      shown = this.#pictureAt(held.xy, width)

    return shown.mul(held.w)
  }

  // The light the field holds at the point lit, on a surface facing its
  // normal; nothing outside the grid. A grid of n points spans its texture
  // from the middle of its first texel to the middle of its last.
  fieldLight() {
    const { flux, spot, low, span, inner, edge, fromWorld, toWorld } = this.#field,
      placed = vec4(positionWorld, 1),
      local = fromWorld.mul(placed).xyz,
      place = local.sub(low).div(span),
      at = place.mul(inner).add(edge),
      past = step(0, place),
      short = step(place, 1),
      within = past.mul(short),
      inside = within.x.mul(within.y).mul(within.z),
      ownFlux = texture3D(flux, at).xyz,
      worldFlux = toWorld.mul(ownFlux),
      amount = worldFlux.dot(normalWorld).max(0).mul(inside),
      held = texture3D(spot, at).xyz,
      width = held.z.mul(SPREAD_WIDTH),
      shown = this.#pictureAt(held.xy, width)

    return shown.mul(amount)
  }

  // The sheen, worked in the world: where the mirror ray meets the glass's
  // plane, the lobe taken as a box, and the share of it the glass holds.
  sheen() {
    const { width, height, centre, across, down, facing } = this.#glass,
      toEye = cameraPosition.sub(positionWorld).normalize(),
      before = positionWorld.sub(centre).toVar(),
      rise = before.dot(facing),
      distance = rise.max(0),
      fromEye = toEye.negate(),
      mirrored = reflect(fromEye, normalWorld),
      approach = mirrored.dot(facing).negate(),
      above = rise.greaterThan(0),
      toward = approach.greaterThan(0),
      heads = above.and(toward),
      steepest = approach.max(0.0001),
      reach = distance.div(steepest),
      run = mirrored.mul(reach),
      met = before.add(run),
      spread = roughness.pow2().mul(LOBE_HALF),
      narrowing = spread.pow2().oneMinus(),
      lobe = spread.mul(4).div(narrowing),
      footprint = reach.mul(lobe).max(0.0001),
      metAcross = met.dot(across),
      metDown = met.dot(down),
      over = vec2(metAcross, metDown),
      shareAcross = shareWithin(over.x, width / 2, footprint),
      shareDown = shareWithin(over.y, height / 2, footprint),
      shared = shareAcross.mul(shareDown),
      share = heads.select(shared, 0),
      dotNV = normalWorld.dot(toEye).clamp(),
      albedo = EnvironmentBRDF({
        dotNV,
        specularColor: specularColorBlended,
        specularF90,
        roughness
      }),
      shown = this.#pictureAt(over, footprint)

    return shown.mul(albedo).mul(share)
  }

  dispose() {
    this.#atlas.dispose()
    this.#field.flux.dispose()
    this.#field.spot.dispose()
    super.dispose()
  }

  // The colour of the picture about a place on the glass, in metres across
  // and down from its middle, over a width, where the tube shows it and as
  // bright as it draws it.
  #pictureAt(over, footprint) {
    const { uvPerMetre, uvMiddle } = this.#glass,
      offset = over.mul(uvPerMetre),
      onGlass = uvMiddle.add(offset),
      at = this.#screen.pictureAt(onGlass).clamp(0, 1),
      texels = footprint.mul(this.#texelsPerMetre).max(1),
      detail = texels.log2(),
      sample = this.#picture.sample(at).level(detail)

    return sample.rgb.mul(this.#screen.settings.light)
  }
}

// Only a surface drawn with physical light takes it: the tube's own glass and
// the glass top are drawn unlit. A part of the display laid out in its atlas
// reads the light there, and everything else reads the field.
class ScreenLightNode extends AnalyticLightNode {
  setup(builder) {
    const { lightingModel } = builder.context,
      lit = lightingModel instanceof PhysicalLightingModel

    if (lit) {
      this.#light(builder)
    }
  }

  #light(builder) {
    const { reflectedLight } = builder.context,
      { geometry } = builder,
      light = this.light,
      inAtlas = geometry.hasAttribute("uv1"),
      place = uv(1),
      held = inAtlas ? light.heldAt(place) : light.fieldLight(),
      lifted = this.colorNode,
      diffuse = held.mul(diffuseContribution).mul(lifted),
      specular = light.sheen().mul(lifted)

    reflectedLight.directDiffuse.addAssign(diffuse)
    reflectedLight.directSpecular.addAssign(specular)
  }
}

ScreenLight.registerNode(ScreenLightNode)
