import {
  Box2,
  Color,
  ColorManagement,
  LinearSRGBColorSpace,
  Matrix3,
  MeshBasicNodeMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3
} from "three/webgpu"
import {
  Fn,
  If,
  dFdx,
  dFdy,
  float,
  fwidth,
  mix,
  renderGroup,
  uniform,
  uv,
  vec2,
  vec3
} from "three/tsl"
import Knob from "../knob"

// Trial slot fill; the CTM644 slot proportions remain unmeasured.
const SLOT_FILL = 0.8

// One channel of three; each slot covers SLOT_FILL of its pitch both ways.
const MASK_MEAN = (SLOT_FILL * SLOT_FILL) / 3

// Counted over the halved horizontal coordinate, whose period spans two phosphor pitches. Neither is tunable: the mask stops tiling and MASK_MEAN stops matching if either moves.
const COLUMNS = 6,
  ROWS = 2

// Tuned by eye; no measurement stands behind any of them.
const SLOT_CUTOFF = [0.5, 1],
  SPREAD_CUTOFF = [1, 4],
  LINE_CUTOFF = [0.35, 1]

function surfaceMapping(geometry) {
  const coordinates = geometry.getAttribute("uv"),
    bounds = new Box2(),
    point = new Vector2(),
    span = new Vector2(),
    centre = new Vector2(),
    size = new Vector3()

  for (let index = 0; index < coordinates.count; index++) {
    point.fromBufferAttribute(coordinates, index)
    bounds.expandByPoint(point)
  }

  geometry.computeBoundingBox()
  geometry.boundingBox.getSize(size)
  bounds.getSize(span)
  bounds.getCenter(centre)

  const millimetres = new Vector2(size.x, size.z).multiplyScalar(1000).divide(span),
    origin = new Vector2(geometry.boundingBox.min.x, geometry.boundingBox.min.z).multiplyScalar(
      1000
    ),
    offset = bounds.min.clone().multiply(millimetres)

  origin.sub(offset)

  return { millimetres, origin, centre }
}

function pulseIntegral(coordinate, duty) {
  const shifted = coordinate.add(duty / 2),
    whole = shifted.floor(),
    part = shifted.fract().min(duty)

  return whole.mul(duty).add(part)
}

// A box average over a pixel still leaves energy above its Nyquist rate: https://pbr-book.org/4ed/Textures_and_Materials/Texture_Sampling_and_Antialiasing
function slotCoverage(coordinate, footprint, duty, repeats) {
  const span = footprint.max(0.00001),
    half = span.mul(0.5),
    left = coordinate.sub(half),
    right = coordinate.add(half),
    before = pulseIntegral(left, duty),
    after = pulseIntegral(right, duty),
    coverage = after.sub(before).div(span),
    unresolved = span.mul(repeats).smoothstep(...SLOT_CUTOFF)

  return mix(coverage, duty, unresolved)
}

function phosphors(at) {
  const span = fwidth(at),
    horizontalFootprint = span.x.mul(0.5),
    horizontalUnresolved = horizontalFootprint.mul(COLUMNS).greaterThanEqual(SLOT_CUTOFF[1]),
    verticalUnresolved = span.y.mul(ROWS).greaterThanEqual(SLOT_CUTOFF[1]),
    unresolved = horizontalUnresolved.and(verticalUnresolved),
    resolved = unresolved.not()

  const illuminate = Fn(function () {
    const light = vec3(MASK_MEAN).toVar()

    If(resolved, function () {
      const vertical = [at.y, at.y.add(0.5)],
        down = vertical.map(coordinate => slotCoverage(coordinate, span.y, SLOT_FILL, ROWS)),
        channels = []

      for (let channel = 0; channel < 3; channel++) {
        const columns = []

        for (let parity = 0; parity < 2; parity++) {
          const horizontal = at.x.sub((channel + 0.5) / 3 + parity).mul(0.5),
            across = slotCoverage(horizontal, horizontalFootprint, SLOT_FILL / COLUMNS, COLUMNS),
            lit = across.mul(down[parity])

          columns.push(lit)
        }

        const emitted = columns[0].add(columns[1])

        channels.push(emitted)
      }

      const detailed = vec3(...channels)

      light.assign(detailed)
    })

    return light
  })

  return illuminate()
}

