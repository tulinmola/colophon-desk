import { SINCLAIR_MARK, drawSinclairOutline } from "./sinclair.js"
import { draw, drawCircle, drawRoundedRectangle, makeBox, makeCompound } from "replicad"

// x runs across from the middle toward the player's right, y back from the middle toward the face the lead leaves, away from the player, and z up from the desk, in millimetres. What is read from the base's rear edge is given as fromRear.

// Amstrad's Sinclair SJS1, the one-button joystick sold for the grey +2: "Model: SJS1 Country of origin: United Kingdom Made in: Taiwan First year of production: 1986" [D], sinclaircollection: https://www.sinclaircollection.site/?page_id=13458. No unit has been measured: every figure below is read on a photograph, scaled as it says, or guessed, and says which.

// Square from above beside a UK +2, scaled on the +2's 439 at 2.925 pixels to the millimetre across and 2.88 along, and good to about 3 [E]: https://www.sinclaircollection.site/wp-content/uploads/2022/02/22_10_7.jpg. The upper shell stands 116 across and 77 from its rear edge to the front outline, its top flat 112 between the crests of its rounded edges; the lower shell and the bumper 120 across, standing proud of it at the sides; grooves cross the top 14.4, 29.9 and 47.6 from the rear edge, wrapping down both sides to the parting, and the top steps down into the bumper 64.9 from it.
// On the Commons photograph, scaled on the dish at 14.0 pixels to the millimetre and good to about a tenth [E]: https://upload.wikimedia.org/wikipedia/commons/8/8d/Sinclair_SJS1_joystick.jpg, the base stands 24 from its underside to its flat top, its side 21 up to the crease of its rounded top edge, the shells parting 0.36 of the way up the side.
// The bumper stands flush with the lower shell, both proud of the upper, and is taken to be the lower shell's: the shells part at the ledge along the sides, at the step in front, and at a groove across the rear face, which reads flush, a dark line on the Commons photograph [E]. Whether a groove also crosses the bumper is not seen: a reading of the photographs, not settled.
// How far the bumper drops below the top, how round the corners and the bumper's top edge are, and the grooves' width and depth are not read: a drop of 4, corners rounded 5 and the lower shell's 7, the bumper's edge rounded 2, and grooves 0.8 wide and 0.5 deep, are guesses. The top edge's rounding of 3 follows from 112 against 116 and 21 against 24.
const UPPER = { width: 116, depth: 77, corner: 5, rounding: 3 },
  LOWER = { width: 120, corner: 7 },
  HEIGHT = 24,
  PARTING = 7.6,
  GROOVES = [14.4, 29.9, 47.6],
  STEP = 64.9,
  BUMPER = { drop: 4, rounding: 2 },
  GROOVE = { width: 0.8, depth: 0.5 }

// Four dark suckers about 19 across lift the base about 4 [E], on the Commons photograph. They stand inboard of the corners, about 27 out from the middle, on the Stare komputery photograph from the player's seat, and near the rear and front faces on the Commons one [E]: https://web.archive.org/web/20241222125946/http://starekomputery.uibs.com.pl/sinclair/peryf/sjs.html. Their middles 13 in from those faces, and each a disc narrowing to 12 where it meets the base, are guesses.
const SUCKER = { diameter: 19, neck: 12, lift: 4, out: 27, inFrom: 13 }

// The dish is 41 across, its middle on the centreline 37 from the rear edge [E], on the UK top view. Its depth is not read: 2.5, its wall leaning in to 39 at its floor, is a guess.
const DISH = { diameter: 41, fromRear: 37, depth: 2.5, floor: 39 }

