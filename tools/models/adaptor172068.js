import { SINCLAIR_MARK, drawSinclairMark } from "./sinclair.js"
import { draw, makeBox, makeCompound, makeCylinder } from "replicad"

// x runs across from the centre line toward the right side, seen from above with the mains end toward you, y back from the mains end and z up from the desk, in millimetres.

// Amstrad's "Power Adaptor" 172068, which came with the +2 [A], service manual p. 5: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Repair/Service%20Manual%20%2B2.pdf. Its British label reads "DC OUTPUT 9V AT 2.1 AMPS MAX" [A], on a photograph of its underside: https://i0.wp.com/popeymongames.co.uk/wp-content/uploads/2021/02/img_8617.jpg?ssl=1
// It is a box of three blocks along its length. Read on a British unit from above beside a +2, scaled by the +2's 439, https://www.sinclaircollection.site/wp-content/uploads/2022/02/22_10_7.jpg; on the underside above, straight down; and through a camera solved on that unit's mains end, https://i0.wp.com/popeymongames.co.uk/wp-content/uploads/2021/02/img_8616.jpg?ssl=1, the three agree to about 2 [E]: 96 long; the mains end 66.5 across, 0 to 29 back; the band 79 across, 29 to 60; and the ribbed DC end 73.5 across, 60 to the end. The view from above sets the DC end's overhang all on the left, the underside 3.1 on each side; the underside is taken.
// The solve stands the mains end 67 above the underside, the band 68.6 and the DC end 66.4, each ±4 [E]. Amstrad's drawing shows the band as a strap standing above the top [A], user manual p. 9: https://archive.org/download/sinclair-zx-spectrum-plus-2-manual/Sinclair-ZX-Spectrum-Plus-2-Manual.pdf. The solve's heights are taken as they stand, and the band's rise they give is within their error: a guess.
// Its edges read sharp, any rounding too small to read, and are drawn sharp. Four round dark pads about 12 across stand 22.2 and 74.3 back and 23.3 either side of the centre line, the means of the four read on the underside [E]; their height is not read, and 1.5 is taken.
// The lid parts from the base about 26 above the underside, read between 19 and 30 [E], where the mains lead leaves its end face on the unit stood on end, https://i0.wp.com/popeymongames.co.uk/wp-content/uploads/2021/02/img_8619.jpg?ssl=1, and where the DC end's ribs stop. It is drawn as a groove whose width and depth no view shows: 0.6 and 0.5 are taken.
// The underside's screw holes, slot and rating label, which no one sees on a desk, are not drawn; nor are the faint grooves that tile the tops and end faces, nor the louvres, whose places are not read.
const LENGTH = 96,
  MAINS_END = { width: 66.5, front: 0, rear: 29, height: 67 },
  BAND = { width: 79, front: 29, rear: 60, height: 68.6 },
  DC_END = { width: 73.5, front: 60, rear: LENGTH, height: 66.4 },
  PAD = { diameter: 12, along: [22.2, 74.3], across: 23.3, height: 1.5 },
  PARTING = { height: 26, width: 0.6, depth: 0.5 }

// About 36 ribs on a 2.0 pitch run back along the DC end's top and turn down its end face, reaching about 0.55 of the way down it [E], on the view from above, where they start about 10 behind the band, and on the solve's photograph, where they show as a sawtooth along its top edge. They are cut as V-grooves between sharp crests, whose depth no view gives: 0.7 is taken.
const RIBS = { count: 36, pitch: 2, start: 10, reach: 0.55, depth: 0.7 }

// On the band's top, the red "sinclair" logotype, printed, about 21.5 across and 2.5 tall, from about 31 back, its middle about 4 in from the band's left edge, reading back along the length, upright to someone at the right side [E], on the view from above. It is drawn as sinclair.js measures it, scaled to that width, where it stands 2.8 tall against the 2.5 read; the disagreement stands.
const LOGOTYPE = { from: 31, width: 21.5, middle: 4 }

