import {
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
} from "./cpc_modulator.js"
import { makeBox, makeCylinder } from "replicad"
import drawSchneiderMark from "./schneider.js"

// The MP-2, Amstrad's modulator and power supply for the 664 and the 6128, drawn as cpc_modulator.js draws the box, with a socket at its rear for the computer's own 12V lead: "Connect the lead from the back of the computer, which is fitted with a small (12V DC) plug, into the socket at the rear of the MP2" [A], CPC6128 User Instructions ch. 1 p. 3: https://archive.org/details/amstrad-cpc-6128-user-manual. The French unit's leaflet gives it as "Prise femelle 12V 0.5A négatif au centre" [A]: https://oldwiki.cpcwiki.eu/imgs/f/f4/Mp2f_2.jpg

// Square from behind, the socket stands in a black housing under the shell's edge, its face in line with the shell's, from 16.8 to 32.1 along from the end nearest the computer and from 6.3 above the desk to the shell's edge, its bore 6.3 across about an axis 24.5 along and 15.3 up, a brass pin in it, too small to draw; over it, on the shell, a label 16 by 7.6 from 21 up [E], https://oldwiki.cpcwiki.eu/imgs/e/e9/Mp2_3.JPG, scaled by the box's width, ±1.
// The socket takes the 6128's 12V plug, as the GT65's jack does, whose bore this reading matches: gt65.js's 6.3 is taken. How deep the bore runs is not seen: 9, which takes the plug's barrel whole, is taken.
const HOUSING = { left: 16.8, right: 32.1, bottom: 6.3 },
  SOCKET = { across: 24.5, height: 15.3, bore: 6.3, depth: 9 },
  DC_LABEL = { left: 16.5, right: 32.5, bottom: 21, top: 28.6 }

// The label, read closer on the same photograph from its left and top edges [E]: a polarity mark about 2.5 down, "+" about 2.3 across and 1.9 wide, a line from 4.3 to a ring of radius 1.6 about 8.0, open to the right about 40° either side, round a dot of radius 0.75, a line from the dot to 11.7, and "−" from 12.6 to 14.7; under it "DC 12V" in bold capitals 1.55 tall, 3.9 to 13.4 across on a baseline 6.6 down. The strokes read about 0.4.
const POLARITY = {
    axis: 2.5,
    plus: { middle: 2.3, size: 1.9 },
    line: { from: 4.3 },
    ring: { middle: 8, radius: 1.6, opening: 40 },
    dot: 0.75,
    lead: 11.7,
    minus: { from: 12.6, to: 14.7 },
    stroke: 0.4
  },
  DC_WORDS = { word: "DC 12V", left: 3.9, width: 9.5, baseline: 6.6, capHeight: 1.55 }

// Under the flash of that photograph the shell reads #7a7771, the housing #393a38 and the label #5b524c [E]. Each is scaled, channel by channel, as the shell's reading is to the case's colour. The label's print is taken white, a guess.
const HOUSING_BLACK = { name: "socket-housing", colour: "#161719" },
  DC_LABEL_FACE = { name: "dc-label", colour: "#232122" },
  LABEL_INK = "#e8e6e0"

// The label is printed at twenty-four pixels to the millimetre so that its fine strokes come out clean: a choice of drawing.
const DC_LABEL_PIXELS = 24

