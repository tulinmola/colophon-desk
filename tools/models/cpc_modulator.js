import {
  drawCircle,
  drawRectangle,
  drawRoundedRectangle,
  makeBox,
  makeCompound,
  makeCylinder
} from "replicad"

// x runs from the left end, y back from the front and z up from the desk, in millimetres.

// Amstrad's modulator and power supply as the MP-1 and the MP-2 share it: the "AMSTRAD MP1 Modulator/Power supply" of the 464 [A], CPC464 User Instructions: https://archive.org/details/cpc464.en, and the MP2 of the 664 and the 6128, which "should be positioned next to the right hand end" of the computer [A], CPC6128 User Instructions ch. 1 p. 3: https://archive.org/details/amstrad-cpc-6128-user-manual. Photographed from above and from behind, the two are one box but for the MP-2's 12V socket and the plate's lettering [D]: https://oldwiki.cpcwiki.eu/imgs/c/cf/Amstrad_mp-1.jpg and https://oldwiki.cpcwiki.eu/imgs/c/c9/Amstrad_mp-2.jpg

// "5 1/2w x 2 3/4h x 6 1/2l (in)" [B], 139.7 by 69.9 by 165.1, the Computer History Museum's MP-1: https://www.computerhistory.org/collections/catalog/102673163. "Modulator 120 70 170" (w h d) [A], CPC6128 Service Manual p31, technical specification: https://archive.org/details/Amstrad_CPC6128_Service_Manual_1985_Amstrad_Consumer_Electronics_a. Both give it 70 tall.
// A Schneider MP-2 photographed square from above, its width the same at every depth, reads its top 0.88 as wide as deep [E], https://oldwiki.cpcwiki.eu/imgs/7/7d/Schneider_mp_2_top.png: nearer the museum's 0.85 than Amstrad's 0.71, and the museum's 140 by 165 is taken. Amstrad's 120 stands beside it; the underside, its ends leaning in below, is about 116 across. Every figure read on that photograph is read in proportion, across to the width and along to the depth.
const WIDTH = 140,
  DEPTH = 165,
  HEIGHT = 70

// A shell with upright walls stands on a base. Its lower edge stands 0.25 of the height above the desk at the front left corner and 0.31 square from behind [E], https://oldwiki.cpcwiki.eu/imgs/c/c9/Amstrad_mp-2.jpg and https://oldwiki.cpcwiki.eu/imgs/e/e9/Mp2_3.JPG: 20 is taken. Square from behind, the base's ends lean in from the shell's ends to 12 in at the desk [E], Mp2_3 above.
// At the rear the base stands back under the shell, and every lead leaves its face just under the shell's edge [A, D], the 6128's User Instructions above and https://oldwiki.cpcwiki.eu/imgs/a/a9/Amstrad_MP1_French_SCART.jpg. How far it stands back is not measured, nor the step at the parting elsewhere: 6 and 0.5 are taken. No view shows the underside, and no feet are drawn.
const PARTING = 20,
  BASE_LEAN = 12,
  OVERHANG = 6,
  BASE_STEP = 0.5

// From above, the top's corners read rounded over about 2.4 at the rear and 4 at the front [E], Schneider unit above: 3 is taken. Its edges read soft, by how much is not read, and are drawn sharp.
const CORNER_RADIUS = 3