// The DC lead leaves the right side 76.5 back, about 20 from the DC end [E], on the underside, near the base as Amstrad's drawing shows it, user manual p. 9 above, through a grey sleeve about 8 across [E], on the view from above, and runs grey and round, about 5 across [E], against its plug's barrel on https://i0.wp.com/popeymongames.co.uk/wp-content/uploads/2021/02/img_8614.jpg?ssl=1. The sleeve reads ribbed and grey on the view from above and smooth and black on the underside's unit [E]: the disagreement stands, and the grey is taken. It bends away within a few centimetres on both, and is drawn smooth and straight, 25 long, its axis 8 above the underside, a guess.
// Its plug is grey: a squarish nose about 15 long and 10 to 12 across, behind it a grip of about five rings about 7 long, and ahead of it a nickel barrel about three of its own diameters long [E], on that photograph. The barrel mates with the +2's "DC Input Socket 170024" [A], service manual p. 12 above, which the CPC 6128's parts list gives as "Jack DC HEC0470-01-630" [A], service manual p. 3, https://archive.org/details/Amstrad_CPC6128_Service_Manual_1985_Amstrad_Consumer_Electronics_a, Hosiden's jack for a plug 5.5 across [A]: https://d19unimvpl935s.cloudfront.net/47813_1495187353.pdf p. 11. So the barrel is 5.5 across and 16.5 long. The nose is taken 11 square, its long edges rounded by 1, and the grip 10 across, its rings not drawn: guesses. The mains lead, which runs off the desk, is not drawn.
const DC_EXIT = { along: 76.5, height: 8 },
  SLEEVE = { diameter: 8, length: 25 },
  DC_PLUG = {
    barrel: 5.5,
    barrelLength: 16.5,
    nose: 11,
    noseLength: 15,
    noseRounding: 1,
    grip: 10,
    gripLength: 7
  },
  DC_LEAD = { cable: 5, coil: 5, turns: 0 },
  CORD = "dc-lead"

// Colours read on photographs with no grey card, good for the hue and no more [E]. Against the +2 beside it in the same light, on four photographs, the case keeps the +2's hue within the readings' spread, its red and blue to its green 1.02 and 0.97 of the +2's, while its lightness spreads with the light from 0.74 to 1.40 of the +2's: https://www.sinclaircollection.site/wp-content/uploads/2022/02/22_10_7.jpg, https://www.sinclaircollection.site/wp-content/uploads/2022/02/22_11__2_doos.jpg, https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Images/angled%20view%20with%20joystick.jpg and https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Images/ZX%20Spectrum%20%2B2%20grau.jpg. So it is drawn in the +2's own grey under even light on a black ground, #686968: https://commons.wikimedia.org/wiki/File:SPECTRUM_zx2.jpg. The leads read #5a5551 on the solve's photograph, where the band's top reads #6c6964, and the plug's body, as grey as its lead on the plug's photograph, the same; and the pads #3c3734 on the underside's, where the case reads #584f42. The logotype is a few pixels across on every photograph, too few to read its red: the red the +2's own "sinclair" reads, #c5424a, on the same photograph of the +2, is taken, and the barrel nickel: guesses.
const CASE = { name: "case", colour: "#686968" },
  PAD_RUBBER = { name: "pad", colour: "#3c3734" },
  LEAD_GREY = { name: "lead", colour: "#5a5551" },
  NICKEL = { name: "nickel", colour: "#a3a199" },
  BAND_PLATE = { name: "band", colour: CASE.colour },
  RED_INK = "#c5424a"

// A printed part carries a material of its own, because the page inks its print over the material it finds.
const BAND_PRINT = "band"

// The band's print lies on a plate as thin as can carry it, printed at twenty pixels to the millimetre so that the logotype's gaps come out clean: choices of drawing.
const PRINT_PIXELS = 20,
  PLATE_THICKNESS = 0.2

// How far the triangles may stray from a curved face, in millimetres, and turn from one another along it, in radians: a choice of how finely to draw, not a figure of the machine.
const TESSELLATION = { tolerance: 0.1, angularTolerance: 0.5 }

// A cut runs this far past the faces it opens, so the kernel is never left two coplanar faces to join.
const OVERRUN = 1

const CENTRING = [0, -LENGTH / 2, 0],
  ENGLISH = "en"