// The grip is a pistol grip in two halves parted down the middle of its back, over its top and down its finger face; grooves part its back into bands, finger waves run up its face toward the rear under a hood overhanging that way, and its foot is a flared skirt standing in the dish [E], on the Commons, Stare komputery and k1 photographs: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Images/Sinclair%20joystick.jpg.
// Its heights are read on the Commons photograph at the dish's scale [E]: the button's top 99 above the base's, so the grip's own top 96 under the button's 3; the skirt's top 14; the waves' crests 34, 53 and 72; the two screw holes on its left side 19 and 66; and the lowest of the four grooves on its back 24. The others are placed rather than read, evenly up to 62, below the upper hole, as k1's photograph stands them.
// Its outline fore and aft is read on Amstrad's own side view of it on the box [A, a drawing, not to scale], turned 35° to stand its base level and scaled to the grip's height [E]: https://www.sinclaircollection.site/wp-content/uploads/2025/12/20251222_135752481.png. Its skirt reaches 18.5 before and behind the dish's middle, the 37 the skirt reads across on the photographs; its back leans in toward the middle as it rises, its finger face stands 14 to 17 behind it, and its hood carries its top out to about 28. There its top runs from 1.6 before the middle; the button's 24 and the hood beyond it on the photographs want a longer top, and it is drawn from 5 before the middle to 30.5 behind it, a guess.
// Across, it reads about as wide as the dish at mid-height, about 39, and about 30 at its top, square from the player's seat on the Stare komputery photograph; k1's from the front left, and the Commons from the rear left, scaled on the dish, read the same within their tenth [E]. On the UK top view, foreshortened, the section reads 30 across and 40 fore and aft [E]; the square views are taken, and the disagreement stands.
// Only the heights above are read: the body's sections between them, and each section's figures, are shaped by hand to those readings, a guess, as are how full each section is, how far the waves stand, and the grooves' width and depth and how far round the back they run. The halves' parting, a fine line, and the screw holes, about 3 across, are not drawn.
const SKIRT = [
    { height: -2, back: 18.5, fingers: 18.5, across: 39, fullness: 0.6 },
    { height: 14, back: 17.8, fingers: 15.6, across: 38.8, fullness: 0.6 }
  ],
  BODY = [
    { height: 13.5, back: 17.3, fingers: 15, across: 38.2, fullness: 0.62 },
    { height: 25, back: 16.8, fingers: 15.1, wave: -1.1, across: 38.6, fullness: 0.62 },
    { height: 34, back: 16.3, fingers: 15.2, wave: 1, across: 39, fullness: 0.62 },
    { height: 44, back: 15.6, fingers: 15.3, wave: -1.1, across: 39, fullness: 0.62 },
    { height: 53, back: 14.6, fingers: 15.4, wave: 1, across: 38.8, fullness: 0.62 },
    { height: 63, back: 13.3, fingers: 15.7, wave: -0.9, across: 38, fullness: 0.63 },
    { height: 72, back: 11.6, fingers: 16.2, wave: 0.8, across: 36.8, fullness: 0.64 },
    { height: 80, back: 9.8, fingers: 17.6, across: 35.2, fullness: 0.66 },
    { height: 86, back: 8.2, fingers: 20.5, across: 33.8, fullness: 0.68 },
    { height: 90, back: 6.8, fingers: 25.5, across: 32, fullness: 0.7 },
    { height: 93, back: 5.6, fingers: 29.5, across: 30.8, fullness: 0.72 },
    { height: 94.8, back: 5.2, fingers: 30.5, across: 30.4, fullness: 0.74 },
    { height: 96, back: 3.4, fingers: 28.7, across: 26.6, fullness: 0.74 }
  ],
  BANDS = [24, 37, 50, 62],
  BANDS_END = -4,
  BAND_GROOVE = { width: 0.6, depth: 0.5 }

// The fire button, a red cap about 15 across and 24 fore and aft standing about 3 proud of the grip's top at its back, under the thumb, straddling the parting [E], on the UK top view and the Commons photograph. Its corners' rounding, 1.5, and how far in from the top's back edge it stands, 2, are guesses.
const BUTTON = { across: 15, length: 24, proud: 3, corner: 1.5, inFromBack: 2 }