// Every vent is a slot about 2.2 across, on a pitch of 37 pixels both ways on the Schneider unit from above [E], 5.9 across and 6.1 along at the scales taken, cut through the top's edge and down the wall below it. Across the front 19, centred, reaching 21.1 back over the top; across the rear 19, centred, reaching 5.2 in; down each side 14, the first from 47.8 in front of the rear edge, reaching about 21.5 in, 136 and 134 pixels on the box's 879 [E]. How far they run down the walls is read only at a slant: about half the front's face and a little way down the sides on the MP-1 and the MP-2 photographed from the front left, above, and https://oldwiki.cpcwiki.eu/imgs/d/da/Mp2_4.JPG: 22 and 6 are taken, guesses. Down the rear the slots read about 20 from behind, some 60 of the shell's rear face's 135 pixels, Mp2_3 above, where Amstrad's drawing shows short notches [A], the CPC6128 User Instructions above; 12 is taken, a guess between them, and the disagreement stands.
// Through them shows the dark of the inside, drawn as a block a wall's thickness within the shell's faces; the walls' thickness is not seen, and 2 is taken.
const SLOT_WIDTH = 2.2,
  ACROSS_PITCH = 5.9,
  ALONG_PITCH = 6.1,
  FRONT_VENTS = { count: 19, reach: 21.1, drop: 22 },
  REAR_VENTS = { count: 19, reach: 5.2, drop: 12 },
  SIDE_VENTS = { count: 14, fromRear: 47.8, reach: 21.5, drop: 6 },
  WALL = 2

// The plate spans 5.7 to 134.4 across and lies 21.6 to 46.4 in front of the rear edge, dark and glossy, in a recess whose rim catches the light [E], Schneider unit above. How deep it lies is not read; its face is taken 0.4 under the top. It is the thinnest plate that can carry a print, as the other models' are, printed at sixteen pixels to the millimetre so that the smallest capitals come out clean: choices of drawing.
const PLATE = { left: 5.7, right: 134.4, rear: DEPTH - 21.6, front: DEPTH - 46.4 },
  PLATE_SINK = 0.4,
  PLATE_THICKNESS = 0.3,
  PLATE_PIXELS = 16

// Square from behind, the MP-2's 12V socket and its leads stand, from the end nearest the computer: the socket about 25 along, a coiled lead about 46, a second lead about 61, straight where it leaves and coiling further on, drawn coiled, and two straight black leads about 78 and 94, each leaving just under the shell's edge [E], Mp2_3 above, ±5; their middles are taken 3 under it. Amstrad draws them in that order seen from behind: mains, aerial, the two coiled leads and the socket [A], the 6128's User Instructions above. Which coiled lead is which is not read: the DIN lead is taken nearest the computer, so that neither crosses the other on its way to the computer's sockets, 5V DC being left of MONITOR on every CPC. The mains lead, which runs off the desk, is not drawn.
const EXIT_HEIGHT = PARTING - 3,
  EXITS = { din: 46, dc: 61, aerial: 78 }

// "The larger (6-pin DIN) plug" goes into the computer's socket "marked MONITOR", "the smaller (5V DC) plug" into the one "marked 5V DC", and the lead "fitted with an aerial plug, into the AERIAL or ANTENNA socket of your TV set" [A], CPC6128 User Instructions ch. 1 p. 3 above. The DIN and DC leads are coiled, the aerial lead straight and fixed to the box [A, D], the drawing and the photographs above.
// On the museum's MP-1 photographed from above, at its case's scale, each coiled lead is about 4.5 thick in turns about 16 across, some 28 of them, ±20% [E]: https://s3.us-west-1.wasabisys.com/chm-cms-media/media-live/w800/import/102673163.01.02.lg.jpg; Amstrad draws about two dozen [A], above. No source read gives a lead's length.
const COILED_LEAD = { cable: 4.5, coil: 16, turns: 28 }

// A DIN plug's shell is 13.2 across [C], https://en.wikipedia.org/wiki/DIN_connector, the standard's figure, as monitor_cords.js gives it. Scaled by its shell, the MP-1's reads a ribbed moulding about 17 across and 18 long, the shell standing about 7 out of it and a relief about 9 long behind [E], https://oldwiki.cpcwiki.eu/imgs/c/cf/Amstrad_mp-1.jpg and https://oldwiki.cpcwiki.eu/imgs/8/88/Amstrad_MP1_French_SCART_connectors.jpg. The shell's wall and how the relief tapers are not read: 0.4 and from 9 to the cable are taken. The ribs, the insert and the pins are not drawn, and the moulding's face shows in the shell.
const DIN_PLUG = {
  shell: 13.2,
  shellLength: 7,
  wall: 0.4,
  body: 17,
  length: 18,
  reliefStart: 9,
  relief: 9
}