// The band's top, which the printed plate covers.
const BAND_TOP = {
  left: -BAND.width / 2,
  right: BAND.width / 2,
  front: BAND.front,
  rear: BAND.rear
}

function centred(place) {
  return place.map((value, axis) => value + CENTRING[axis])
}

function centredFace({ left, right, front, rear }) {
  return { left, right, front: front + CENTRING[1], rear: rear + CENTRING[1] }
}

// A block standing on the pads.
function blockOf({ width, front, rear, height }) {
  return makeBox([-width / 2, front, PAD.height], [width / 2, rear, PAD.height + height])
}

// The ribs' profile across the DC end, for a cut into the face standing at the surface given: crests on the face, valleys sunk below it, and the cut running on past it.
function drawRibs(surface) {
  const { count, pitch, depth } = RIBS,
    half = (count * pitch) / 2,
    pen = draw([-half, surface + OVERRUN]).lineTo([-half, surface])

  for (let rib = 0; rib < count; rib++) {
    const valley = -half + (rib + 0.5) * pitch,
      crest = -half + (rib + 1) * pitch

    pen.lineTo([valley, surface - depth]).lineTo([crest, surface])
  }

  return pen.lineTo([half, surface + OVERRUN]).close()
}

// The DC end, its ribs cut back along its top from their start, and down its end face to their foot. A sketch on XZ faces toward the mains end, so the cut over the top is drawn past the DC end and run forward.
function buildDcEnd() {
  const block = blockOf({ ...DC_END, front: DC_END.front - OVERRUN }),
    top = PAD.height + DC_END.height,
    start = DC_END.front + RIBS.start,
    foot = top - RIBS.reach * DC_END.height,
    overTopProfile = drawRibs(top),
    downEndProfile = drawRibs(LENGTH),
    overTop = overTopProfile
      .sketchOnPlane("XZ", -(LENGTH + OVERRUN))
      .extrude(LENGTH + OVERRUN - start),
    downEnd = downEndProfile.sketchOnPlane("XY", foot).extrude(top + OVERRUN - foot)

  return block.cut(overTop).cut(downEnd)
}

// What the parting line's groove takes out: a slab at its height, but for each block's inside, set in from its faces by the groove's depth.
function buildPartingGroove() {
  const { height, width, depth } = PARTING,
    low = PAD.height + height - width / 2,
    outer = BAND.width / 2 + OVERRUN,
    slab = makeBox([-outer, -OVERRUN, low], [outer, LENGTH + OVERRUN, low + width]),
    mainsInside = blockOf({
      ...MAINS_END,
      width: MAINS_END.width - 2 * depth,
      front: depth,
      rear: BAND.front + OVERRUN
    }),
    bandInside = blockOf({
      ...BAND,
      width: BAND.width - 2 * depth,
      front: BAND.front + depth,
      rear: BAND.rear - depth
    }),
    dcInside = blockOf({
      ...DC_END,
      width: DC_END.width - 2 * depth,
      front: BAND.rear - OVERRUN,
      rear: LENGTH - depth
    })

  return slab.cut(mainsInside).cut(bandInside).cut(dcInside)
}

// The end blocks run on into the band, which hides their ends; the band's top stops short of its printed plate.
function buildCase() {
  const mainsEnd = blockOf({ ...MAINS_END, rear: MAINS_END.rear + OVERRUN }),
    band = blockOf({ ...BAND, height: BAND.height - PLATE_THICKNESS }),
    dcEnd = buildDcEnd(),
    groove = buildPartingGroove(),
    whole = mainsEnd.fuse(band).fuse(dcEnd).cut(groove)

  return { name: "case", shape: whole.translate(CENTRING), material: CASE }
}

function buildPads() {
  const pads = []

  for (const y of PAD.along) {
    for (const x of [-PAD.across, PAD.across]) {
      const pad = makeCylinder(PAD.diameter / 2, PAD.height + OVERRUN, [x, y, 0], [0, 0, 1])

      pads.push(pad)
    }
  }

  const all = makeCompound(pads)

  return { name: "pads", shape: all.translate(CENTRING), material: PAD_RUBBER }
}