// CRT spot size and video bandwidth both spread the signal spatially, AAPM TG18 §2.3.1.3: https://www.aapm.org/pubs/reports/OR_03.pdf
function horizontalLight(picture, at, gradientX, gradientY, width) {
  const source = picture.sample(at).grad(gradientX, gradientY),
    across = gradientX.x.abs(),
    down = gradientY.x.abs(),
    footprint = across.add(down),
    gaussianOffset = Math.sqrt(3),
    sigma = width.max(0.000001),
    relativeFootprint = footprint.div(sigma),
    visible = relativeFootprint.smoothstep(...SPREAD_CUTOFF).oneMinus(),
    positiveWidth = width.greaterThan(0),
    resolved = visible.greaterThan(0),
    spreading = positiveWidth.and(resolved)

  const reconstruct = Fn(function () {
    const light = source.rgb.toVar()

    If(spreading, function () {
      const distance = width.mul(gaussianOffset),
        offset = vec2(distance, 0),
        before = at.sub(offset),
        after = at.add(offset),
        left = picture.sample(before).grad(gradientX, gradientY),
        right = picture.sample(after).grad(gradientX, gradientY),
        sides = left.rgb.add(right.rgb),
        centre = source.rgb.mul(4),
        blurred = sides.add(centre).div(6),
        filtered = mix(source.rgb, blurred, visible)

      light.assign(filtered)
    })

    return light
  })

  return { light: reconstruct(), source: source.rgb }
}

function pictureLight(picture, at, lines, width, horizontalWidth) {
  const gradientX = dFdx(at).toVar(),
    gradientY = dFdy(at).toVar(),
    footprint = fwidth(at).y.mul(lines),
    unresolved = footprint.smoothstep(...LINE_CUTOFF),
    variance = width.mul(width),
    neighbour = variance.reciprocal().mul(-0.5).exp(),
    nextNeighbour = variance.reciprocal().mul(-2).exp(),
    tails = neighbour.add(nextNeighbour).mul(2),
    peak = tails.add(1),
    gaussianArea = Math.sqrt(2 * Math.PI),
    mean = width.mul(gaussianArea).div(peak),
    horizontal = horizontalLight(picture, at, gradientX, gradientY, horizontalWidth),
    average = horizontal.light.mul(mean)

  // Snapped rows require unsnapped gradients for mip selection: https://threejs.org/docs/pages/TextureNode.html#grad
  const reconstruct = Fn(function () {
    const light = average.toVar(),
      resolved = unresolved.lessThan(1)

    If(resolved, function () {
      const line = at.y.mul(lines).sub(0.5),
        nearest = line.floor(),
        pixelVariance = footprint.mul(footprint).div(12),
        spread = variance.add(pixelVariance).sqrt(),
        amplitude = width.div(spread).div(peak),
        contributions = []

      for (let offset = -1; offset <= 2; offset++) {
        const row = nearest.add(offset),
          distance = line.sub(row).div(spread),
          weight = distance.mul(distance).mul(-0.5).exp().mul(amplitude),
          vertical = row.add(0.5).div(lines),
          sampleAt = vec2(at.x, vertical),
          sample = horizontalLight(picture, sampleAt, gradientX, gradientY, horizontalWidth),
          belowLast = row.lessThan(lines),
          inside = row.greaterThanEqual(0).and(belowLast),
          coverage = float(inside),
          emitted = sample.light.mul(weight),
          contribution = emitted.mul(coverage)

        contributions.push(contribution)
      }

      const detailed = contributions.reduce((sum, contribution) => sum.add(contribution)),
        filtered = mix(detailed, average, unresolved)

      light.assign(filtered)
    })

    return light
  })

  return { light: reconstruct(), source: horizontal.source, mean }
}