// Schneider's plate, read on the Schneider unit from above in the plate's frame from its left and rear edges, ±0.3 [D, E], https://oldwiki.cpcwiki.eu/imgs/7/7d/Schneider_mp_2_top.png: Schneider's mark from 1.95 to 23.1 across and 5.8 to 21.3 down; "Schneider" in bold, 8.9 tall, 23.9 to 71.7 across on a baseline 14.9 down; under it COMPUTER DIVISION in leaning squared capitals 4.7 tall, 24.4 to 71.0 on a baseline 21.0 down; MODULATOR over POWER over SUPPLY in capitals 1.7 tall, each line rising 59.5° to the right from 73.5, 77.1 and 80.0 across on baselines 20.9, 19.9 and 20.0 down, 17.5, 9.3 and 10.9 long; and MP2, outlined about 0.6 wide. Its M is two strokes leaning as those lines do, each closed by an upright, its outline through the points below; P2 are upright bold capitals 15.3 tall, 103.0 to 125.6 across on a baseline 21.2 down.
// The lean of COMPUTER DIVISION, 12°, is by eye. The print reads cream, #e7e3cf at the mark's brightest, under a flash, uncalibrated.
const SCHNEIDER_PLATE = {
    mark: { left: 1.95, right: 23.1, top: 5.8, bottom: 21.3 },
    name: { word: "Schneider", left: 23.9, width: 47.8, baseline: 14.9, capHeight: 8.9 },
    division: {
      word: "COMPUTER DIVISION",
      left: 24.4,
      width: 46.6,
      baseline: 21,
      capHeight: 4.7,
      lean: 12
    },
    lines: [
      { word: "MODULATOR", left: 73.5, width: 17.5, baseline: 20.9 },
      { word: "POWER", left: 77.1, width: 9.3, baseline: 19.9 },
      { word: "SUPPLY", left: 80, width: 10.9, baseline: 20 }
    ],
    linesCapHeight: 1.7,
    linesTurn: 59.5,
    logotypeM: [
      [81.4, 20.7],
      [90, 6.1],
      [93.7, 6.1],
      [93.7, 13.9],
      [98.3, 6.1],
      [102, 6.1],
      [102, 20.8],
      [98.4, 20.8],
      [98.4, 12.2],
      [93.3, 20.8],
      [90.3, 20.8],
      [90.3, 12.3],
      [85.4, 20.7]
    ],
    logotypeP2: { word: "P2", left: 103, width: 22.6, baseline: 21.2, capHeight: 15.3 },
    logotypeStroke: 0.6
  },
  SCHNEIDER_INK = "#e7e3cf"

// The plate in English, the model's own, and Schneider's for Germany. France's units are the MP-2F, lettered "MODÈLE MP-2F" and leading to a Péritel plug [D], https://oldwiki.cpcwiki.eu/imgs/d/d5/MP-2F.jpg, which no aerial socket takes; no other lettering of an MP-2 is known, and elsewhere the English stands. The label reads alike in every language.
const ENGLISH = "en",
  GERMAN = "de"

function buildLabelRecess() {
  const { left, right, bottom, top } = DC_LABEL

  return makeBox([left, DEPTH - PLATE_THICKNESS, bottom], [right, DEPTH + OVERRUN, top])
}

function buildHousing() {
  const { left, right, bottom } = HOUSING,
    { across, height, bore, depth } = SOCKET,
    block = makeBox([left, DEPTH - OVERHANG - OVERRUN, bottom], [right, DEPTH, PARTING]),
    hole = makeCylinder(bore / 2, depth + OVERRUN, [across, DEPTH - depth, height], [0, 1, 0]),
    housing = block.cut(hole)

  return { name: "socket-housing", shape: housing.translate(CENTRING), material: HOUSING_BLACK }
}

// The socket's mouth, which the page finds by name to lay a computer's 12V lead in it, facing out of the rear.
function jackMouth() {
  const place = centred([SOCKET.across, DEPTH, SOCKET.height])

  return { name: "jack-mouth", place, turn: 180, parts: [] }
}

// Seen from behind, the label's left edge is the end further from the computer.
function labelMapping([x, , z]) {
  const across = x - CENTRING[0],
    up = z - CENTRING[2],
    { left, right, bottom, top } = DC_LABEL

  return [(right - across) / (right - left), (top - up) / (top - bottom)]
}