// The "sinclair" logotype in the +2's letterforms, traced in red outline and reading toward the player, about 37 long from 32 left of the middle, its letters about 5 tall between 5 and 10 from the rear edge [E], on the UK top view and on sinclaircollection's photograph: https://www.sinclaircollection.site/wp-content/uploads/2025/12/20251222_135838890.png. It is drawn as sinclair.js measures it, scaled to that length, where it stands 4.8 tall, and its outline about a tenth of its blocks' height wide [E], on the same photograph. It reads printed rather than raised [E].
const LOGOTYPE = { left: -32, length: 37, foot: 10 },
  OUTLINE = 0.1,
  LOGOTYPE_PLATE = { left: -34, right: 7, rear: 3.5, front: 13.5 }

// The lead leaves the rear face 8 right of the middle and low on it, through a ribbed boot about 11 across of about five rings [E], on the UK top view; its middle reads 8.5 above the underside, 0.6 of the rear face's height down from its crease, on the Commons photograph [E]. The cable reads 5 to 6 across [E]; 5.5 is taken. The boot's length, 12, and its rings narrowing to 7.5, are guesses. The cable's length is not known.
const EXIT = { right: 8, up: 8.5 },
  BOOT = { diameter: 11, end: 7.5, length: 12, rings: 5 },
  LEAD = { cable: 5.5, coil: 5.5, turns: 0 },
  CORD = "joystick-cord"

// The plug is a female D9 overmoulded in grey, a rounded trapezoid narrowing toward its nose, with a ribbed boot of its own and no thumbscrews [E], on sinclaircollection's photograph above and k1's: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Images/angled%20view%20with%20joystick.jpg. ITT Cannon's receptacles of shell size DE stand their D 16,33 across its wide side, B, and 7,90 tall, D, ahead of the flange's face by 6,94, W, and draw its sides 10° from upright [A], D Subminiature catalogue p. 23, "90° Solder Termination (Machined) with Metal Bracket", served as the DD50S-1A7N-A191-A197's datasheet: https://www.uscomponent.com/datasheet/DD50S-1A7N-A191-A197.pdf. Its wide side stands uppermost, as the +2's sockets' do.
// Two SJS1s may stand in the +2's two sockets at once, whose middles stand about 30.5 apart, so its body is at most so wide [E]. Its moulding's size is not read: a nose 21 across and 12 tall widening over 16 to 28 by 14, then 8 straight, corners rounded 3, a boot of five rings narrowing from 10 to 7.5 over 14, the D's wall 0.5 and the insert's face 1 inside its mouth are guesses; the D's corners, rounded on the drawing, are drawn square, and its nine sockets are not drawn.
const D_SHELL = { wide: 16.33, tall: 7.9, lean: 10, ahead: 6.94, wall: 0.5, sunk: 1 },
  MOULDING = {
    nose: { across: 21, tall: 12 },
    body: { across: 28, tall: 14 },
    taper: 16,
    straight: 8,
    corner: 3
  },
  PLUG_BOOT = { diameter: 10, end: 7.5, length: 14, rings: 5 }

// Each of a boot's rings narrows this much from its crest to the next ring's: a guess.
const RING_DEPTH = 1