function glowLight(picture, at, radius, source) {
  const gradientX = dFdx(at).toVar(),
    gradientY = dFdy(at).toVar(),
    footprint = fwidth(at),
    relative = footprint.div(radius),
    shortest = relative.x.min(relative.y),
    visible = shortest.smoothstep(...SPREAD_CUTOFF).oneMinus(),
    resolved = visible.greaterThan(0)

  const convolve = Fn(function () {
    const light = source.toVar()

    If(resolved, function () {
      const gaussianOffset = Math.sqrt(3),
        step = radius.mul(gaussianOffset),
        centre = source.mul(16 / 36),
        contributions = [centre]

      // Informed by CRT-Royale's cheaper bloom: https://docs.libretro.com/shader/crt_royale/#preset-versions
      for (let row = -1; row <= 1; row++) {
        for (let column = -1; column <= 1; column++) {
          const central = row == 0 && column == 0

          if (central) {
            continue
          }

          const displacement = vec2(column, row).mul(step),
            sampleAt = at.add(displacement),
            sample = picture.sample(sampleAt).grad(gradientX, gradientY),
            afterStart = sampleAt.greaterThanEqual(0).all(),
            beforeEnd = sampleAt.lessThanEqual(1).all(),
            inside = afterStart.and(beforeEnd),
            coverage = float(inside),
            horizontalWeight = column == 0 ? 4 : 1,
            verticalWeight = row == 0 ? 4 : 1,
            weight = (horizontalWeight * verticalWeight) / 36,
            weighted = sample.rgb.mul(weight),
            contribution = weighted.mul(coverage)

          contributions.push(contribution)
        }
      }

      const blurred = contributions.reduce((sum, contribution) => sum.add(contribution)),
        filtered = mix(source, blurred, visible)

      light.assign(filtered)
    })

    return light
  })

  return convolve()
}

// Three phosphors behind a slotted mask, fed R, G and B: the CTM644's.
// Its macro photographs show segmented RGB columns [D]: http://cpc.sylvestre.org/technique/technique_gfx8.html
// Ten green columns there across seven Mode 1 pixels is 1.4 raster samples to a triad, and the sweep is laid 308.0 mm across its 800 swept columns, so 0.385 mm a sample gives the 0.54 below [E].
// Its tube's curve is not documented, and sRGB's, drawn after the tubes of its day, stands in for it.
function colourTube({ at, surface, picture }) {
  const settings = {
      phosphorPitch: uniform(0.54),
      slotPitch: uniform(0.65),
      scanlineWidth: uniform(0.3)
    },
    pitch = vec2(settings.phosphorPitch, settings.slotPitch),
    millimetres = vec2(surface.millimetres),
    origin = vec2(surface.origin),
    physical = at.mul(millimetres).add(origin).div(pitch)

  function light([red, green, blue]) {
    return new Color().setRGB(red, green, blue, SRGBColorSpace)
  }

  picture.feed("RGB", light)

  return { settings, mask: phosphors(physical), maskMean: MASK_MEAN }
}

// The 310GNB31's last three characters name its phosphor, which Toshiba's table pairs with P31 [A]: https://frank.pocnet.net/other/Toshiba/Toshiba_CathodeRayTubes(1974).pdf. Philips gives P31 at x 0.265, y 0.550 [A], Data Handbook T16 (1987), survey of screen phosphors: http://bitsavers.trailing-edge.com/components/philips/_dataBooks/1987_T16_Philips_Monochrome_Tubes_and_Deflection_Units.pdf
// That point lies outside sRGB, at linear (−0.144, 1.423, 0.178) [E]. Its red is cut to nothing and the rest scaled to green's full light, which is a choice: it lands nearer the phosphor than drawing it toward white until red is nothing does.
const P31 = new Color(0, 1, 0.125)