function buildDcLabel() {
  const { left, right, bottom, top } = DC_LABEL,
    plate = makeBox([left, DEPTH - PLATE_THICKNESS, bottom], [right, DEPTH, top])

  return {
    name: DC_LABEL_FACE.name,
    shape: plate.translate(CENTRING),
    material: DC_LABEL_FACE,
    mapping: labelMapping,
    print: DC_LABEL_FACE.name
  }
}

function drawDcLabel() {
  const width = DC_LABEL.right - DC_LABEL.left,
    height = DC_LABEL.top - DC_LABEL.bottom,
    { axis, plus, line, ring, dot, lead, minus, stroke } = POLARITY,
    stroked = `fill="none" stroke="${LABEL_INK}" stroke-width="${stroke}"`,
    half = plus.size / 2,
    opening = (ring.opening * Math.PI) / 180,
    mouthAcross = ring.middle + ring.radius * Math.cos(opening),
    mouthHalf = ring.radius * Math.sin(opening),
    ringLeft = ring.middle - ring.radius,
    words = drawFitted(DC_WORDS, { weight: 700, ink: LABEL_INK })

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" fill="${DC_LABEL_FACE.colour}"/>`,
    `<path d="M ${plus.middle - half} ${axis} H ${plus.middle + half} M ${plus.middle} ${axis - half} V ${axis + half}" ${stroked}/>`,
    `<path d="M ${line.from} ${axis} H ${ringLeft} M ${ring.middle} ${axis} H ${lead} M ${minus.from} ${axis} H ${minus.to}" ${stroked}/>`,
    `<path d="M ${mouthAcross} ${axis - mouthHalf} A ${ring.radius} ${ring.radius} 0 1 0 ${mouthAcross} ${axis + mouthHalf}" ${stroked}/>`,
    `<circle cx="${ring.middle}" cy="${axis}" r="${dot}" fill="${LABEL_INK}"/>`,
    words,
    "</svg>"
  ].join("\n")
}

function drawSchneiderPlate() {
  const {
      mark,
      name,
      division,
      lines,
      linesCapHeight,
      linesTurn,
      logotypeM,
      logotypeP2,
      logotypeStroke
    } = SCHNEIDER_PLATE,
    stacked = lines.map(function (line) {
      const fitted = { ...line, capHeight: linesCapHeight }

      return drawFitted(fitted, { ink: SCHNEIDER_INK, turn: linesTurn })
    }),
    corners = logotypeM.map(([x, y]) => `${x},${y}`).join(" "),
    drawn = [
      drawSchneiderMark(mark, SCHNEIDER_INK),
      drawFitted(name, { weight: 700, ink: SCHNEIDER_INK }),
      drawFitted(division, {
        family: HEROS_CONDENSED,
        perEm: HEROS_CONDENSED_CAP_HEIGHT,
        weight: 700,
        ink: SCHNEIDER_INK,
        lean: division.lean
      }),
      ...stacked,
      `<polygon points="${corners}" fill="none" stroke="${SCHNEIDER_INK}" stroke-width="${logotypeStroke}"/>`,
      drawFitted(logotypeP2, { weight: 700, ink: SCHNEIDER_INK, outline: logotypeStroke })
    ]

  return drawPlate(drawn)
}

export function buildMp2() {
  const labelRecess = buildLabelRecess()

  return {
    tessellation: TESSELLATION,
    parts: [
      buildShell([labelRecess]),
      buildBase(),
      buildInside(),
      buildPlate(),
      buildHousing(),
      jackMouth(),
      buildDcLabel(),
      ...buildLeads()
    ],
    prints: [
      {
        name: PLATE_FACE.name,
        language: ENGLISH,
        svg: drawAmstradPlate("MP-2"),
        pixels: PLATE_PIXELS
      },
      { name: PLATE_FACE.name, language: GERMAN, svg: drawSchneiderPlate(), pixels: PLATE_PIXELS },
      { name: DC_LABEL_FACE.name, language: ENGLISH, svg: drawDcLabel(), pixels: DC_LABEL_PIXELS }
    ]
  }
}