// Amstrad gives the computer's 5V DC socket as "5mm" [A], CPC464/CTM640/GT64 Service Manual p2: https://archive.org/details/amstrad-cpc-464-micro-computer-ctm-640-color-monitor-gt-64-green-monitor-service-manual. Scaled by that barrel, an MP-2's plug lying side-on reads the barrel 8.6 out of a collar 10 across and 3.6 long, and a ribbed body 21.8 long tapering from 8.6 to 6.4 [E], https://oldwiki.cpcwiki.eu/imgs/c/c9/Amstrad_mp-2.jpg. Its ribs are not drawn.
const DC_PLUG = {
  barrel: 5,
  barrelLength: 8.6,
  collar: 10,
  collarLength: 3.6,
  body: 8.6,
  bodyEnd: 6.4,
  length: 21.8
}

// No source read confirms the aerial plug's type; one photographed is black with a bright tip [D], https://oldwiki.cpcwiki.eu/imgs/8/88/Mp2_2.JPG. The 48K's is borrowed whole, as spectrum48.js draws it: a Belling-Lee plug, its shell 9.525 across [C], https://en.wikipedia.org/wiki/Belling-Lee_connector, its shell's length, body, relief and cable guesses there and here.
const AERIAL_PLUG = {
    shell: 9.525,
    shellLength: 10,
    body: 13,
    length: 28,
    reliefStart: 9,
    relief: 10
  },
  AERIAL_LEAD = { cable: 5, coil: 5, turns: 0 }

// The museum's photograph above, balanced to its backdrop, reads the case #303033, a charcoal faintly blue; the plate #34373d; the coiled leads #22252a to #2e3137 and their plugs #2d2d2b to #30322d [E], alike within the readings, and each lead is drawn in its plug's plastic. No card stands in its frame, and each is good for the hue and no more; the MP-2s photographed under a flash read their coiled leads lighter, which may be the light. The plate's gloss, the aerial lead's black, the metal and the inside's dark are guesses.
const CASE = { name: "case", colour: "#303033" },
  INSIDE = { name: "inside", colour: "#141414" },
  LEAD_PLASTIC = { name: "lead", colour: "#2c2e30" },
  BLACK = { name: "black", colour: "#1c1c1d" },
  NICKEL = { name: "nickel", colour: "#a3a199" }

// A printed part carries a material of its own, because the page inks its print over the material it finds.
const PLATE_FACE = { name: "plate", colour: "#34373d", roughness: 0.65 }

// TeX Gyre Heros stands in for the lettering, its capitals 0.729 of its size and its condensed cut's 0.718: https://www.gust.org.pl/projects/e-foundry/tex-gyre/heros
const HEROS = "TeX Gyre Heros",
  HEROS_CONDENSED = "TeX Gyre Heros Cn",
  HEROS_CAP_HEIGHT = 0.729,
  HEROS_CONDENSED_CAP_HEIGHT = 0.718

// The Amstrad plate, read on the museum's MP-1 across and down its plate, in the plate's frame from its left and rear edges [E]: AMSTRAD in heavy condensed capitals 12.5 tall, 8.4 to 54.6 across on a baseline 20.2 down, and in small capitals 3.5 tall on a baseline 19.0 down "MODULE" 72.5 to 93.3 and the model's name 101.2 to 113.0. The MP-2's plate, photographed only aslant, reads the same [D], https://oldwiki.cpcwiki.eu/imgs/c/c9/Amstrad_mp-2.jpg.
// The wordmark is foil, #b1b0b0 at its brightest on the museum's photograph [E], which a print can only take flat; the small capitals are too thin there to sample, and are taken light grey, a guess.
const AMSTRAD_PLATE = {
    wordmark: { word: "AMSTRAD", left: 8.4, width: 46.2, baseline: 20.2, capHeight: 12.5 },
    module: { word: "MODULE", left: 72.5, width: 20.8, baseline: 19, capHeight: 3.5 },
    model: { left: 101.2, width: 11.8, baseline: 19, capHeight: 3.5 }
  },
  WORDMARK_INK = "#b1b0b0",
  SMALL_INK = "#a8aaad"