// One continuous phosphor fed LUM, the GT64's and the GT65's, with no mask to darken it.
// A Philips 31 cm 90° tube of its class draws its lines 0.18 to 0.37 mm wide by the shrinking-raster method [A], T16 above: where neighbouring lines just merge, which a Gaussian spot does at about twice its standard deviation. On the 0.775 mm between this tube's lines that is 0.12 to 0.24 of a line [E], and 0.22 is a guess within it; how wide the spot runs at any one brightness is not known.
// CONTRAST scales the signal from pin 6 and BRIGHTNESS sets where its black falls, with no capacitor between them and the tube, so both act before the tube's curve [A], VR601 and VR602 on the GT65's circuit diagram, CPC6128 Service Manual p20: https://archive.org/details/amstrad-cpc-6128-micro-computer-ctm-644-color-monitor-gt-65-green-monitor-service-manual. That curve is not documented for the 310GNB31, and sRGB's stands in for it as for the colour tube's.
// Where both rest is a guess. Amstrad asks that BRIGHTNESS "be kept to as low a setting as possible" and CONTRAST "adjusted to the minimum setting consistent with comfortable viewing" [A], CPC6128 User Instructions, Installation Notes and Foundation Course ch. 1 p. 4: https://archive.org/details/amstrad-cpc-6128-user-manual. It shows the 464's start-up on the GT64, the same tube, "in bright green on a duller green background" [A], CPC464 User Instructions, 1.1.2 The Green Screen Monitor: https://archive.org/details/cpc464.en; that paper stands 0.03 up LUM, so BRIGHTNESS stood a little above the tube's cut-off.
function greenTube({ picture }) {
  const settings = { scanlineWidth: uniform(0.22) }

  function light(level) {
    // The picture holds no light past full, and green cut there alone would
    // leave blue rising off P31's hue.
    const drive = settings.brightness.value + settings.contrast.value * level,
      held = Math.min(drive, 1),
      shown = new Color().setRGB(held, held, held, SRGBColorSpace)

    return shown.multiply(P31)
  }

  function lightAgain() {
    picture.feed("LUM", light)
  }

  settings.brightness = new Knob(0.1, lightAgain)
  settings.contrast = new Knob(0.9, lightAgain)
  lightAgain()

  return { settings, mask: float(1), maskMean: 1 }
}

// Three phosphor stripes behind an aperture grille, fed R, G and B by the set's receiver: the KV-1400's Trinitron, a 350LB22 [A], KV-1400E service manual p. 31: https://archive.org/download/manualslib-id-4267546/714b82.pdf
// The grille's pitch, and how much of it each stripe fills, were found in no document: both are guesses, as is every figure this tube shares with the colour tube.
const STRIPE_FILL = 0.8

// Stripes run the glass's whole height behind a grille of wires, so only the
// horizontal coordinate, counted in triads, places them.
function stripes(at) {
  const span = fwidth(at),
    unresolved = span.x.mul(3).greaterThanEqual(SLOT_CUTOFF[1]),
    resolved = unresolved.not()

  const illuminate = Fn(function () {
    const light = vec3(STRIPE_FILL / 3).toVar()

    If(resolved, function () {
      const channels = []

      for (let channel = 0; channel < 3; channel++) {
        const across = at.x.sub((channel + 0.5) / 3),
          lit = slotCoverage(across, span.x, STRIPE_FILL / 3, 3)

        channels.push(lit)
      }

      const detailed = vec3(...channels)

      light.assign(detailed)
    })

    return light
  })

  return illuminate()
}

// A television's picture is its receiver's, and the controls it gives the
// owner are turned there.
function televisionTube({ at, surface }) {
  const settings = { grillePitch: uniform(0.65), scanlineWidth: uniform(0.3) },
    millimetres = vec2(surface.millimetres),
    origin = vec2(surface.origin),
    physical = at.mul(millimetres).add(origin).div(settings.grillePitch)

  return { settings, mask: stripes(physical), maskMean: STRIPE_FILL / 3 }
}

// A colour as CIE gives it, x and y, made a colour of unit luminance.
function chromaticity([x, y]) {
  return new Vector3(x / y, 1, (1 - x - y) / y)
}

// sRGB holds no light below nothing.
const NOTHING = new Vector3()

// What each gun's light makes in linear sRGB, a tube's phosphors standing where
// given and its white where all three are full, scaled so that nothing it
// makes runs past full.
function phosphorsInSrgb({ red, green, blue, white }) {
  const [r, g, b] = [red, green, blue].map(chromaticity),
    primaries = new Matrix3(r.x, g.x, b.x, r.y, g.y, b.y, r.z, g.z, b.z),
    inverse = primaries.clone().invert(),
    shares = chromaticity(white).applyMatrix3(inverse),
    weights = new Matrix3(shares.x, 0, 0, 0, shares.y, 0, 0, 0, shares.z),
    toXyz = primaries.multiply(weights),
    { fromXYZ } = ColorManagement.spaces[LinearSRGBColorSpace],
    toSrgb = fromXYZ.clone().multiply(toXyz),
    guns = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)],
    most = new Vector3()

  for (const gun of guns) {
    const shown = gun.applyMatrix3(toSrgb).max(NOTHING)

    most.add(shown)
  }

  const fullest = Math.max(most.x, most.y, most.z)

  return toSrgb.multiplyScalar(1 / fullest)
}