// Against the +2 beside it in the same light, on three photographs of two units, the base reads greener and darker than the +2: its red and blue to its green 0.88 and 0.98 of the +2's, and 0.69 of its light where the flash's fall could be taken out, from 0.53 to 0.90 [E]: https://www.sinclaircollection.site/wp-content/uploads/2022/02/22_10_7.jpg, https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Images/angled%20view%20with%20joystick.jpg and https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Images/Sinclair%20joystick.jpg. Laid on the +2's own grey under even light on a black ground, #686968, https://commons.wikimedia.org/wiki/File:SPECTRUM_zx2.jpg, that is #525856, taken for the base and the grip, of the same plastic. The two units differ between themselves, sinclaircollection's reading yellow-green and k1's cyan-green [E]; the medians of the readings across both are taken. Against it stand "This is a matching colour coordinated joystick" [B], ZX Computing, October 1986, https://archive.org/download/ZXComputingJunJul1985/ZXComputing/ZXComputing_Oct_1986_djvu.txt, and that every lightness was read in a flash's light, on a top glossier than the +2's: the disagreement stands.
// Colours read on photographs without a grey card, good for the hue and no more [E]: the button #bb271f and the suckers #2a2e2e on the Commons photograph; the cable #7e8789 there, within the #757c79 to #8f9596 it reads elsewhere, the plug and both boots drawn in it; and the logotype #bf4745 there. The D's nickel and the insert's black are guesses.
const CASE = { name: "case", colour: "#525856" },
  BUTTON_RED = { name: "fire-button", colour: "#bb271f" },
  SUCKER_RUBBER = { name: "sucker", colour: "#2a2e2e" },
  LEAD_GREY = { name: "lead", colour: "#7e8789" },
  NICKEL = { name: "nickel", colour: "#a3a199", roughness: 0.3 },
  INSERT_BLACK = { name: "insert", colour: "#1c1c1d" },
  LOGOTYPE_INK = "#bf4745"

// A printed part carries a material of its own, because the page inks its print over the material it finds.
const SINCLAIR_PRINT = "sinclair",
  SINCLAIR_PLATE = { name: SINCLAIR_PRINT, colour: CASE.colour }

// The logotype's print lies on a plate as thin as can carry it, sunk flush into the top, printed at twenty pixels to the millimetre: choices of drawing.
const PRINT_PIXELS = 20,
  PLATE_THICKNESS = 0.2

// How far the triangles may stray from a curved face, in millimetres, and turn from one another along it, in radians: a choice of how finely to draw, not a figure of the machine.
const TESSELLATION = { tolerance: 0.7, angularTolerance: 1.2 }

// A cut runs this far past the faces it opens, so the kernel is never left two coplanar faces to join; and the grip's cutters reach this far round it.
const OVERRUN = 1,
  GRIP_REACH = 40

const ENGLISH = "en",
  BOTTOM = SUCKER.lift,
  TOP = BOTTOM + HEIGHT,
  PARTS_AT = BOTTOM + PARTING,
  BUMPER_TOP = TOP - BUMPER.drop

function fromRear(depth) {
  return UPPER.depth / 2 - depth
}

const DISH_MIDDLE = [0, fromRear(DISH.fromRear), TOP]

// A rounded outline about the middle across, between two depths from the rear edge, on the plane at that height.
function outline(width, rear, front, corner, z) {
  const middle = fromRear((rear + front) / 2)

  return drawRoundedRectangle(width, front - rear, corner)
    .translate(0, middle)
    .sketchOnPlane("XY", z)
}

// The upper shell, or the same drawn so far inside it to cut what runs in its skin, from the underside, where the lower shell holds it, to its top, its edges rounded.
function upperShell(inset) {
  const top = TOP - inset,
    footprint = outline(UPPER.width - 2 * inset, inset, STEP, UPPER.corner - inset, BOTTOM),
    body = footprint.extrude(top - BOTTOM)

  return body.fillet(UPPER.rounding - inset, edge => edge.inPlane("XY", top))
}

// A groove across the top at its depth from the rear edge, wrapping down both sides to just above the parting.
function grooveCutter(depth, skin) {
  const y = fromRear(depth),
    half = GROOVE.width / 2,
    reach = LOWER.width / 2 + OVERRUN,
    slot = makeBox([-reach, y - half, PARTS_AT + half], [reach, y + half, TOP + OVERRUN])

  return slot.cut(skin)
}

// The parting's groove runs across the rear face, short of its rounded corners by the overrun.
function partingCutter() {
  const half = GROOVE.width / 2,
    reach = LOWER.width / 2 - LOWER.corner - OVERRUN

  return makeBox(
    [-reach, fromRear(GROOVE.depth), PARTS_AT - half],
    [reach, fromRear(-OVERRUN), PARTS_AT + half]
  )
}