// A cut runs this far past the faces it opens, so the kernel is never left two coplanar faces to join.
const OVERRUN = 1

// How far the triangles may stray from a curved face, in millimetres, and turn from one another along it, in radians: a choice of how finely to draw, not a figure of the machine.
const TESSELLATION = { tolerance: 0.1, angularTolerance: 0.5 }

const CENTRING = [-WIDTH / 2, -DEPTH / 2, 0]

function centred(place) {
  return place.map((value, axis) => value + CENTRING[axis])
}

// Where the first of so many slots on a pitch stands, so that they are centred across the box.
function firstAcross(count) {
  return (WIDTH - (count - 1) * ACROSS_PITCH - SLOT_WIDTH) / 2
}

function frontAndRearSlots() {
  const slots = []

  for (const [vents, front, rear] of [
    [FRONT_VENTS, -OVERRUN, FRONT_VENTS.reach],
    [REAR_VENTS, DEPTH - REAR_VENTS.reach, DEPTH + OVERRUN]
  ]) {
    const first = firstAcross(vents.count)

    for (let slot = 0; slot < vents.count; slot++) {
      const left = first + slot * ACROSS_PITCH,
        cut = makeBox(
          [left, front, HEIGHT - vents.drop],
          [left + SLOT_WIDTH, rear, HEIGHT + OVERRUN]
        )

      slots.push(cut)
    }
  }

  return slots
}

function sideSlots() {
  const { count, fromRear, reach, drop } = SIDE_VENTS,
    slots = []

  for (let slot = 0; slot < count; slot++) {
    const rear = DEPTH - fromRear - slot * ALONG_PITCH,
      front = rear - SLOT_WIDTH,
      left = makeBox([-OVERRUN, front, HEIGHT - drop], [reach, rear, HEIGHT + OVERRUN]),
      right = makeBox(
        [WIDTH - reach, front, HEIGHT - drop],
        [WIDTH + OVERRUN, rear, HEIGHT + OVERRUN]
      )

    slots.push(left, right)
  }

  return slots
}

function buildPlateRecess() {
  const { left, right, front, rear } = PLATE

  return makeBox(
    [left, front, HEIGHT - PLATE_SINK - PLATE_THICKNESS],
    [right, rear, HEIGHT + OVERRUN]
  )
}

// The shell, cut by the vents and the plate's recess, and by whatever else the model's own rear is cut for.
function buildShell(openings = []) {
  const outline = drawRoundedRectangle(WIDTH, DEPTH, CORNER_RADIUS).translate(WIDTH / 2, DEPTH / 2),
    upright = outline.sketchOnPlane("XY", PARTING).extrude(HEIGHT - PARTING),
    vents = [...frontAndRearSlots(), ...sideSlots()],
    slots = makeCompound(vents),
    recess = buildPlateRecess(),
    cut = upright.cut(slots).cut(recess),
    shell = openings.reduce((whole, opening) => whole.cut(opening), cut)

  return { name: "shell", shape: shell.translate(CENTRING), material: CASE }
}

// The base's front and rear stand upright and its ends lean in to the underside.
function buildBase() {
  const back = DEPTH - OVERHANG,
    along = back - BASE_STEP,
    middle = (back + BASE_STEP) / 2,
    footing = drawRectangle(WIDTH - 2 * BASE_LEAN, along)
      .translate(WIDTH / 2, middle)
      .sketchOnPlane("XY", 0),
    parting = drawRectangle(WIDTH - 2 * BASE_STEP, along)
      .translate(WIDTH / 2, middle)
      .sketchOnPlane("XY", PARTING),
    base = footing.loftWith(parting, { ruled: true })

  return { name: "base", shape: base.translate(CENTRING), material: CASE }
}