// The CM8833's tube, an M34EAQ10X, one of Philips's "medium resolution colour display tube assemblies": phosphor stripes behind a slotted mask, the "Centre-to-centre distance of vertical identical colour phosphor stripes, at screen centre 0,42 mm" [A], Philips Data Handbook T8 (1986), p. 752: https://ftp.mirrorservice.org/sites/www.bitsavers.org/components/philips/_dataBooks/1986_T08_Philips_Colour_TV_Picture_Tubes_and_Colour_Data_Graphic_Display_Tube_Assemblies.pdf. How far apart its slots stand along the stripes is not given, and the CTM644's guess stands for it.
// Its phosphors stand at x 0.635, y 0.340 red, 0.315, 0.600 green and 0.150, 0.060 blue, and it was made to give white "of 9300 K + 27 M.P.C.D. (CIE co-ordinates x = 0,281, y = 0,311)" [A], pp. 752 and 760. The set's own white was set by eye, "until an optimum background colour is formed" [A], CM8833 service manual p. 2: https://archive.org/download/philipscm8833sm/philipscm8833sm.pdf, which no document names, and the tube's is taken. It is bluer than sRGB's white; its red and green stand a little past sRGB's and lose the blue they would take below nothing [E], and the most the tube makes is shown as bright as sRGB holds it, a choice.
// The tube's light rises from spot cut-off as its drive's 2.69th power [E], fitted here to its typical cathode drive characteristic with cut-off at 110 V, T8 Fig. 15, p. 761, where the service manual's grey scale sets its cathodes [A], p. 2.
const M34EAQ10X_PHOSPHORS = phosphorsInSrgb({
    red: [0.635, 0.34],
    green: [0.315, 0.6],
    blue: [0.15, 0.06],
    white: [0.281, 0.311]
  }),
  M34EAQ10X_GAMMA = 2.69

// The CM8833 drives the tube from a TDA3505, whose CONTRAST is a gain and BRIGHTNESS a black level on the R, G and B it inserts, and which limits them at "white typ. 120 %" [A], Philips Data Handbook IC02b (1986), pp. 1177–1184: https://ftp.mirrorservice.org/sites/www.bitsavers.org/components/philips/_dataBooks/1986_IC02b_Philips_Video_and_Associated_Systems_TDA1524A_to_TEA2000.pdf. Where in the chip it limits is not drawn, and it is taken after contrast and brightness, a guess. The drive is counted in shares of that limit, and light is held there.
// Its input stage takes each gun into about 80 Ω and passes it on 1.18 times larger [E], service manual p. 15, so a gun of 1.02 V, what src/js/emulator/spectrum.js guesses a +2's lit gun gives with BRIGHT up, reaches the chip at 1.2 V, its nominal being 1 V [A]: at nominal contrast, "3 dB below max." [A], it meets the limit, two thirds round the CM8833's wheel [E], service manual p. 16. The grey scale is aligned with BRIGHTNESS "to 1/4 of its range" and the screen grid turned "to just visible light" [A], p. 2, which leaves black at the tube's cut-off there [E]. Where an owner kept either wheel is not known: CONTRAST rests at the chip's nominal and BRIGHTNESS where the grey scale was aligned, both guesses. The beam-current limiter, which pulls CONTRAST down past a current not read, and what the GREEN button makes of R, G and B are not drawn.
function displayTube({ at, surface, picture }) {
  const settings = {
      phosphorPitch: uniform(0.42),
      slotPitch: uniform(0.65),
      scanlineWidth: uniform(0.3)
    },
    pitch = vec2(settings.phosphorPitch, settings.slotPitch),
    millimetres = vec2(surface.millimetres),
    origin = vec2(surface.origin),
    physical = at.mul(millimetres).add(origin).div(pitch)

  function light(levels) {
    const lit = levels.map(function (level) {
        const drive = settings.brightness.value + settings.contrast.value * level,
          held = Math.min(drive, 1)

        return held ** M34EAQ10X_GAMMA
      }),
      shown = new Vector3(...lit).applyMatrix3(M34EAQ10X_PHOSPHORS).max(NOTHING)

    return new Color().setFromVector3(shown)
  }

  function lightAgain() {
    picture.feed("RGB", light)
  }

  settings.brightness = new Knob(0, lightAgain)
  settings.contrast = new Knob(1, lightAgain)
  lightAgain()

  return { settings, mask: phosphors(physical), maskMean: MASK_MEAN }
}