function dishCutter() {
  const [x, y] = DISH_MIDDLE,
    flare = DISH.diameter + ((DISH.diameter - DISH.floor) * OVERRUN) / DISH.depth,
    floor = drawCircle(DISH.floor / 2)
      .translate(x, y)
      .sketchOnPlane("XY", TOP - DISH.depth),
    above = drawCircle(flare / 2)
      .translate(x, y)
      .sketchOnPlane("XY", TOP + OVERRUN)

  return floor.loftWith(above, { ruled: true })
}

function plateBox(bottom, top) {
  const { left, right, rear, front } = LOGOTYPE_PLATE

  return makeBox([left, fromRear(front), bottom], [right, fromRear(rear), top])
}

// The lower shell and its bumper, the upper shell stepping down into it, the grooves and the parting, the dish, and the room the logotype's plate is sunk into.
function buildBase() {
  const lower = outline(LOWER.width, 0, UPPER.depth, LOWER.corner, BOTTOM).extrude(PARTING),
    bumperFootprint = outline(LOWER.width, STEP - UPPER.corner, UPPER.depth, LOWER.corner, BOTTOM),
    bumperBody = bumperFootprint.extrude(BUMPER_TOP - BOTTOM),
    bumper = bumperBody.fillet(BUMPER.rounding, edge => edge.inPlane("XY", BUMPER_TOP)),
    upper = upperShell(0),
    whole = lower.fuse(upper).fuse(bumper),
    skin = upperShell(GROOVE.depth),
    grooves = GROOVES.map(depth => grooveCutter(depth, skin)),
    parting = partingCutter(),
    dish = dishCutter(),
    room = plateBox(TOP - PLATE_THICKNESS, TOP + OVERRUN),
    cutters = makeCompound([...grooves, parting, dish, room]),
    base = whole.cut(cutters)

  return { name: "base", shape: base, material: CASE }
}

function sucker(x, y) {
  const disc = drawCircle(SUCKER.diameter / 2)
      .translate(x, y)
      .sketchOnPlane("XY", 0),
    neck = drawCircle(SUCKER.neck / 2)
      .translate(x, y)
      .sketchOnPlane("XY", BOTTOM + OVERRUN)

  return disc.loftWith(neck, { ruled: true })
}

function buildSuckers() {
  const across = [-SUCKER.out, SUCKER.out],
    along = [fromRear(SUCKER.inFrom), fromRear(UPPER.depth - SUCKER.inFrom)],
    suckers = across.flatMap(x => along.map(y => sucker(x, y)))

  return { name: "suckers", shape: makeCompound(suckers), material: SUCKER_RUBBER }
}

function buildPlate() {
  const { left, right, rear, front } = LOGOTYPE_PLATE,
    plate = plateBox(TOP - PLATE_THICKNESS, TOP),
    face = { left, right, front: fromRear(front), rear: fromRear(rear) }

  return {
    name: SINCLAIR_PRINT,
    shape: plate,
    material: SINCLAIR_PLATE,
    face,
    print: SINCLAIR_PRINT
  }
}

// A section of the grip about the dish's middle, drawn so far inside it as asked: four quarters through its back, toward the player, its sides, and its finger face, toward the rear, each as full as given, the finger face standing out or in by its wave where it has one.
function gripSection({ height, back, fingers, wave = 0, across, fullness }, inset) {
  const half = across / 2 - inset,
    fore = inset - back,
    line = fingers - inset,
    side = (fore + line) / 2,
    aft = line + wave,
    along = fullness * (side - fore),
    reach = fullness * half

  return draw([0, fore])
    .cubicBezierCurveTo([half, side], [reach, fore], [half, side - along])
    .cubicBezierCurveTo([0, aft], [half, side + along], [reach, aft])
    .cubicBezierCurveTo([-half, side], [-reach, aft], [-half, side + along])
    .cubicBezierCurveTo([0, fore], [-half, side - along], [-reach, fore])
    .close()
    .sketchOnPlane("XY", height)
}