function buildBandPlate() {
  const { left, right, front, rear } = BAND_TOP,
    top = PAD.height + BAND.height,
    plate = makeBox([left, front, top - PLATE_THICKNESS], [right, rear, top])

  return {
    name: BAND_PRINT,
    shape: plate.translate(CENTRING),
    material: BAND_PLATE,
    face: centredFace(BAND_TOP),
    print: BAND_PRINT
  }
}

function buildSleeve() {
  const sleeve = makeCylinder(
    SLEEVE.diameter / 2,
    SLEEVE.length + OVERRUN,
    [DC_END.width / 2 - OVERRUN, DC_EXIT.along, PAD.height + DC_EXIT.height],
    [1, 0, 0]
  )

  return { name: `${CORD}-sleeve`, shape: sleeve.translate(CENTRING), material: LEAD_GREY }
}

// The lead runs on from the sleeve's tip. The plug is drawn about its shoulder, the nose's front face, its barrel ahead along y and its grip behind, where the lead leaves it, and stowed inside the case, where it adds nothing to the supply's bounds: the desk lays it in the computer's socket.
function buildDcLead() {
  const { barrel, barrelLength, nose, noseLength, noseRounding, grip, gripLength } = DC_PLUG,
    tail = -(noseLength + gripLength),
    barrelShape = makeCylinder(barrel / 2, barrelLength, [0, 0, 0], [0, 1, 0]),
    noseBlock = makeBox([-nose / 2, -noseLength, -nose / 2], [nose / 2, 0, nose / 2]),
    noseShape = noseBlock.fillet(noseRounding, edge => edge.inDirection("Y")),
    gripShape = makeCylinder(grip / 2, gripLength + OVERRUN, [0, tail, 0], [0, 1, 0]),
    plug = noseShape.fuse(gripShape),
    tip = centred([DC_END.width / 2 + SLEEVE.length, DC_EXIT.along, PAD.height + DC_EXIT.height]),
    stowed = centred([0, LENGTH / 2, PAD.height + MAINS_END.height / 2])

  return [
    { name: `${CORD}-tip`, place: tip, turn: -90, parts: [] },
    {
      name: CORD,
      place: stowed,
      lead: {
        ...DC_LEAD,
        tip: `${CORD}-tip`,
        tail: `${CORD}-plug-tail`,
        sheath: `${CORD}-sleeve`,
        socket: "9v-dc-mouth"
      },
      parts: [
        { name: `${CORD}-plug`, shape: plug, material: LEAD_GREY },
        { name: `${CORD}-barrel`, shape: barrelShape, material: NICKEL },
        { name: `${CORD}-plug-tail`, place: [0, tail, 0], parts: [] }
      ]
    }
  ]
}

// The band's print, its top the band's rear edge: the logotype turned to read up it, its letters' tops toward the band's left edge, its blocks' top so far in from that edge that its middle stands where it is read.
function drawBand() {
  const width = BAND_TOP.right - BAND_TOP.left,
    depth = BAND_TOP.rear - BAND_TOP.front,
    scale = LOGOTYPE.width / SINCLAIR_MARK.width,
    middle = ((SINCLAIR_MARK.height - SINCLAIR_MARK.rise) / 2) * scale,
    across = LOGOTYPE.middle - middle,
    down = BAND_TOP.rear - LOGOTYPE.from,
    inks = { face: RED_INK, gap: CASE.colour, ground: CASE.colour },
    mark = drawSinclairMark({ x: 0, y: 0, scale, below: 0 }, inks)

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${depth}" viewBox="0 0 ${width} ${depth}">`,
    `<rect width="${width}" height="${depth}" fill="${CASE.colour}"/>`,
    `<g transform="translate(${across} ${down}) rotate(-90)">`,
    ...mark,
    "</g>",
    "</svg>"
  ].join("\n")
}

export function buildAdaptor172068() {
  return {
    tessellation: TESSELLATION,
    parts: [buildCase(), buildPads(), buildBandPlate(), buildSleeve(), ...buildDcLead()],
    prints: [{ name: BAND_PRINT, language: ENGLISH, svg: drawBand(), pixels: PRINT_PIXELS }]
  }
}