// Each tube by the type its screen names.
const TUBES = {
  "3701B22-TC20": colourTube,
  "310GNB31": greenTube,
  "350LB22": televisionTube,
  M34EAQ10X: displayTube
}

export default class ScreenMaterial extends MeshBasicNodeMaterial {
  settings
  #placing

  // The figures below, and the tubes' figures not cited above, are trial settings tuned by eye, not measured properties.
  // The picture's size and place and the tube's light are read by whatever the screen lights as well as by the glass, so they are shared uniforms: three updates a plain material's own uniforms only when that material changes.
  constructor(geometry, picture, type) {
    super()

    const surface = surfaceMapping(geometry),
      at = uv(),
      tube = TUBES[type]({ at, surface, picture }),
      settings = {
        ...tube.settings,
        ...picture.settings,
        excitationWidth: uniform(0.18),
        glowRadius: uniform(0.2),
        glow: uniform(0.35),
        compensation: uniform(1),
        pictureWidth: uniform(1).setGroup(renderGroup),
        pictureHeight: uniform(1).setGroup(renderGroup),
        pictureX: uniform(0).setGroup(renderGroup),
        pictureY: uniform(0).setGroup(renderGroup),
        light: uniform(0.63).setGroup(renderGroup),
        enabled: uniform(1)
      },
      centre = vec2(surface.centre),
      scale = vec2(settings.pictureWidth, settings.pictureHeight),
      offset = vec2(settings.pictureX, settings.pictureY),
      millimetres = vec2(surface.millimetres),
      horizontalWidth = settings.excitationWidth.div(millimetres.x).div(settings.pictureWidth),
      radius = settings.glowRadius.div(millimetres).div(scale)

    this.#placing = { centre, scale, offset }

    const pictureAt = this.pictureAt(at),
      pictureLightAt = pictureLight(
        picture.node,
        pictureAt,
        picture.lines,
        settings.scanlineWidth,
        horizontalWidth
      ),
      mean = pictureLightAt.mean.mul(tube.maskMean),
      compensation = mean.reciprocal(),
      gain = mix(1, compensation, settings.compensation),
      peak = gain.mul(settings.light),
      afterStart = pictureAt.greaterThanEqual(0).all(),
      beforeEnd = pictureAt.lessThanEqual(1).all(),
      inside = afterStart.and(beforeEnd),
      coverage = float(inside),
      source = pictureLightAt.source.mul(coverage),
      direct = pictureLightAt.light.mul(tube.mask).mul(peak),
      core = direct.mul(coverage),
      combine = Fn(function () {
        const emitted = core.toVar(),
          glowing = settings.glow.greaterThan(0),
          compensating = settings.compensation.greaterThan(0),
          spreading = glowing.or(compensating)

        If(spreading, function () {
          const averaged = glowLight(picture.node, pictureAt, radius, source),
            halo = averaged.mul(mean).mul(peak),
            headroom = halo.oneMinus().max(0),
            contrast = peak.sub(halo).max(0.00001),
            allowed = headroom.div(contrast).clamp(0, 1),
            retained = settings.glow.oneMinus().min(allowed),
            combined = mix(halo, core, retained)

          // Bloom rationale: https://docs.libretro.com/shader/crt_royale/#is-this-phosphor-bloom-realistic
          emitted.assign(combined)
        })

        return emitted
      }),
      emitted = combine()

    this.settings = settings
    this.colorNode = mix(source, emitted, settings.enabled)
    this.toneMapped = false
  }

  // Where on the picture a place on the glass shows, by its uv: the picture as
  // its knobs size and place it.
  pictureAt(at) {
    const { centre, scale, offset } = this.#placing

    return at.sub(centre).sub(offset).div(scale).add(centre)
  }
}