// The skirt and the body above it, about the dish's middle on the base's top, or the same drawn so far inside them, its top as far down, to cut what runs in their skin.
function gripLoft(inset) {
  const last = BODY.length - 1,
    skirtSections = SKIRT.map(section => gripSection(section, inset)),
    bodySections = BODY.map(function (section, index) {
      const capping = index == last,
        height = capping ? section.height - inset : section.height

      return gripSection({ ...section, height }, inset)
    }),
    [skirtFoot, ...skirtRest] = skirtSections,
    [bodyFoot, ...bodyRest] = bodySections,
    skirt = skirtFoot.loftWith(skirtRest, { ruled: true }),
    body = bodyFoot.loftWith(bodyRest, { ruled: false })

  return skirt.fuse(body)
}

// The grooves round the grip's back, cut in a skin their depth.
function buildGrip() {
  const grip = gripLoft(0),
    core = gripLoft(BAND_GROOVE.depth),
    half = BAND_GROOVE.width / 2,
    bands = BANDS.map(function (height) {
      const slab = makeBox(
        [-GRIP_REACH, -GRIP_REACH, height - half],
        [GRIP_REACH, BANDS_END, height + half]
      )

      return slab.cut(core)
    }),
    cutters = makeCompound(bands),
    cut = grip.cut(cutters)

  return { name: "grip", shape: cut.translate(DISH_MIDDLE), material: CASE }
}

function buildButton() {
  const top = BODY.at(-1),
    back = BUTTON.inFromBack - top.back,
    seat = top.height - OVERRUN,
    crown = top.height + BUTTON.proud,
    cap = drawRoundedRectangle(BUTTON.across, BUTTON.length, BUTTON.corner)
      .translate(0, back + BUTTON.length / 2)
      .sketchOnPlane("XY", seat)
      .extrude(crown - seat)

  return { name: "fire-button", shape: cap.translate(DISH_MIDDLE), material: BUTTON_RED }
}

// A ribbed boot along y from where it leaves, its rings narrowing from its diameter to its end's, each narrowing along itself to the next, the last to the cable; turned about its axis.
function ribbedBoot({ diameter, end, length, rings }) {
  const pitch = length / rings,
    radiusAt = along => (diameter + ((end - diameter) * along) / length) / 2,
    pen = draw([0, -OVERRUN]).lineTo([diameter / 2, -OVERRUN])

  for (let ring = 0; ring < rings; ring++) {
    const crest = ring * pitch,
      next = crest + pitch,
      crestRadius = radiusAt(crest),
      footRadius = radiusAt(next) - RING_DEPTH

    pen.lineTo([crestRadius, crest]).lineTo([footRadius, next])
  }

  return pen.lineTo([0, length]).close().sketchOnPlane("XY").revolve([0, 1, 0])
}

function buildBoot() {
  const boot = ribbedBoot(BOOT),
    exit = [EXIT.right, fromRear(0), BOTTOM + EXIT.up]

  return { name: CORD, shape: boot.translate(exit), material: LEAD_GREY }
}

// The D's outline across its axis, its wide side up, drawn so far inside as asked.
function dOutline(inset) {
  const lean = (D_SHELL.lean * Math.PI) / 180,
    slope = Math.tan(lean),
    slant = inset / Math.cos(lean),
    top = D_SHELL.tall / 2 - inset,
    wideHalf = D_SHELL.wide / 2 - inset * slope - slant,
    narrowHalf = D_SHELL.wide / 2 - (D_SHELL.tall - inset) * slope - slant

  return draw([-wideHalf, top])
    .lineTo([wideHalf, top])
    .lineTo([narrowHalf, -top])
    .lineTo([-narrowHalf, -top])
    .close()
}