// The dark seen through the vents is a block within the shell, which hides it but where they open it.
function buildInside() {
  const block = makeBox([WALL, WALL, PARTING], [WIDTH - WALL, DEPTH - WALL, HEIGHT - WALL])

  return { name: "inside", shape: block.translate(CENTRING), material: INSIDE }
}

function buildPlate() {
  const { left, right, front, rear } = PLATE,
    face = HEIGHT - PLATE_SINK,
    plate = makeBox([left, front, face - PLATE_THICKNESS], [right, rear, face])

  return {
    name: PLATE_FACE.name,
    shape: plate.translate(CENTRING),
    material: PLATE_FACE,
    face: {
      left: left + CENTRING[0],
      right: right + CENTRING[0],
      front: front + CENTRING[1],
      rear: rear + CENTRING[1]
    },
    print: PLATE_FACE.name
  }
}

function plugSection(diameter, y) {
  return drawCircle(diameter / 2).sketchOnPlane("XZ", -y)
}

// Along y from the shoulder, ahead where the plug goes in.
function cylinderAlong(diameter, from, to) {
  return makeCylinder(diameter / 2, to - from, [0, from, 0], [0, 1, 0])
}

// A plug's moulded body behind its shoulder and the relief behind it, tapering to the cable.
function plugMoulding({ body, length, reliefStart, relief }, cable) {
  const moulding = cylinderAlong(body, -length, 0),
    reliefFront = plugSection(reliefStart, -length),
    reliefEnd = plugSection(cable, -(length + relief)),
    strainRelief = reliefFront.loftWith(reliefEnd, { ruled: true })

  return moulding.fuse(strainRelief)
}

function buildDinPlug(name) {
  const figures = DIN_PLUG,
    bore = figures.shell - 2 * figures.wall,
    outside = cylinderAlong(figures.shell, 0, figures.shellLength),
    inside = cylinderAlong(bore, -OVERRUN, figures.shellLength + OVERRUN),
    shell = outside.cut(inside),
    moulding = plugMoulding(figures, COILED_LEAD.cable)

  return {
    tail: figures.length + figures.relief,
    parts: [
      { name: `${name}-plug`, shape: moulding, material: LEAD_PLASTIC },
      { name: `${name}-shell`, shape: shell, material: NICKEL }
    ]
  }
}

function buildDcPlug(name) {
  const { barrel, barrelLength, collar, collarLength, body, bodyEnd, length } = DC_PLUG,
    tail = collarLength + length,
    barrelShape = cylinderAlong(barrel, 0, barrelLength),
    collarShape = cylinderAlong(collar, -collarLength, 0),
    bodyFront = plugSection(body, -collarLength),
    bodyBack = plugSection(bodyEnd, -tail),
    bodyShape = bodyFront.loftWith(bodyBack, { ruled: true }),
    moulding = collarShape.fuse(bodyShape)

  return {
    tail,
    parts: [
      { name: `${name}-plug`, shape: moulding, material: LEAD_PLASTIC },
      { name: `${name}-barrel`, shape: barrelShape, material: NICKEL }
    ]
  }
}

function buildAerialPlug(name) {
  const plug = AERIAL_PLUG,
    shell = cylinderAlong(plug.shell, 0, plug.shellLength),
    moulding = plugMoulding(plug, AERIAL_LEAD.cable)

  return {
    tail: plug.length + plug.relief,
    parts: [
      { name: `${name}-plug`, shape: moulding, material: BLACK },
      { name: `${name}-shell`, shape: shell, material: NICKEL }
    ]
  }
}