// Along y from the shoulder, ahead where the plug goes in.
function prismAlong(drawing, from, to) {
  return drawing.sketchOnPlane("XZ", -to).extrude(to - from)
}

function mouldingOutline({ across, tall }) {
  return drawRoundedRectangle(across, tall, MOULDING.corner)
}

function buildPlug() {
  const { nose, body, taper, straight } = MOULDING,
    back = -(taper + straight),
    shoulder = mouldingOutline(nose).sketchOnPlane("XZ", 0),
    widened = mouldingOutline(body).sketchOnPlane("XZ", taper),
    tapering = shoulder.loftWith(widened, { ruled: true }),
    bodyOutline = mouldingOutline(body),
    straightPart = prismAlong(bodyOutline, back, -taper + OVERRUN),
    boot = ribbedBoot(PLUG_BOOT).rotate(180, [0, 0, 0], [0, 0, 1]).translate([0, back, 0]),
    moulding = tapering.fuse(straightPart).fuse(boot),
    face = dOutline(0),
    mouth = dOutline(D_SHELL.wall),
    outer = prismAlong(face, -OVERRUN, D_SHELL.ahead),
    bore = prismAlong(mouth, -2 * OVERRUN, D_SHELL.ahead + OVERRUN),
    shell = outer.cut(bore),
    insert = prismAlong(mouth, -OVERRUN, D_SHELL.ahead - D_SHELL.sunk)

  return [
    { name: `${CORD}-plug`, shape: moulding, material: LEAD_GREY },
    { name: `${CORD}-shell`, shape: shell, material: NICKEL },
    { name: `${CORD}-insert`, shape: insert, material: INSERT_BLACK }
  ]
}

// The lead runs on from the boot's tip, leaving toward the rear. The plug is drawn about its shoulder, the D ahead along y and its tail behind, where the lead leaves it, and stowed inside the base, where it adds nothing to the joystick's bounds: the desk lays it in the computer's socket.
function buildLead() {
  const tip = [EXIT.right, fromRear(0) + BOOT.length, BOTTOM + EXIT.up],
    stowed = [0, 0, BOTTOM + HEIGHT / 2],
    tail = -(MOULDING.taper + MOULDING.straight + PLUG_BOOT.length),
    plug = buildPlug()

  return [
    { name: `${CORD}-tip`, place: tip, parts: [] },
    {
      name: `${CORD}-lead`,
      place: stowed,
      lead: {
        ...LEAD,
        tip: `${CORD}-tip`,
        tail: `${CORD}-plug-tail`,
        sheath: CORD,
        socket: "joystick-1-mouth"
      },
      parts: [...plug, { name: `${CORD}-plug-tail`, place: [0, tail, 0], parts: [] }]
    }
  ]
}

// The logotype's print, its top the plate's rear edge: across from the plate's left edge and down from its rear.
function drawPlate() {
  const { left, right, rear, front } = LOGOTYPE_PLATE,
    width = right - left,
    depth = front - rear,
    scale = LOGOTYPE.length / SINCLAIR_MARK.width,
    blocks = SINCLAIR_MARK.height * scale,
    placing = { x: LOGOTYPE.left - left, y: LOGOTYPE.foot - blocks - rear, scale },
    inking = { ink: LOGOTYPE_INK, thickness: OUTLINE * blocks },
    mark = drawSinclairOutline(placing, inking)

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${depth}" viewBox="0 0 ${width} ${depth}">`,
    `<rect width="${width}" height="${depth}" fill="${CASE.colour}"/>`,
    ...mark,
    "</svg>"
  ].join("\n")
}

export function buildSjs1() {
  return {
    tessellation: TESSELLATION,
    parts: [
      buildBase(),
      buildSuckers(),
      buildPlate(),
      buildGrip(),
      buildButton(),
      buildBoot(),
      ...buildLead()
    ],
    prints: [{ name: SINCLAIR_PRINT, language: ENGLISH, svg: drawPlate(), pixels: PRINT_PIXELS }]
  }
}