// A lead fixed in the box leaves the base's face at its place across, headed back, in its plug's plastic. Its plug is drawn about its shoulder, ahead along y where it goes in and its tail behind, and stowed inside the box, where it adds nothing to the box's bounds: the desk lays it in the socket it names.
function buildLead({ name, across, figures, socket, plug }) {
  const tip = centred([across, DEPTH - OVERHANG, EXIT_HEIGHT]),
    stowed = centred([WIDTH / 2, DEPTH / 2, (PARTING + HEIGHT) / 2])

  return [
    { name: `${name}-tip`, place: tip, parts: [] },
    {
      name,
      place: stowed,
      lead: {
        ...figures,
        tip: `${name}-tip`,
        tail: `${name}-plug-tail`,
        sheath: `${name}-plug`,
        socket
      },
      parts: [...plug.parts, { name: `${name}-plug-tail`, place: [0, -plug.tail, 0], parts: [] }]
    }
  ]
}

function buildLeads() {
  const dinPlug = buildDinPlug("din-lead"),
    dcPlug = buildDcPlug("dc-lead"),
    aerialPlug = buildAerialPlug("aerial-lead"),
    din = buildLead({
      name: "din-lead",
      across: EXITS.din,
      figures: COILED_LEAD,
      socket: "monitor-mouth",
      plug: dinPlug
    }),
    dc = buildLead({
      name: "dc-lead",
      across: EXITS.dc,
      figures: COILED_LEAD,
      socket: "5v-dc-mouth",
      plug: dcPlug
    }),
    aerial = buildLead({
      name: "aerial-lead",
      across: EXITS.aerial,
      figures: AERIAL_LEAD,
      socket: "aerial-mouth",
      plug: aerialPlug
    })

  return [...din, ...dc, ...aerial]
}

function fontSize(capHeight, perEm) {
  return capHeight / perEm
}

// Words set from their start across a width, on a baseline, so tall in capitals: filled, or outlined with a stroke so wide; leaning, or turned anticlockwise about their start, where asked.
function drawFitted(
  fitted,
  { family = HEROS, perEm = HEROS_CAP_HEIGHT, weight = 400, ink, outline = 0, lean = 0, turn = 0 }
) {
  const size = fontSize(fitted.capHeight, perEm),
    outlined = outline > 0,
    painting = outlined ? `fill="none" stroke="${ink}" stroke-width="${outline}"` : `fill="${ink}"`

  return `<text transform="translate(${fitted.left} ${fitted.baseline}) rotate(${-turn}) skewX(${-lean})" font-family="${family}" font-size="${size}" font-weight="${weight}" ${painting} textLength="${fitted.width}" lengthAdjust="spacingAndGlyphs">${fitted.word}</text>`
}

// The plate's print, its top the plate's rear edge, drawn in the plate's own frame.
function drawPlate(drawn) {
  const width = PLATE.right - PLATE.left,
    depth = PLATE.rear - PLATE.front

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${depth}" viewBox="0 0 ${width} ${depth}">`,
    `<rect width="${width}" height="${depth}" fill="${PLATE_FACE.colour}"/>`,
    ...drawn,
    "</svg>"
  ].join("\n")
}

function drawAmstradPlate(modelName) {
  const { wordmark, module, model } = AMSTRAD_PLATE,
    named = { ...model, word: modelName },
    drawn = [
      drawFitted(wordmark, {
        family: HEROS_CONDENSED,
        perEm: HEROS_CONDENSED_CAP_HEIGHT,
        weight: 700,
        ink: WORDMARK_INK
      }),
      drawFitted(module, { ink: SMALL_INK }),
      drawFitted(named, { ink: SMALL_INK })
    ]

  return drawPlate(drawn)
}

export {
  CENTRING,
  DEPTH,
  HEROS_CONDENSED,
  HEROS_CONDENSED_CAP_HEIGHT,
  OVERHANG,
  OVERRUN,
  PARTING,
  PLATE_FACE,
  PLATE_PIXELS,
  PLATE_THICKNESS,
  TESSELLATION,
  buildBase,
  buildInside,
  buildLeads,
  buildPlate,
  buildShell,
  centred,
  drawAmstradPlate,
  drawFitted,
  drawPlate
}
