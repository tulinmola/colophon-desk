import { SINCLAIR_MARK, drawSinclairMark } from "./sinclair.js"
import {
  draw,
  drawCircle,
  drawRectangle,
  drawRoundedRectangle,
  makeBox,
  makeCompound,
  makeCylinder
} from "replicad"
import { Resvg } from "@resvg/resvg-js"
import { resolve } from "node:path"

// x runs from the left end, y back from the front edge and z up from the base's lower edge, in millimetres. The feet stand below it, under a negative z.
// Depths are measured forward from the rear outline, as fromRear, and what lies on the top is laid out in its own plane, across as x and along the slope.

// "439 × 174 × 38-56 mm (feet adds 2 mm)" on a UK unit, 175 on a Spanish and 176 on a French one, by a collector's tape [D]: https://www.sinclaircollection.site/?p=435, https://www.sinclaircollection.site/?page_id=6303 and https://www.sinclaircollection.site/?page_id=5918. Amstrad's service manual gives no size [A]: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Repair/Service%20Manual%20%2B2.pdf
// A grey +2's left end photographed square-on reads 175.3 at the parting line, scaled on its partings' 19.2 [E]: https://www.oldcomputr.com/wp-content/uploads/2023/04/sinclair-zx-spectrum2-views-15251526.jpg, from https://oldcomputr.com/sinclair-zx-spectrum-2-1986. A case made to fit the black +2A, "narrower than the original due to the tape drive not being there but all other dimensions are the same", is 175.0 deep [D]: https://www.printables.com/model/60530
const WIDTH = 439,
  DEPTH = 175.3

// The section is read on that end, at 2.756 pixels to the millimetre, Z from the base's lower edge [E]. The top is one plane, 53.1 at the rear falling 0.0932 to the millimetre forward, straight within 0.17 from the first band to the front; the raised rear block is a plane parallel to it 3.4 higher, from the rear face to 41.9, where it steps down to the top at the first parting. The cases part on a plane parallel to the top, 28.0 at the rear falling 0.0942, where the photograph from behind reads 28.4 to 28.9 [E]: https://www.sinclaircollection.site/wp-content/uploads/2023/04/20230418_192846.jpg
// The top case's rear face leans forward 10° from the parting line and rounds into the block's top between 1 and 2, of which 1.5 is taken; its front face stands upright at the depth, its top edge rounding under 0.5, 0.4 taken [E]. So drawn, the block's top meets the rear face at 56.0 and the front at 36.8, against the collector's 56 and 38.
const PARTING_REAR = 28,
  PARTING_SLOPE = 0.0942,
  TOP_REAR = 53.1,
  TOP_SLOPE = 0.0932,
  BLOCK_RISE = 3.4,
  BLOCK_FRONT = 41.9,
  REAR_LEAN = 10,
  REAR_TOP_RADIUS = 1.5,
  NOSE_RADIUS = 0.4

// "Top Panel Assy. 172002" is drawn with a raised rear block and bands across the whole top [A], service manual p. 12. On the square-on end the bands part at 46.1, 65.3, 84.5, 103.7, 122.9, 142.1 and 161.3, square to the top, and on the French top their grooves run across the margins and the datacorder alike [E]: https://www.sinclaircollection.site/wp-content/uploads/2023/04/20230406_205931x.jpg
// The partings read as dark lines about half a millimetre wide; how deep they run is not read, and 0.6 is taken.
const FIRST_PARTING = 46.1,
  BAND_PITCH = 19.2,
  BANDS = 7,
  GROOVE = { width: 0.6, depth: 0.6 }

// The top case's ends are drafted about 6°, wider at the parting line, on oldcomputr's rear view; its plan's corners round about 0.5 at the rear and 1.0 at the front, ±0.5, on the French top [E]. How far its ends' top edges round is not read: 1 is taken.
const END_DRAFT = 6,
  REAR_CORNER_RADIUS = 0.5,
  FRONT_CORNER_RADIUS = 1,
  END_TOP_RADIUS = 1

// About 57 slots on a 7.55 to 7.62 pitch cut the rear top edge, about 8 down the rear face on the Spanish rear and about 4 into the plan on the French top [E]; 7.6 is taken, the comb centred on the width, and the plan's 4 are taken from where the slots end on the leaning face. Across the slots the Spanish rear reads 12 to 13 pixels dark at 7.0 to the millimetre, so 2 wide [E].
// Behind them the top case is hollow; its walls and the hollow's reach are not measured: walls of 2.5, 6 at the drafted ends, and a hollow reaching 14 in from the rear face, from 15 up it, are taken.
const COMB = { count: 57, pitch: 7.6, width: 2, intoPlan: 4, downFace: 8 },
  COMB_ROOM = { wall: 2.5, endWall: 6, reach: 14, from: 15 }

// The base's rear face stands upright 3.1 in from the top case's, on the square-on end; at the front it bevels back from the parting line to 168.5 at 2 up [E]. The French underside reads the base reaching the rear outline but behind the grille, and the disagreement stands.
// Its ends stand 9.6 in at its top and lean in about 3 more toward its foot, on the rear view, and the Spanish end's highlights read its corners rounded about 5 in plan [E]: https://www.sinclaircollection.site/wp-content/uploads/2023/04/20230418_192906.jpg
const BASE_REAR = 3.1,
  BEVEL_FOOT = { fromRear: 168.5, height: 2 },
  BASE_END = { setIn: 9.6, more: 3 },
  BASE_RADIUS = 5

// "Rubber Feet 172026" [A], service manual p. 12; four round ones about 12.8 across, each with a hole in its middle, on the French unit's underside [E], https://www.sinclaircollection.site/wp-content/uploads/2023/04/20230406_205759-scaled.jpg; and "feet adds 2 mm" [D], where the square-on end sees the base's lower edge 0.8 above the floor, and the disagreement stands. The holes' size and depth are not read: 4 across and 1 deep are taken.
const FOOT = { diameter: 12.8, height: 2, hole: 4, holeDepth: 1 },
  FEET = [
    { middle: 40.1, fromRear: 17.2 },
    { middle: 397.1, fromRear: 17.2 },
    { middle: 45.7, fromRear: 146 },
    { middle: 394.8, fromRear: 146 }
  ]

// Along the base's front edge 53 slots on a 7.65 pitch from 21.1 to 419.1 open into the front and the underside, reaching 11 in, on the same photograph, about 2.3 wide [E], and seen from in front on a Spanish unit: https://commons.wikimedia.org/wiki/File:Sinclair_ZX_Spectrum_%2B2_(RetroMadrid_2018).jpg. How far up the front they reach is not read: 7 is taken, and the room behind them, which shows dark, is a guess.
const FRONT_VENTS = { first: 21.1, pitch: 7.65, count: 53, width: 2.3, reach: 11, top: 7 },
  FRONT_ROOM = { left: 17, right: 422, fromRear: 160, toRear: 166.5, floor: 1.6, top: 9.5 }

// "RS232/MIDI", "KEYPAD" and "EXPANSION I/O" stand "at the rear of the +2", and SOUND is "a 3.5mm mono jack socket" [A], user manual ch. 10: https://archive.org/download/sinclair-zx-spectrum-plus-2-manual/Sinclair-ZX-Spectrum-Plus-2-Manual.pdf; "BT 6 Way Sockets Key Pad/RS232 172022", "8 Pin DIN Socket (RGB) 172021", "Pal I Modulator 172020" and "Sound Out Socket 3.5mm 170022" [A], service manual p. 12.
// The openings are notches in the base's rear wall, on the Spanish rear at 7.0 pixels to the millimetre, scaled on the edge connector's 2.54 pitch [E], https://www.sinclaircollection.site/wp-content/uploads/2023/04/20230418_192846.jpg: SOUND and TV round-bottomed, RGB round-bottomed and open to the parting line, the BT sockets' and 9V DC's square-cornered; a tongue of the top case closes the others' tops from the parting line down, its foot read here. Each socket's mouth, ring and bore are read on the same photograph, the TV ring's middle 17.0 up and the DIN's face's 18.8, where a second reading of it gives about 17.6 and 19.9 [E]; the disagreements stand.
// How far the tongues, the sockets' faces and the rings stand behind the base's face is not read: the tongues 1, the bodies 1, the BT sockets' cavities 8 deep, the DIN's face 2.5, the TV ring's face 2 and its root 6, and the jack's face 2, are taken, and the BT cavity's 10 by 6.6.
const OPENINGS = {
    sound: { left: 22.9, right: 33.1, bottom: 7.7, tongue: 19.5, round: true },
    tv: { left: 40.1, right: 52.1, bottom: 10, tongue: 24.6, round: true },
    rgb: { left: 85.7, right: 103.3, bottom: 8.1, round: true },
    keypad: { left: 111.1, right: 128.7, bottom: 12.6, tongue: 24.5 },
    rs232Midi: { left: 137.3, right: 155.4, bottom: 12.6, tongue: 24.5 },
    dcInput: { left: 250.4, right: 262.1, bottom: 6.4, tongue: 19.5 }
  },
  OPENING_CORNER = 1,
  TONGUE_SET_BACK = 1,
  JACK = { middle: 28.1, height: 13.4, ring: 5.7, bore: 3.5, face: 2 },
  TV_SOCKET = { middle: 46, height: 17, ring: 7.8, bore: 3, face: 2, root: 6 },
  DIN_SOCKET = { middle: 94.3, height: 18.8, setBack: 2.5 },
  BT_SOCKET = { setBack: 1, cavity: [10, 6.6], depth: 8 }

// The "DC Input Socket 170024" [A], service manual p. 12, is the CPCs' "Jack DC HEC0470-01-630 170024" [A], CPC6128 Service Manual: https://archive.org/details/Amstrad_CPC6128_Service_Manual_1985_Amstrad_Consumer_Electronics_a. Hosiden's jack is 9 wide, 11 tall and 14.5 deep, its mouth 6.5 across about a pin 2 across, its axis 6.5 above its foot, and its plug goes 9.5 into it [A], Hosiden DC Power Jacks p. 11: https://d19unimvpl935s.cloudfront.net/47813_1495187353.pdf
// On the Spanish rear its body stands about a middle at 256.3, its bore's middle 13.6 up [E], so its foot stands at 7.1. How far its face stands behind the base's face and its pin's tip inside its mouth are not read: 1 and 1.5 are taken.
const POWER_SOCKET = {
  middle: 256.3,
  foot: 7.1,
  width: 9,
  height: 11,
  depth: 14.5,
  axis: 6.5,
  mouth: 6.5,
  pin: 2,
  mating: 9.5,
  setBack: 1,
  pinInside: 1.5
}

// The adaptor's DC plug's nickel barrel reads about 3 times its 5.5 across, so 16.5 long, out of its grey body's face [E]: https://i0.wp.com/popeymongames.co.uk/wp-content/uploads/2021/02/img_8614.jpg?ssl=1
const DC_PLUG_BARREL = 16.5

// The expansion slot opens from 2.3 to 11.9 between 159.7 and 239.7, and through it the board's edge stands from 6.6 to 7.9, its key gap at 172.9 [E], on the Spanish rear, https://www.sinclaircollection.site/wp-content/uploads/2023/04/20230418_192846.jpg, where a second reading of it gives the slot 3.0 to 12.6 [E], and the disagreement stands; "The standard Spectrum edge connector I/0 port is placed centrally" [B], Sinclair User, October 1986: https://oldwww.nvg.ntnu.no/sinclair/computers/zxspectrum/spec_su1086.htm
// The board's fingers stand at the 48K's pitch, 2.54, four, the key gap, then 23 [D], as tools/models/spectrum48.js reads them on an Issue 3B board. How far the board's edge stands behind the base's face is not read, and 4 is taken; the fingers' width and length and the gap's, as the 48K's.
const SLOT = { left: 159.7, right: 239.7, bottom: 2.3, top: 11.9 },
  BOARD = { bottom: 6.6, top: 7.9, setBack: 4, keyGap: 172.9 },
  FINGERS = { pitch: 2.54, count: 28, polarising: 4, width: 1.8, length: 8 },
  POLARISING_SLOT = { width: 2, depth: 8.5 }

// Behind the rear's openings, a room inside the base: its walls and reach are not measured; a wall of 2 and a room reaching 22 in from the base's face, from a floor at the slot's sill to 25, are taken. It is lined dark, as the slot shows it.
const REAR_WALL = 2,
  REAR_ROOM = { left: 18, right: 266, reach: 22, floor: SLOT.bottom, top: 25 },
  LINING = 0.5

// "Heat Sink For Regulator 172024" [A], service manual p. 12, behind a grille of upright slots in the base at the rear's right, cut back about 3 from 270.4 to 363.5 on the French underside, k1's photograph from behind reading it from 277.7 to 364.3, ±4, its slots thirteen and about two-fifths of their pitch [E]: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Images/ZXSP%2B2%20rear.jpg. How far up the slots run is not read: 3 to 24 are taken, and the room behind them.
const GRILLE = {
    left: 270.4,
    right: 363.5,
    cutBack: 3,
    slots: 13,
    share: 0.42,
    bottom: 3,
    top: 24
  },
  GRILLE_ROOM = { left: 272.5, right: 361.5, reach: 20, floor: 2, top: 24.5 }

// "There are two joystick sockets at the left hand side of the +2" [A], user manual ch. 10, in the base's end set in under the top case, with "a proper reset switch" [B], Sinclair User, October 1986; "Joystick Port 170023", "Knob Switch Reset 172016" [A], service manual p. 12.
// On the French end through a fit of its panels' perspective, JOYSTICK 2's opening stands from 30.7 to 50.7 from the rear and up from 7.5, its pins' middle at 40.5 and 13.3, JOYSTICK 1's from 61.7 to 81.4 and 7.8, its pins at 70.6 and 14.3, and RESET's square from 93.9 to 101.6 and 7.5 to 14.6 [E]: https://www.sinclaircollection.site/wp-content/uploads/2023/04/20230406_210028.jpg. Each male socket's wide row stands uppermost, and its D-shaped shell reads 18.2 across the top, 14.8 across the foot and 9.8 tall on the Spanish end, at its pins' own scale [E].
// The Spanish end reads the shells near black, where k1's end shows them bright metal, and the disagreement stands; they are drawn dark.
// The pins stand 326/3000 of an inch apart along a row, about 2.76, and the rows 2.84 [C]: https://en.wikipedia.org/wiki/D-subminiature. Each shell stands out of its socket's body as far as a female D reaches into it, 6.94 ahead of its flange's face on ITT Cannon's drawing of the DE shell [A], as tools/models/sjs1.js reads it: https://www.uscomponent.com/datasheet/DD50S-1A7N-A191-A197.pdf
// Where the shells' fronts stand, their wall and the pins' size are not read: fronts flush with the base's end, a wall of 0.6 and pins 1 across standing 5 are guesses; the openings run up to just under the parting line.
const JOYSTICKS = {
    joystick2: { rear: 30.7, front: 50.7, bottom: 7.5, middle: 40.5, pins: 13.3 },
    joystick1: { rear: 61.7, front: 81.4, bottom: 7.8, middle: 70.6, pins: 14.3 }
  },
  D_SHELL = { top: 18.2, foot: 14.8, height: 9.8, corner: 1.5, wall: 0.6, standing: 6.94 },
  D_PINS = { pitch: 2.76, rows: 2.84, diameter: 1, standing: 5 },
  RESET = { rear: 93.9, front: 101.6, bottom: 7.5, top: 14.6 }

// The reset knob's size and how far it stands in its recess are not read: 5.6 square, 1 behind the base's end, a guess; and the room behind the end's openings, a guess.
const RESET_KNOB = { side: 5.6, setBack: 1 },
  END_ROOM = { wall: 2, reach: 36, fromRear: 26, toRear: 106, floor: 2, top: 16.5 }

// The left end's words, white capitals on the top case's end running with its lower edge, each word's ink starting where given and standing on its baseline so far above that edge, 2.45 tall: the Spanish on the Spanish end, the UK's on oldcomputr's, the French on the French end through its panels' fit [E]. The three are laid out apart, the Spanish words standing highest.
// The UK's JOYSTICKS runs to the parting before it, and is squeezed to 17.1 to stand within its panel.
const END_WORDS = {
    en: [
      { word: "USE ONLY SINCLAIR", rear: 5.6, above: 11.1 },
      { word: "SJS1 JOYSTICKS", rear: 5.2, above: 8 },
      { word: "2", rear: 36.5, above: 1.5 },
      { word: "JOYSTICKS", rear: 45.5, above: 3, width: 17.1 },
      { word: "1", rear: 66.9, above: 1.5 },
      { word: "RESET", rear: 88.6, above: 1.3 }
    ],
    es: [
      { word: "UTILICE SOLO", rear: 7.6, above: 15.8 },
      { word: "JOYSTICKS", rear: 7.4, above: 12.3 },
      { word: "SINCLAIR SJS1", rear: 6.3, above: 8.4 },
      { word: "2", rear: 36.3, above: 2.8 },
      { word: "JOYSTICK", rear: 45.7, above: 4.6 },
      { word: "1", rear: 67.1, above: 2.85 },
      { word: "REINIC", rear: 88.9, above: 4.6 }
    ],
    fr: [
      { word: "UNIQUEMENT AVEC", rear: 7, above: 11.5 },
      { word: "DES JOYSTICKS", rear: 6.3, above: 7.5 },
      { word: "SINCLAIR SJS1", rear: 5.9, above: 3.8 },
      { word: "2", rear: 36.5, above: 1.2 },
      { word: "JOYSTICK", rear: 46.2, above: 3.2 },
      { word: "1", rear: 67.9, above: 1.1 },
      { word: "RESET", rear: 89.8, above: 2.8 }
    ]
  },
  END_CAP_HEIGHT = 2.45

// The plates the end's words are printed on fill their panels, from the rear face or a parting to the next parting, so far above the parting line and so tall, clear of the partings, the parting line and the top's round, so that their edges fall where the end's own do.
const END_PLATES = [
    { rear: null, front: 0, above: 0.6, height: 22.8 },
    { rear: 0, front: 1, above: 0.6, height: 22.8 },
    { rear: 1, front: 2, above: 0.6, height: 22.8 },
    { rear: 2, front: 3, above: 0.6, height: 22.8 }
  ],
  END_PLATE_CLEARANCE = 0.5

// The rear's labels, white capitals on the top case's rear face over each opening, 3.2 tall, on a baseline 12.7 above the parting line and the second line's 8.5, about each word's middle, on the Spanish rear, on oldcomputr's UK rear at 2.70 pixels to the millimetre and on the French rear, scaled on its openings at 6.56, where the baselines read 13.3 and 9.2 and the disagreement stands [E]: https://www.sinclaircollection.site/wp-content/uploads/2023/04/20230406_210054.jpg. The French unit has no modulator, and no word stands over its open TV hole. Their plate fills the rear face between its drafted ends, from the parting line to the comb.
const REAR_WORDS = {
    en: [
      { word: "9V DC", middle: 252.4 },
      { word: "EXPANSION I/O", middle: 197.8 },
      { word: "RS232/", middle: 145.7 },
      { word: "MIDI", middle: 147.1, line: 1 },
      { word: "KEYPAD", middle: 121.1 },
      { word: "RGB", middle: 95.6 },
      { word: "TV", middle: 47.4 },
      { word: "SOUND", middle: 28.1 }
    ],
    es: [
      { word: "9V C.C.", middle: 256.2 },
      { word: "E/S EXPANSION", middle: 200.5 },
      { word: "RS232/", middle: 146.6 },
      { word: "MIDI", middle: 148, line: 1 },
      { word: "SUBTECLADO", middle: 121.3 },
      { word: "RGB", middle: 96.5 },
      { word: "TV", middle: 48.7 },
      { word: "SONIDO", middle: 30.6 }
    ],
    fr: [
      { word: "9V DC", middle: 256.2 },
      { word: "EXPANSION I/O", middle: 201.3 },
      { word: "RS232/", middle: 148.3 },
      { word: "MIDI", middle: 149.4, line: 1 },
      { word: "CLAVIER", middle: 121.6 },
      { word: "NUMERIQUE", middle: 121.7, line: 1 },
      { word: "PERITEL", middle: 97.4 },
      { word: "SON", middle: 29.6 }
    ]
  },
  REAR_LETTERING = { capHeight: 3.2, above: [12.7, 8.5], left: 4, right: 435, bottom: 0.6, top: 19 }

// On the French top, at 4.087 pixels to the millimetre, the rear block's marks [E]: the "sinclair" logotype in red from 16.4 to 86.6, its blocks' foot 25.8 from the rear, drawn as sinclair.js measures it and scaled to that width, where it reads 9.8 tall against the 9.2 its proportions give; "128K" in red within 254.0 to 276.0 and 18.0 to 25.8; "ZX Spectrum" within 299.7 to 369.5 and 17.5 to 26.5, its "+" within 372.4 to 378.5 and 19.4 to 24.6, and its taller "2" within 380.0 to 388.5 and 14.6 to 24.6.
// Close, "sinclair" and "128K" are raised letters with red faces and light edges, and "ZX Spectrum +2" bright metal [E], k1's left end and the French top: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Images/IMGP6734.jpg. Each is set in TeX Gyre Heros Bold Italic fitted to its ink, a bold oblique no source names: https://www.gust.org.pl/projects/e-foundry/tex-gyre/heros
const SINCLAIR = { left: 16.4, width: 70.2, foot: 25.8 },
  BADGE_WORDS = {
    capacity: { text: "128K", left: 254, right: 276, fromRear: 18, toRear: 25.8 },
    name: { text: "ZX Spectrum", left: 299.7, right: 369.5, fromRear: 17.5, toRear: 26.5 },
    plus: { text: "+", left: 372.4, right: 378.5, fromRear: 19.4, toRear: 24.6 },
    two: { text: "2", left: 380, right: 388.5, fromRear: 14.6, toRear: 24.6 }
  },
  LETTER_EDGE = 0.3

// "The ON indicator lamp (on the top panel of the +2)" [A], user manual ch. 2, "Red LED 172004" [A], service manual p. 12: a red oblong lens from 285.8 to 290.9 and 28.9 to 31.1 [E]. Two grooves run under the words at 29.5, from 16.4 to 276.7 and from 299.2 to 421.1, about 1 wide [E]. How far the lens stands proud, how deep it sinks and how deep the grooves run are not read: 0.5, 2 and 0.6 are taken.
const LAMP = { left: 285.8, right: 290.9, fromRear: 28.9, toRear: 31.1, standing: 0.5, depth: 2 },
  BADGE_GROOVES = [
    { left: 16.4, right: 276.7 },
    { left: 299.2, right: 421.1 }
  ],
  BADGE_GROOVE = { middle: 29.5, width: 1, depth: 0.6 }

// "58 keys full travel 'Qwerty' keyboard" [A], service manual p. 2. On the French top every row closes at 13.5 keys from one left edge to one right edge, on a column pitch of 19.03 to 19.13, the 0.75 inch of a typewriter's, from 17.9 across, ±1.5 [E]; the rows lie 19.19 apart on the keyboard's own plane, parallel to the top, on the keyboard lifted out and photographed from above [E]: https://www.oldcomputr.com/wp-content/uploads/2023/04/sinclair-zx-spectrum2-keyboard-1515.jpg. The rows are drawn centred in the opening, which spans the second to the seventh parting.
// The opening fits the keys within a millimetre, 18.4 to 275.2 across [E], and a top made to fit the black +2A opens 256.3 by 95.0 [D]: https://www.printables.com/model/1308198. It is drawn 0.5 clear of the block; how deep it runs is not read, and 4 is taken, past the travel the page gives a key.
const KEY_PITCH = 19.05,
  ROW_PITCH = 19.19,
  KEY_BLOCK_LEFT = 17.9,
  KEY_ROWS = 5,
  KEY_UNITS = 13.5,
  WELL_CLEARANCE = 0.5,
  WELL_DEPTH = 4

// The keys, by their number in the emulator's key matrix. The forty the 48K also has carry the 48K's, as tools/models/spectrum48.js numbers them; the second CAPS SHIFT and SYMB SHIFT carry the first's.
// The other sixteen each close two places of the matrix at once, through the 128's two membranes: their own contact on the lower, whose place is their number, and CAPS SHIFT's or SYMBOL SHIFT's on the upper, their shift [A], ZX Spectrum 128 service manual §5.4, https://archive.org/download/zx-spectrum-128-service-manual/EN%20-%20ZX%20Spectrum%20128%20Service%20Manual.pdf; the +2's board reads only the forty's 5 and 8 lines [A], service manual pp. 6 and 7.
// Each key's cell from the block's left edge and its width, in keys, as the French top closes the rows [E]; its legends as the French and Commons UK tops and the Spanish top read them: https://commons.wikimedia.org/wiki/File:SPECTRUM_zx2.jpg and https://www.sinclaircollection.site/wp-content/uploads/2023/04/20230418_192640.jpg
const KEYS = [
  {
    number: 26,
    shift: 0,
    left: 0,
    row: 0,
    en: { lines: ["TRUE", "VIDEO"] },
    es: { lines: ["VIDEO", "NORM"] }
  },
  {
    number: 27,
    shift: 0,
    left: 1,
    row: 0,
    en: { lines: ["INV", "VIDEO"] },
    es: { lines: ["VIDEO", "INV"] }
  },
  { number: 24, left: 2, row: 0, en: { digit: "1", symbol: "!" } },
  { number: 25, left: 3, row: 0, en: { digit: "2", symbol: "@" } },
  { number: 26, left: 4, row: 0, en: { digit: "3", symbol: "#" } },
  { number: 27, left: 5, row: 0, en: { digit: "4", symbol: "$" } },
  { number: 28, left: 6, row: 0, en: { digit: "5", symbol: "%" } },
  { number: 36, left: 7, row: 0, en: { digit: "6", symbol: "&" } },
  { number: 35, left: 8, row: 0, en: { digit: "7", symbol: "'" } },
  { number: 34, left: 9, row: 0, en: { digit: "8", symbol: "(" } },
  { number: 33, left: 10, row: 0, en: { digit: "9", symbol: ")" } },
  { number: 32, left: 11, row: 0, en: { digit: "0", underscore: true } },
  { number: 56, shift: 0, left: 12, row: 0, width: 1.5, en: { word: "BREAK" } },
  {
    number: 32,
    shift: 0,
    left: 0,
    row: 1,
    width: 1.5,
    en: { word: "DELETE" },
    es: { word: "BORRAR" }
  },
  { number: 33, shift: 0, left: 1.5, row: 1, en: { word: "GRAPH" }, es: { word: "GRAF" } },
  { number: 16, left: 2.5, row: 1, en: { character: "Q" } },
  { number: 17, left: 3.5, row: 1, en: { character: "W" } },
  { number: 18, left: 4.5, row: 1, en: { character: "E" } },
  { number: 19, left: 5.5, row: 1, en: { character: "R", shifted: "< RUN" } },
  { number: 20, left: 6.5, row: 1, en: { character: "T", shifted: ">" } },
  { number: 44, left: 7.5, row: 1, en: { character: "Y" }, es: { character: "Y", shifted: "¡" } },
  { number: 43, left: 8.5, row: 1, en: { character: "U" }, es: { character: "U", shifted: "¿" } },
  { number: 42, left: 9.5, row: 1, en: { character: "I", shifted: "CODE" } },
  { number: 41, left: 10.5, row: 1, en: { character: "O" } },
  { number: 40, left: 11.5, row: 1, en: { character: "P" } },
  {
    number: 57,
    shift: 0,
    left: 0,
    row: 2,
    width: 1.75,
    en: { word: "EXTEND MODE" },
    es: { word: "EXTRA" }
  },
  { number: 24, shift: 0, left: 1.75, row: 2, en: { word: "EDIT" } },
  { number: 8, left: 2.75, row: 2, en: { character: "A" } },
  { number: 9, left: 3.75, row: 2, en: { character: "S" }, es: { character: "S", shifted: "ñ" } },
  { number: 10, left: 4.75, row: 2, en: { character: "D" }, es: { character: "D", shifted: "Ñ" } },
  { number: 11, left: 5.75, row: 2, en: { character: "F" } },
  { number: 12, left: 6.75, row: 2, en: { character: "G" } },
  { number: 52, left: 7.75, row: 2, en: { character: "H", shifted: "↑" } },
  { number: 51, left: 8.75, row: 2, en: { character: "J", shifted: "– LOAD" } },
  { number: 50, left: 9.75, row: 2, en: { character: "K", shifted: "+" } },
  { number: 49, left: 10.75, row: 2, en: { character: "L", shifted: "=" } },
  {
    number: 0,
    left: 0,
    row: 3,
    width: 2.25,
    en: { large: "CAPS SHIFT" },
    es: { large: "MAYUSCULAS" }
  },
  {
    number: 25,
    shift: 0,
    left: 2.25,
    row: 3,
    en: { lines: ["CAPS", "LOCK"] },
    es: { lines: ["BLOQ", "MAYS"] }
  },
  { number: 1, left: 3.25, row: 3, en: { character: "Z", shifted: ":" } },
  {
    number: 2,
    left: 4.25,
    row: 3,
    en: { character: "X", shifted: "£" },
    es: { character: "X", shifted: "Pt" }
  },
  { number: 3, left: 5.25, row: 3, en: { character: "C", shifted: "?" } },
  { number: 4, left: 6.25, row: 3, en: { character: "V", shifted: "/" } },
  { number: 60, left: 7.25, row: 3, en: { character: "B", shifted: "*" } },
  { number: 59, left: 8.25, row: 3, en: { character: "N" } },
  { number: 58, left: 9.25, row: 3, en: { character: "M" } },
  { number: 58, shift: 57, left: 10.25, row: 3, en: { mark: "." } },
  {
    number: 0,
    left: 11.25,
    row: 3,
    width: 2.25,
    en: { large: "CAPS SHIFT" },
    es: { large: "MAYUSCULAS" }
  },
  { number: 57, left: 0, row: 4, en: { lines: ["SYMB", "SHIFT"] }, es: { word: "SIMB" } },
  { number: 41, shift: 57, left: 1, row: 4, en: { word: ";" } },
  { number: 40, shift: 57, left: 2, row: 4, en: { word: '"' } },
  { number: 28, shift: 0, left: 3, row: 4, en: { chevron: "left" } },
  { number: 34, shift: 0, left: 4, row: 4, en: { chevron: "right" } },
  { number: 56, left: 5, row: 4, width: 4.5, en: {} },
  { number: 35, shift: 0, left: 9.5, row: 4, en: { chevron: "up" } },
  { number: 36, shift: 0, left: 10.5, row: 4, en: { chevron: "down" } },
  { number: 59, shift: 57, left: 11.5, row: 4, en: { comma: "," } },
  { number: 57, left: 12.5, row: 4, en: { lines: ["SYMB", "SHIFT"] }, es: { word: "SIMB" } }
]

// ENTER, the 48K's key 48, is one L-shaped key: an arm a key wide over the Q row's right end, and 1.75 keys over the A row's, sharing its right edge [E].
const ENTER_KEY = {
  number: 48,
  row: 2,
  arm: { left: 12.5, width: 1 },
  leg: { left: 11.75, width: 1.75 },
  en: { enter: "ENTER" },
  es: { enter: "INTRO" }
}

// "Full-travel keys that click" [B], Sinclair User, October 1986. No cap made to fit the grey +2 is found; on oldcomputr's keyboard from above and its square-on end, and on a restorer's photographs, every row's cap is one profile [E], https://retrorepairsandrefurbs.com/2021/07/07/sinclair-zx-spectrum-128k2-grey-restoration/: its foot n keys less 1.1 across and 17.8 deep, level with the top; its top 2.5 in from its foot at each side, 0.45 at the rear and 4.1 at the front, standing 7.0 above it, where two routes read 6.4 and 7.1 and the end 7.0 to 7.5; a cylindrical dish 0.9 deep across a key's width, ±0.4, none front to back.
// The space bar's top stands 1.9 to 2.1 in at its ends, 4.2 at the front and 0.7 at the rear, and ENTER's 2.3 at its sides, its arms 13.3 and 27.7 wide [E]. The wider caps' dishes are not read and are drawn flat; the top's corners in plan, 1, and the foot's, 0.5, are guesses.
const KEYCAP = {
    gap: 1.1,
    foot: 17.8,
    height: 7,
    top: { side: 2.5, rear: 0.45, front: 4.1 },
    dish: 0.9,
    topCorner: 1,
    footCorner: 0.5
  },
  SPACE_TOP = { side: 2, rear: 0.7, front: 4.2 },
  ENTER_TOP = { side: 2.3, rear: 0.45, front: 4.1 }

// The keys' legends, white, in a bold oblique grotesque close to Helvetica Bold Oblique which no source names [E]; TeX Gyre Heros Bold Italic, an oblique too, stands in for it: https://www.gust.org.pl/projects/e-foundry/tex-gyre/heros. Read about each top's rear left corner on the Spanish top's close view at about 6.9 pixels to the millimetre [E], ±0.4: a character 5.0 tall from 2.8 in, on a baseline 12.0 down; a letter's second legend 2.3 tall over it, on a baseline at 5.0; a digit's symbol 3.3 tall on a baseline at 6.1; words 2.3 tall from 1.9 in, two lines on baselines at 8.0 and 12.0, CAPS SHIFT's and ENTER's 3.4 tall.
// The keys' words read 0.77 to 0.85 of Heros Bold Italic's width at their capitals' height: they are set tracked −0.14 of their size. 0's bar stands 2.9 wide and 0.6 thick, 1.7 over the symbols' baseline; its slash runs past its ink, about 0.3 below and 0.7 above, 0.6 thick. The cursor keys' chevrons stand 6.4 by 3.3 about the top's middle, their strokes about 1.0; "." stands 3.8 in and "," 5.5 in, at the character's height. ENTER's hook runs 6.3 from 1.3 past its word at the word's mid-height and rises 9, its stroke 0.45.
const LEGEND = {
    character: { left: 2.8, baseline: 12, capHeight: 5 },
    shifted: { left: 2.8, baseline: 5, capHeight: 2.3 },
    symbol: { left: 2.8, baseline: 6.1, capHeight: 3.3 },
    word: { left: 1.9, baseline: 12, capHeight: 2.3 },
    upperLine: { left: 1.9, baseline: 8, capHeight: 2.3 },
    large: { left: 1.9, baseline: 12, capHeight: 3.4 },
    enter: { left: 2.3, baseline: 12, capHeight: 3.4 },
    mark: { left: 3.8, baseline: 12, capHeight: 5 },
    comma: { left: 5.5, baseline: 12, capHeight: 5 }
  },
  WORD_TRACKING = -0.14,
  UNDERSCORE = { width: 2.9, thickness: 0.6, rise: 1.7 },
  SLASH = { below: 0.3, above: 0.7, stroke: 0.6 },
  CHEVRON = { length: 6.4, span: 3.3, stroke: 1 },
  HOOK = { gap: 1.3, run: 6.3, rise: 9, stroke: 0.45 }

// "Cassette Door with Inlay 172001", "Spring Cassette Door 172003", the mechanism's "Rec/Play Head 170201" and "Erase Head 170202", the CPC 464's own, and six keys on "Rod Cassette Key 172007" [A], service manual pp. 12 and 13; "Sadly, there's no tape counter" [B], CRASH 33: https://www.crashonline.org.uk/33/news.htm
// On the French top [E]: the door's recess from 298.8 to 421.1 across and 42.1 to 113.3 from the rear; its clear window to 84.8; its inlay, dark grey, from 301.9 to 418.3 and 86.5 to 108.9, carrying the rainbow from 304.1 to 416.5 and 95.9 to 108.4. The door is drawn flush with the bands' top, as every photograph shows it.
// The window's thickness is a window made to fit the 464's lid, 2.0 [D], and the door's frame the 464's lid, 1.5, as tools/models/cpc464.js draws them; the door's frame is drawn over the strip behind the window.
const DOOR = { left: 298.8, right: 421.1, fromRear: 42.1, toRear: 113.3 },
  DOOR_WINDOW = { fromRear: 44.9, toRear: 84.8 },
  INLAY = { left: 301.9, right: 418.3, fromRear: 86.5, toRear: 108.9 },
  RAINBOW = { left: 304.1, right: 416.5, fromRear: 95.9, toRear: 108.4 },
  WINDOW_THICKNESS = 2,
  DOOR_THICKNESS = 1.5

// How the door opens is seen on no +2. The 464's lid, of the same family, turns about a hinge 8.7 behind its recess's rear edge and 12 below its top, as tools/models/cpc464.js fits it to the museum's photographs, which is taken here, a guess.
const DOOR_HINGE = { behind: 8.7, below: 12 }

// A seated cassette stands about the spindles, label up and its tape's edge toward the keys, as in the 464, its hubs' line 34.8 behind that edge and its body 63.8 deep and 8.7 thick, as tools/models/compact_cassette.js gives them from ECMA-34 and IEC 94-7. How deep under the top it sits is seen on no +2: the 464's upper face, 7.5 under its top, tools/models/cpc464.js, is taken, a guess.
const SEATED = { hubsBehindEdge: 34.8, depth: 63.8, upperFace: 7.5, thickness: 8.7 }

// The rainbow's stripes, red, yellow, green and blue, part at a quarter, 0.47 and 0.655 of its depth on the French top and the Commons UK top alike, with an edge of orange between the red and the yellow too narrow to draw [E]. "DATACORDER" fills the rainbow in a wide bold oblique, on the French top and the Spanish one, its letters the stripes darkened about 0.7 of the way to black, read by eye; Heros Bold Italic is fitted to it.
const RAINBOW_PARTS = [0.25, 0.47, 0.655],
  RAINBOW_LETTERS = { word: "DATACORDER", darkening: 0.7 }

// Through the window the holder's opening reads from 314.1 to 405.7 and from 51.0, open toward the front; the spindles' tips stand 75.6 from the rear about 357.6, 42.8 apart, where ECMA-34 sets the hubs 42.5 apart [A], https://ecma-international.org/wp-content/uploads/ECMA-34_3rd_edition_september_1976.pdf, which is taken; and a light pad lies between them from 344.3 to 365.7 and 70.2 to 81.8 [E].
// The deck is the 464's family by its heads: its compartment's depth, 20, the holder's thickness, 1.5, and the spindles' cones, shafts and tips are borrowed from tools/models/cpc464.js, where none of them is measured, and are guesses here as there. The compartment reaching under the inlay to 111, past the 110 a loaded cassette's front reaches [E], and the pad's thickness, are guesses.
const COMPARTMENT = { left: 299.9, right: 420.9, fromRear: 44.9, toRear: 111, depth: 20 },
  HOLDER = { left: 314.1, right: 405.7, fromRear: 51, thickness: 1.5 },
  SPINDLES = { middle: 357.6, pitch: 42.5, fromRear: 75.6 },
  SPINDLE = {
    base: 13,
    shoulder: 11,
    shoulderHeight: 2.5,
    shaft: 7.5,
    height: 9.5,
    tip: 2.5,
    tipHeight: 1.5
  },
  PAD = { left: 344.3, right: 365.7, fromRear: 70.2, toRear: 81.8, thickness: 0.3 }

// "A small hole allows access to the Azimuth alignment screw" [B], CRASH 33: about 4 across at 350.5 and 118.9 [E]. How deep it shows is not read: 4 is taken.
const AZIMUTH = { middle: 350.5, fromRear: 118.9, diameter: 4, depth: 4 }

// The datacorder's keys, "Record", "Play", "Rewind", "FF", "Stop Eject" and "Pause" [A], user manual Part 20, "Record Key 172008" to "Pause Key 172013" [A], service manual p. 12, stand in a well from 307.4 to 412.2 and 141.4 to 161.7, their middles 17.5 apart from 317.6, their tops from 144 to 156, on the French top [E].
// Their feet are 16.3 to 16.6 wide and their tops about 13, standing as high as the bottom row's, on a restorer's photograph from in front; each is a box cap whose front is a sloped face over an upright lip about 4.7 tall, on oldcomputr's exploded view [E]: https://www.oldcomputr.com/wp-content/uploads/2023/04/sinclair-zx-spectrum2-exploded-view-1.jpg. Each is drawn with its rear upright under its top's rear and its lip 0.4 short of its well's front, which no photograph reads.
// Each stands on a lever turning on the rod; the 464's rod, 13.7 behind its key's top's middle and 14.7 below, made to fit [D], is borrowed from tools/models/cpc464.js. How deep the well runs is not read: 5 is taken.
const DECK_KEYS = [
    { name: "record-key", symbol: "record" },
    { name: "play-key", symbol: "play" },
    { name: "rewind-key", symbol: "rewind" },
    { name: "fast-forward-key", symbol: "fast-forward" },
    { name: "stop-eject-key", symbol: "eject" },
    { name: "pause-key", symbol: "pause" }
  ],
  DECK_KEY_WELL = { left: 307.4, right: 412.2, fromRear: 141.4, toRear: 161.7, depth: 5 },
  DECK_KEY = {
    first: 317.6,
    pitch: 17.5,
    foot: 16.45,
    top: [13, 12],
    topRear: 144,
    lip: 4.7,
    clearance: 0.4,
    rod: { behind: 13.7, below: 14.7 }
  }

// The symbols on the keys' tops, about their middles on the French top [E]: a red dot 3.2 across; ">" a chevron 3.7 wide and 6.8 tall, its stroke about 0.85; « and » two such, 2.2 apart; ⏏ a chevron 7.4 wide and 3.5 tall over a bar 4.7 by 1.0, 1.2 below it; ‖ two bars 1.0 by 4.7, 2.2 apart.
const DECK_SYMBOL = {
  dot: 3.2,
  chevron: { span: 3.7, length: 6.8, stroke: 0.85, apart: 2.2 },
  eject: { span: 7.4, rise: 3.5, bar: [4.7, 1], gap: 1.2 },
  pause: { width: 1, height: 4.7, apart: 2.2 }
}

// "A-L Aerial Lead 172065" [A], service manual p. 5, a part of Amstrad's own that the +2A and +3 carry too [A]: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B3/Repair/Service%20Manuals/Service%20Manual%20%2B2A%2C%20%2B3A/. "Using the aerial lead provided with your +2, insert the larger plug into the TV's aerial socket, and insert the smaller plug into the socket marked TV at the back of the +2" [A], user manual ch. 1, whose drawing makes the phono plug's body 1.21 times its shell across and the coaxial plug's 1.33 times its mouth [E], where the 48K's lead, as tools/models/spectrum48.js draws it, stands at 1.18 and 1.36: the 48K's figures are borrowed, and with them its length, which no source gives for the +2's.
// Its cable reads about 3 to 4 across, about as thick as the supply's DC lead, on a Spanish +2's at 2.25 pixels to the millimetre [E], weak: https://es.wallapop.com/item/sinclair-zx-spectrum--2-gris-1292633959. The 48K's 5 is a guess, so this reading of the +2's own lead stands, and 3.5 is taken.
// On two grey +2s the cable and the plugs read grey, as grey as the power supply's leads [E], weak, on small photographs: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Images/ZX%20Spectrum%20%2B2%20grau.jpg and the Spanish +2's above. A black +2A's, under the same part, reads black [E], https://es.wallapop.com/item/sinclair-zx-spectrum--2-ordenador-retro-1313294472, and a boxed UK +2 holds a black hank, not identified, in its polystyrene [E]: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Images/ZX%20Spectrum%20%2B2%20in%20Styrofoam%20box.JPG; the disagreements stand. The supply's leads' grey, #5a5551 on https://i0.wp.com/popeymongames.co.uk/wp-content/uploads/2021/02/img_8616.jpg?ssl=1, is taken.
const AERIAL_LEAD = { cable: 3.5, coil: 3.5, turns: 0 },
  PHONO_PLUG = { shell: 8.47, shellLength: 6, body: 10, length: 22, reliefStart: 7, relief: 10 },
  AERIAL_PLUG = { shell: 9.525, shellLength: 10, body: 13, length: 28, reliefStart: 9, relief: 10 }

// The French +2 "did come with a RGB to SCART cable" [D]: https://www.sinclaircollection.site/?page_id=5918; the French manual asks for "un téléviseur (UHF, comportant une prise péritel)" fed by "le cordon fourni … de la prise PERITEL" [A], read on the box's photograph, and British and Spanish owners bought one: "+3 or +2 SCART MONITOR LEAD £9.95" [B], Sinclair User 77 p. 76: https://archive.org/download/sinclair-user-magazine-077/page/n75.jpg
// On that photograph its cable is dark grey, about 4.5 to 5 across, between an 8-pin DIN plug in a mid-grey moulding with a ribbed relief and a mid-grey moulded SCART plug with a ribbed boot [E]: https://www.sinclaircollection.site/wp-content/uploads/2023/04/20230408_111042.jpg. Its length reads at least about 1.2 m, too weakly to take.
// The DIN plug's shell, moulding and relief are the CPC monitors' 6-pin DIN plug's, borrowed from tools/models/monitor_cords.js, its 8 pins hidden in the socket and its relief's five ribs a guess; it stands with its moulding against the base's face, the notch being too narrow to let it enter.
// The SCART plug is drawn about the face that meets its socket: its shell 43.40 across, 17.5 tall and 13 ahead of the hood, about an insert 40.00 across its chamfered long side, 42.3 across the other and 15.0 tall [A], on a maker's drawing of a SCART plug, not the French lead's: https://static.chipdip.ru/lib/621/DOC041621319.pdf. Its hood, 48.3 across, 17.6 thick and 39 long, is that drawing's cover; the hood's narrowing to 22 by 16, its boot of five rings from 16 to 11 over 22, and the insert's face 1 inside the shell are guesses read roughly on the box's photograph.
const RGB_LEAD = { cable: 4.75, coil: 4.75, turns: 0 },
  DIN_PLUG = {
    shell: 13.2,
    shellLength: 9.7,
    moulding: 18,
    length: 15,
    relief: { diameter: 10, end: 7, length: 20, rings: 5 }
  },
  SCART_PLUG = {
    shell: { across: 43.4, tall: 17.5, ahead: 13 },
    insert: { across: 42.3, chamfered: 40, tall: 15, sunk: 1 },
    hood: { across: 48.3, thick: 17.6, length: 39, endAcross: 22, endThick: 16, corner: 2 },
    boot: { diameter: 16, end: 11, length: 22, rings: 5 }
  }

// A +2's sound reaches the RGB socket only through LK8 made at P, "LINK: P=PERITEL OPTION S=STANDARD" [A], service manual p. 7, which a British or Spanish board is taken not to be, Péritel being France's [E]; before a monitor it is heard at SOUND: "If the monitor has an audio input, then this should be connected to the SOUND socket at the back of the +2" [A], user manual p. 199: https://archive.org/download/sinclair-zx-spectrum-plus-2-manual/page/n199.jpg. The CM8833's is AUDIO IN, a phono socket "For connection of a signal source with a sound (audio) signal output" [A], its user manual p. 2: https://archive.org/download/philips-cm-8833-user-manual/Philips%20CM8833%20User%20Manual.pdf, which it hears with an RGB picture from its Euroconnector, as tools/models/cm8833.js reads it.
// No lead of Amstrad's for it is known. Philips, saying "no interface cables have been included", names four of its own for computers' sockets, none with a 3.5 mm jack [A], ibid. No photograph of one in a +2's SOUND socket was found. A shop's lead of the kind is drawn, Radio Shack's "Mini Phone Plug to Phono Plug 42-2444" on "72" Shielded Cable", slim grey moulded bodies at both ends in its picture [A], Radio Shack 1987 catalogue p. 31: https://worldradiohistory.com/Archive-Catalogs/Radio-Shack/Radio-Shack-1987-406.pdf. A SCART lead made to fit the +2 today carries its sound instead, "the sound on this high quality cable is carried via a separate 3.5mm jack" [D]: https://www.retrogamescollector.com/?p=5136; the disagreement stands.
// The plugs' bodies are drawn as the aerial lead's phono plug's, alike as Radio Shack draws them, the jack's stopping against SOUND's face, in the supply's grey; the cable is not read, and 3 across is a guess.
const SOUND_LEAD = { cable: 3, coil: 3, turns: 0 }

// How deep a ribbed relief's grooves run, as a share of its rings' diameter: a guess.
const RIB_DEPTH = 0.85

// How far a lead's cable shows out of the relief of the plug holding it, where the page takes the cable's colour from.
const CABLE_SHOWING = 1

// Colours on the Commons UK unit, under even light on a black ground [E], https://commons.wikimedia.org/wiki/File:SPECTRUM_zx2.jpg: the case #686968, the keys #747576 and their legends #d3d6d6, the gaps between the keys #0d0c0c, the datacorder's keys #4f5354 to #5f6061, about half the case's linear light, of which the dark end is taken, and their symbols #b8c1c8, the record dot #c13c53, the door's frame #505155, the inlay #4e5155, the rainbow red #a8423f, yellow #bda728, green #399762 and blue #275b93, the pad #d7d2cc, "sinclair" #c5424a, "128K" #d1454d, "ZX Spectrum +2" #cac9c8 and the lamp, dark, #512f31. No frame holds a card: each is good for the hue and no more.
// The case's labels read as white as the keys' legends against the case on the Spanish photographs, and take their ink; the joystick sockets' bodies read near black and their pins #d4d0ce on the Spanish end. The board's edge reads #928474 on the Spanish rear. The letters' light edges take the name's metal.
// Through the window the holder reads #7e7d7b and the compartment's floor #5f5c5c; the page draws no reflection, so the window is the 464's, its light grey over an eighth of what lies behind it, and under that veil they are drawn #727170 and #4e4b4b [E]. On the French top the spindles' hubs read 0.35 to 0.42 of the floor's linear light beside them, darker than that veil leaves room for, and near black on the Spanish top: they are drawn the inside's near black [E]: https://www.sinclaircollection.site/wp-content/uploads/2023/04/20230418_192640.jpg
// On the French box's photograph the RGB lead's cable reads #1e1d23 in shadow and #5d6170 in light, and #3d3f48 between them is taken; its DIN plug's moulding reads #6f6e73 and its SCART plug's #585762, and the SCART insert is taken as dark as the cable's shadow, a guess.
// The reset knob, a grey plunger, reads 0.8 to 0.9 of the base's light beside it on k1's end and oldcomputr's, as on the Spanish end, and is drawn so, #606160 [E]. The spindles' tips are the 464's metal, and the sockets' shells and the feet are guesses.
const CASE = { name: "case", colour: "#686968" },
  KEY_PLASTIC = { name: "key", colour: "#747576" },
  DECK_KEY_PLASTIC = { name: "datacorder-key", colour: "#4f5354" },
  INSIDE = { name: "inside", colour: "#0d0c0c" },
  DOOR_PLASTIC = { name: "cassette-door", colour: "#505155" },
  WINDOW = { name: "cassette-window", colour: "#d8dadb", opacity: 0.12, roughness: 0.1 },
  HOLDER_PLASTIC = { name: "cassette-holder", colour: "#727170" },
  DECK_FLOOR_PLASTIC = { name: "compartment", colour: "#4e4b4b" },
  DECK_METAL = { name: "deck-metal", colour: "#a8a9a8", roughness: 0.3 },
  PAD_FELT = { name: "pad", colour: "#d7d2cc" },
  LAMP_LENS = { name: "lamp", colour: "#512f31" },
  RUBBER_FOOT = { name: "rubber-foot", colour: "#262627" },
  SHELL_METAL = { name: "shell", colour: "#3a3a3c", roughness: 0.4 },
  PIN_METAL = { name: "pin", colour: "#d4d0ce", roughness: 0.3 },
  KNOB = { name: "reset-knob", colour: "#606160" },
  BOARD_PLATE = { name: "board", colour: "#928474" },
  LEAD_GREY = { name: "lead", colour: "#5a5551" },
  RGB_CABLE = { name: "rgb-lead", colour: "#3d3f48" },
  DIN_MOULDING = { name: "din-plug", colour: "#6f6e73" },
  SCART_MOULDING = { name: "scart-plug", colour: "#585762" },
  SCART_INSERT = { name: "scart-insert", colour: "#1e1d23" },
  NICKEL = { name: "nickel", colour: "#a3a199", roughness: 0.3 },
  INKS = {
    white: "#d3d6d6",
    sinclair: "#c5424a",
    capacity: "#d1454d",
    metal: "#cac9c8",
    record: "#c13c53",
    symbol: "#b8c1c8",
    inlay: "#4e5155",
    rainbow: ["#a8423f", "#bda728", "#399762", "#275b93"],
    finger: "#aca592"
  }

// A printed part carries a material of its own, because the page inks its print over the material it finds.
const SINCLAIR_PLATE = { name: "sinclair", colour: CASE.colour },
  CAPACITY_PLATE = { name: "128k", colour: CASE.colour },
  NAME_PLATE = { name: "zx-spectrum-plus-2", colour: CASE.colour },
  REAR_PLATE = { name: "rear-labels", colour: CASE.colour },
  END_PLATE = { name: "left-end", colour: CASE.colour },
  INLAY_PLATE = { name: "inlay", colour: DOOR_PLASTIC.colour }

// The parts and leads only the British and Spanish units have, their links taken to be made at S, the standard, and not at P, the Péritel option [E]: the modulator and the aerial lead, the French unit "didn't have a RF modulator", its TV hole standing open [D]: https://www.sinclaircollection.site/?page_id=5918; and the SOUND lead, their RGB socket carrying no sound.
const STANDARD_VERSIONS = ["en", "es"]

// The languages the case's words were printed in, the model's own first, and those its keys were lettered in, the French unit's keyboard having "remained the same as the English +2" [D]: https://www.sinclaircollection.site/?page_id=5918
const LANGUAGES = ["en", "es", "fr"],
  KEYBOARD_LANGUAGES = ["en", "es"],
  LEGENDS_PRINT = "legends",
  SINCLAIR_PRINT = "sinclair",
  CAPACITY_PRINT = "128k",
  NAME_PRINT = "zx-spectrum-plus-2",
  REAR_PRINT = "rear-labels",
  END_PRINT = "left-end",
  INLAY_PRINT = "inlay",
  DECK_KEYS_PRINT = "datacorder-keys",
  BOARD_PRINT = "board"

// How finely a print is rendered: the legends' atlas, a tile a key across the whole block, stands 3600 wide at 14 pixels to the millimetre, and the rear's plate 3879 at 9, inside the 4096 a mobile GPU may hold; the board 8, the rest 16.
const LEGEND_PIXELS = 14,
  REAR_PIXELS = 9,
  BOARD_PIXELS = 8,
  WORD_PIXELS = 16

const HEROS = "TeX Gyre Heros",
  HEROS_BOLD = resolve(import.meta.dirname, "../fonts/texgyreheros-bold.otf"),
  HEROS_BOLD_ITALIC = resolve(import.meta.dirname, "../fonts/texgyreheros-bolditalic.otf"),
  HEROS_CAP_HEIGHT = 0.729

// A cut runs this far past the faces it opens, so the kernel is never left two coplanar faces to join.
const OVERRUN = 1

// Where one part lies in another's recess or opening, a hairline holds the two apart, so that no face of either stands in the plane of a face of the other.
const HAIRLINE = 0.1

// A printed plate set into the case, and the margin a print runs past what it carries: choices of drawing, not figures of the machine.
const PLATE_THICKNESS = 0.3,
  PRINT_MARGIN = 0.3

// How far the triangles may stray from a curved face, in millimetres, and turn from one another along it, in radians: a choice of how finely to draw, not a figure of the machine.
const TESSELLATION = { tolerance: 0.2, angularTolerance: 0.8 }

const RADIANS = Math.PI / 180,
  CENTRING = [-WIDTH / 2, -DEPTH / 2, FOOT.height]

function tangent(degrees) {
  return Math.tan(degrees * RADIANS)
}

function fromRear(distance) {
  return DEPTH - distance
}

// Where a part standing so far behind the base's rear face lies.
function behindBase(distance) {
  return fromRear(BASE_REAR + distance)
}

// A plane across the case falling toward the front, by its height at the rear outline and its fall to the millimetre, held by its fall in degrees and its height at the front edge.
function planeThrough(rearHeight, slope) {
  const fall = Math.atan(slope) / RADIANS,
    front = rearHeight - DEPTH * slope

  return { fall, front }
}

const PARTING_PLANE = planeThrough(PARTING_REAR, PARTING_SLOPE),
  TOP_PLANE = planeThrough(TOP_REAR, TOP_SLOPE),
  BLOCK_PLANE = planeThrough(TOP_REAR + BLOCK_RISE, TOP_SLOPE)

function heightOn(plane, y) {
  return plane.front + y * tangent(plane.fall)
}

function partingAt(y) {
  return heightOn(PARTING_PLANE, y)
}

function partingBehind(distance) {
  const y = fromRear(distance)

  return partingAt(y)
}

// How far along a plane a point at y lies from the front edge.
function alongPlane(plane, y) {
  return y / Math.cos(plane.fall * RADIANS)
}

function alongFromRear(plane, distance) {
  const y = fromRear(distance)

  return alongPlane(plane, y)
}

// A point given in a plane — across, along it from the front edge and out of it — in the case's own terms.
function onPlaneAt(plane, x, along, above) {
  const cosine = Math.cos(plane.fall * RADIANS),
    sine = Math.sin(plane.fall * RADIANS)

  return [x, along * cosine - above * sine, plane.front + along * sine + above * cosine]
}

// A shape built in a plane's own frame, carried onto it.
function onPlane(plane, shape) {
  return shape.rotate(plane.fall, [0, 0, 0], [1, 0, 0]).translate([0, 0, plane.front])
}

// A box in a plane's frame over an outline measured from the rear, from below the plane to above it.
function planeBox(plane, { left, right, fromRear: rearDistance, toRear }, below, above) {
  const front = alongFromRear(plane, toRear),
    rear = alongFromRear(plane, rearDistance),
    box = makeBox([left, front, -below], [right, rear, above])

  return onPlane(plane, box)
}

function grown({ left, right, fromRear: rearDistance, toRear }, margin) {
  return {
    left: left - margin,
    right: right + margin,
    fromRear: rearDistance - margin,
    toRear: toRear + margin
  }
}

// A shape built against an upright end, carried onto the drafted end it stands for, turned about the parting line's edge.
function drafted(shape, atLeft) {
  const across = atLeft ? 0 : WIDTH,
    turn = atLeft ? END_DRAFT : -END_DRAFT

  return shape.rotate(turn, [across, 0, PARTING_PLANE.front], [0, 1, PARTING_SLOPE])
}

// A shape built against an upright rear face, heights up it from the parting line, carried onto the leaning rear face.
function onRearFace(shape) {
  return shape.rotate(REAR_LEAN, [0, DEPTH, PARTING_REAR], [1, 0, 0])
}

function rearFaceAt(height) {
  return (height - PARTING_REAR) * tangent(REAR_LEAN)
}

// Where the block's top meets the leaning rear face, solved from the two.
const REAR_TOP_Z =
    (BLOCK_PLANE.front + TOP_SLOPE * (DEPTH + PARTING_REAR * tangent(REAR_LEAN))) /
    (1 + tangent(REAR_LEAN) * TOP_SLOPE),
  REAR_TOP_Y = DEPTH - rearFaceAt(REAR_TOP_Z)

// The band partings, measured from the rear along the top in plan.
const DIVIDERS = Array.from({ length: BANDS }, (_, index) => FIRST_PARTING + index * BAND_PITCH)

// The keys' rows stand centred in the opening, from the second parting to the last, and the legends' atlas runs from the number row's rear edge.
const KEY_MIDDLE = (DIVIDERS[1] + DIVIDERS[6]) / 2,
  KEYS_REAR = alongFromRear(TOP_PLANE, KEY_MIDDLE) + (KEY_ROWS / 2) * ROW_PITCH,
  LEGEND_ATLAS_WIDTH = KEY_UNITS * KEY_PITCH,
  LEGEND_ATLAS_DEPTH = KEY_ROWS * ROW_PITCH

function near(value, target) {
  return Math.abs(value - target) < 0.01
}

function centred(place) {
  return [place[0] + CENTRING[0], place[1] + CENTRING[1], place[2] + CENTRING[2]]
}

function sketchAcross(profile, left, width) {
  return profile.sketchOnPlane("YZ", left).extrude(width)
}

function topCaseProfile() {
  const blockFront = fromRear(BLOCK_FRONT),
    blockTop = heightOn(BLOCK_PLANE, blockFront),
    stepFoot = fromRear(FIRST_PARTING),
    stepFootTop = heightOn(TOP_PLANE, stepFoot)

  return draw([DEPTH, PARTING_REAR])
    .lineTo([REAR_TOP_Y, REAR_TOP_Z])
    .lineTo([blockFront, blockTop])
    .lineTo([stepFoot, stepFootTop])
    .lineTo([0, TOP_PLANE.front])
    .lineTo([0, PARTING_PLANE.front])
    .close()
}

// Each end is cut away beyond a plane through the parting line's edge, leaning in at the draft above it.
function buildEndCut(atLeft) {
  const reach = 1000,
    left = atLeft ? -reach : WIDTH,
    halfSpace = makeBox([left, -reach, -reach], [left + reach, reach, reach])

  return drafted(halfSpace, atLeft)
}

// The top case's edges by where they stand: an end's corners with the rear and front faces, an end's top, and the rear and front top edges.
function caseEdgeRadius(edge) {
  const middle = edge.pointAt(0.5),
    start = edge.startPoint,
    end = edge.endPoint,
    reach = 2 * PARTING_REAR * tangent(END_DRAFT),
    onEnd = middle.x < reach || middle.x > WIDTH - reach,
    across = Math.abs(end.x - start.x) > reach,
    partingThere = partingAt(middle.y),
    atParting = near(middle.z, partingThere),
    upright = Math.abs(end.z - start.z) > Math.abs(end.y - start.y),
    corner = onEnd && upright && !across,
    endTop = onEnd && !upright && !across,
    atRear = middle.y > DEPTH / 2,
    atRearTop = across && near(middle.y, REAR_TOP_Y) && near(middle.z, REAR_TOP_Z),
    atNose = across && near(middle.y, 0) && near(middle.z, TOP_PLANE.front)

  if (atParting) {
    return null
  }

  if (corner) {
    return atRear ? REAR_CORNER_RADIUS : FRONT_CORNER_RADIUS
  }

  if (endTop) {
    return END_TOP_RADIUS
  }

  if (atRearTop) {
    return REAR_TOP_RADIUS
  }

  if (atNose) {
    return NOSE_RADIUS
  }

  return null
}

// Each parting is a groove square to the top, across it and down both drafted ends to the parting line.
function buildGrooves() {
  const reach = WIDTH + OVERRUN,
    below = TOP_REAR,
    grooves = DIVIDERS.map(function (divider) {
      const middle = alongFromRear(TOP_PLANE, divider),
        front = middle - GROOVE.width / 2,
        rear = middle + GROOVE.width / 2,
        across = makeBox([-OVERRUN, front, -GROOVE.depth], [reach, rear, OVERRUN]),
        leftSlab = makeBox([-OVERRUN, front, -below], [GROOVE.depth, rear, OVERRUN]),
        rightSlab = makeBox([WIDTH - GROOVE.depth, front, -below], [reach, rear, OVERRUN]),
        top = onPlane(TOP_PLANE, across),
        leftEnd = onPlane(TOP_PLANE, leftSlab),
        rightEnd = onPlane(TOP_PLANE, rightSlab),
        leftDrafted = drafted(leftEnd, true),
        rightDrafted = drafted(rightEnd, false)

      return top.fuse(leftDrafted).fuse(rightDrafted)
    })

  return makeCompound(grooves)
}

function combMiddle(index) {
  const span = (COMB.count - 1) * COMB.pitch

  return (WIDTH - span) / 2 + index * COMB.pitch
}

// The slots run down the rear face from its top edge and into the plan from where they end on it.
function buildCombSlots() {
  const slots = [],
    bottom = REAR_TOP_Z - COMB.downFace * Math.cos(REAR_LEAN * RADIANS),
    front = DEPTH - rearFaceAt(bottom) - COMB.intoPlan

  for (let index = 0; index < COMB.count; index++) {
    const middle = combMiddle(index),
      slot = makeBox(
        [middle - COMB.width / 2, front, bottom],
        [middle + COMB.width / 2, DEPTH + OVERRUN, REAR_TOP_Z + OVERRUN]
      )

    slots.push(slot)
  }

  return makeCompound(slots)
}

// The hollow behind the comb, inside the rear face's wall and under the top's, shrunk by the given margin.
function buildCombRoom(margin = 0) {
  const { wall, endWall, reach, from } = COMB_ROOM,
    faceHeight = (REAR_TOP_Z - PARTING_REAR) / Math.cos(REAR_LEAN * RADIANS),
    room = makeBox(
      [endWall + margin, DEPTH - reach + margin, PARTING_REAR + from + margin],
      [WIDTH - endWall - margin, DEPTH - wall - margin, PARTING_REAR + faceHeight - wall - margin]
    )

  return onRearFace(room)
}

const KEY_WELL = {
  left: KEY_BLOCK_LEFT - WELL_CLEARANCE,
  right: KEY_BLOCK_LEFT + KEY_UNITS * KEY_PITCH + WELL_CLEARANCE,
  fromRear: DIVIDERS[1],
  toRear: DIVIDERS[6]
}

function buildKeyWell() {
  return planeBox(TOP_PLANE, KEY_WELL, WELL_DEPTH, OVERRUN)
}

// The door's recess reaches up through the step it cuts into at its rear.
function buildDoorRecess() {
  const depth = WINDOW_THICKNESS + 2 * HAIRLINE,
    above = BLOCK_RISE + OVERRUN

  return planeBox(TOP_PLANE, DOOR, depth, above)
}

function buildCompartment(margin = 0) {
  const outline = grown(COMPARTMENT, -margin),
    top = WINDOW_THICKNESS + 2 * HAIRLINE

  return planeBox(TOP_PLANE, outline, COMPARTMENT.depth - margin, OVERRUN - top)
}

function buildDeckKeyWell(margin = 0) {
  const outline = grown(DECK_KEY_WELL, -margin)

  return planeBox(TOP_PLANE, outline, DECK_KEY_WELL.depth - margin, OVERRUN)
}

function cylinderInPlane(plane, { middle, fromRear: rearDistance, diameter }, below, above) {
  const along = alongFromRear(plane, rearDistance),
    cylinder = makeCylinder(diameter / 2, below + above, [middle, along, -below])

  return onPlane(plane, cylinder)
}

function buildAzimuthHole() {
  return cylinderInPlane(TOP_PLANE, AZIMUTH, AZIMUTH.depth, OVERRUN)
}

// A plate set flush into a plane, its outline measured from the rear: the plate, the room cut for it, and the face its print is laid by.
function flushPlate(plane, outline) {
  const { left, right, fromRear: rearDistance, toRear } = outline,
    width = right - left,
    depth = toRear - rearDistance,
    plate = drawRectangle(width, depth).sketchOnPlane("XY").extrude(-PLATE_THICKNESS),
    room = makeBox(
      [-width / 2 - HAIRLINE, -depth / 2 - HAIRLINE, -PLATE_THICKNESS - HAIRLINE],
      [width / 2 + HAIRLINE, depth / 2 + HAIRLINE, OVERRUN]
    ),
    middle = fromRear((rearDistance + toRear) / 2),
    along = alongPlane(plane, middle),
    place = onPlaneAt(plane, (left + right) / 2, along, -HAIRLINE),
    face = { left: -width / 2, right: width / 2, front: -depth / 2, rear: depth / 2 },
    turned = room.rotate(plane.fall, [0, 0, 0], [1, 0, 0]),
    placedRoom = turned.translate(place)

  return { plate, room: placedRoom, face, place: centred(place), tilt: plane.fall }
}

const SINCLAIR_SCALE = SINCLAIR.width / SINCLAIR_MARK.width,
  SINCLAIR_OUTLINE = {
    left: SINCLAIR.left - PRINT_MARGIN,
    right: SINCLAIR.left + SINCLAIR.width + PRINT_MARGIN,
    fromRear:
      SINCLAIR.foot - (SINCLAIR_MARK.height + SINCLAIR_MARK.rise) * SINCLAIR_SCALE - PRINT_MARGIN,
    toRear: SINCLAIR.foot + PRINT_MARGIN
  },
  CAPACITY_OUTLINE = grown(BADGE_WORDS.capacity, PRINT_MARGIN),
  NAME_OUTLINE = {
    left: BADGE_WORDS.name.left - PRINT_MARGIN,
    right: BADGE_WORDS.two.right + PRINT_MARGIN,
    fromRear: BADGE_WORDS.two.fromRear - PRINT_MARGIN,
    toRear: BADGE_WORDS.name.toRear + PRINT_MARGIN
  }

function buildBadgeGrooves() {
  const grooves = BADGE_GROOVES.map(function ({ left, right }) {
    const outline = {
      left,
      right,
      fromRear: BADGE_GROOVE.middle - BADGE_GROOVE.width / 2,
      toRear: BADGE_GROOVE.middle + BADGE_GROOVE.width / 2
    }

    return planeBox(BLOCK_PLANE, outline, BADGE_GROOVE.depth, OVERRUN)
  })

  return makeCompound(grooves)
}

function buildLampOpening() {
  const opening = grown(LAMP, HAIRLINE)

  return planeBox(BLOCK_PLANE, opening, LAMP.depth, OVERRUN)
}

// The lens stands in its opening, proud of the block's top.
function buildLamp() {
  const lens = planeBox(BLOCK_PLANE, LAMP, LAMP.depth - HAIRLINE, LAMP.standing)

  return { name: "power-lamp", shape: lens.translate(CENTRING), material: LAMP_LENS }
}

// Where a plate's side stands on the left end at a height, so far clear of the rear face, or of a parting square to the top, at the plate's rear or its front.
function plateSideAt(parting, atRear, height, clearance) {
  const leaning = parting == null

  if (leaning) {
    return rearFaceAt(height) + clearance
  }

  const divider = DIVIDERS[parting],
    topThere = TOP_REAR - TOP_SLOPE * divider,
    offset = GROOVE.width / 2 + clearance,
    side = atRear ? divider + offset : divider - offset

  return side - (topThere - height) * TOP_SLOPE
}

// A plate's corner, where its side meets a line so far above the parting line, found by turns: from the rear and up.
function plateCorner(parting, atRear, above, clearance) {
  let distance = parting == null ? 0 : DIVIDERS[parting]

  for (let turn = 0; turn < 4; turn++) {
    const level = partingBehind(distance) + above

    distance = plateSideAt(parting, atRear, level, clearance)
  }

  const level = partingBehind(distance) + above

  return [distance, level]
}

// A plate's corners running with the parting line, grown by the given margin.
function endPlateCorners({ rear, front, above, height }, margin) {
  const clearance = END_PLATE_CLEARANCE - margin,
    foot = above - margin,
    head = above + height + margin

  return [
    plateCorner(rear, true, foot, clearance),
    plateCorner(front, false, foot, clearance),
    plateCorner(front, false, head, clearance),
    plateCorner(rear, true, head, clearance)
  ]
}

function endPlateSection(plate, margin) {
  const corners = endPlateCorners(plate, margin),
    points = corners.map(([distance, level]) => [fromRear(distance), level]),
    [first, ...rest] = points

  let pen = draw(first)

  for (const point of rest) {
    pen = pen.lineTo(point)
  }

  return pen.close()
}

// Each plate is set flush into the drafted end, and the room cut for it.
function endPlate(outline) {
  const plateSection = endPlateSection(outline, 0),
    roomSection = endPlateSection(outline, HAIRLINE),
    plate = sketchAcross(plateSection, HAIRLINE, PLATE_THICKNESS),
    room = sketchAcross(roomSection, -OVERRUN, OVERRUN + PLATE_THICKNESS + 2 * HAIRLINE),
    platePlaced = drafted(plate, true),
    roomPlaced = drafted(room, true)

  return { plate: platePlaced, room: roomPlaced }
}

const END_CORNERS = END_PLATES.flatMap(plate => endPlateCorners(plate, 0)),
  END_DISTANCES = END_CORNERS.map(([distance]) => distance),
  END_LEVELS = END_CORNERS.map(([, level]) => level),
  END_FRAME = {
    rear: Math.min(...END_DISTANCES),
    front: Math.max(...END_DISTANCES),
    bottom: Math.min(...END_LEVELS),
    top: Math.max(...END_LEVELS)
  }

// The end's print is drawn as the left end is seen from outside, its rear at the left.
function endMapping([, y, z]) {
  const distance = DEPTH - (y - CENTRING[1]),
    height = z - CENTRING[2]

  return [
    (distance - END_FRAME.rear) / (END_FRAME.front - END_FRAME.rear),
    (END_FRAME.top - height) / (END_FRAME.top - END_FRAME.bottom)
  ]
}

function buildEndPlates() {
  const laid = END_PLATES.map(endPlate),
    plates = laid.map(each => each.plate),
    rooms = laid.map(each => each.room)

  return { plates: makeCompound(plates), rooms: makeCompound(rooms) }
}

// The rear's labels lie on one plate set flush into the leaning rear face, its print running as the rear is read from behind, its heights taken upright from the parting line.
function rearFaceHeight(above) {
  return PARTING_REAR + above / Math.cos(REAR_LEAN * RADIANS)
}

function buildRearPlate() {
  const { left, right, bottom, top } = REAR_LETTERING,
    face = DEPTH - HAIRLINE,
    foot = rearFaceHeight(bottom),
    head = rearFaceHeight(top),
    plate = makeBox([left, face - PLATE_THICKNESS, foot], [right, face, head]),
    room = makeBox(
      [left - HAIRLINE, face - PLATE_THICKNESS - HAIRLINE, foot - HAIRLINE],
      [right + HAIRLINE, DEPTH + OVERRUN, head + HAIRLINE]
    )

  return { plate: onRearFace(plate), room: onRearFace(room) }
}

function rearMapping([x, , z]) {
  const across = x - CENTRING[0],
    above = z - CENTRING[2] - PARTING_REAR,
    { left, right, bottom, top } = REAR_LETTERING

  return [(right - across) / (right - left), (top - above) / (top - bottom)]
}

// Each tongue of the top case closes its notch's top, set back in it.
function buildTongues() {
  const tongues = []

  for (const opening of Object.values(OPENINGS)) {
    const closed = Object.hasOwn(opening, "tongue")

    if (closed) {
      const tongue = makeBox(
        [opening.left + HAIRLINE, behindBase(REAR_WALL), opening.tongue],
        [opening.right - HAIRLINE, behindBase(TONGUE_SET_BACK), PARTING_REAR + OVERRUN]
      )

      tongues.push(tongue)
    }
  }

  return tongues
}

function buildTopCase(cuts) {
  const profile = topCaseProfile(),
    body = sketchAcross(profile, -OVERRUN, WIDTH + 2 * OVERRUN),
    leftCut = buildEndCut(true),
    rightCut = buildEndCut(false),
    ends = body.cut(leftCut).cut(rightCut),
    rounded = ends.fillet(caseEdgeRadius),
    tongues = buildTongues(),
    tongued = tongues.reduce((shape, tongue) => shape.fuse(tongue), rounded)

  return cuts.reduce((shape, cut) => shape.cut(cut), tongued)
}

// How far in the base's ends stand at a height, leaning in toward its foot.
function baseInsetAt(height) {
  return BASE_END.setIn + (BASE_END.more * (PARTING_REAR - height)) / PARTING_REAR
}

function basePlanAt(height) {
  const inset = baseInsetAt(height),
    width = WIDTH - 2 * inset,
    rear = behindBase(0),
    front = -OVERRUN,
    outline = drawRoundedRectangle(width, rear - front, BASE_RADIUS)

  return outline.translate(WIDTH / 2, (front + rear) / 2).sketchOnPlane("XY", height)
}

function buildBaseBody() {
  const rear = behindBase(0),
    rearTop = partingAt(rear),
    bevel = fromRear(BEVEL_FOOT.fromRear),
    side = draw([rear, 0])
      .lineTo([rear, rearTop])
      .lineTo([0, PARTING_PLANE.front])
      .lineTo([bevel, BEVEL_FOOT.height])
      .lineTo([bevel, 0])
      .close(),
    across = sketchAcross(side, -OVERRUN, WIDTH + 2 * OVERRUN),
    below = basePlanAt(-OVERRUN),
    above = basePlanAt(PARTING_REAR + OVERRUN),
    plan = below.loftWith(above)

  return across.intersect(plan)
}

// A notch or opening in the base's rear wall, drawn upright on its face, from the given distance behind it to the given depth.
function rearOutline({ left, right, bottom, top, round }, from, to) {
  const width = right - left,
    height = top - bottom,
    radius = round ? width / 2 - HAIRLINE : OPENING_CORNER,
    outline = drawRoundedRectangle(width, height, radius).translate(
      (left + right) / 2,
      (bottom + top) / 2
    )

  const face = behindBase(from)

  return outline.sketchOnPlane("XZ", -face).extrude(to - from)
}

function cylinderBehindBase(radius, middle, height, from, to) {
  const face = behindBase(from)

  return makeCylinder(radius, to - from, [middle, face, height], [0, -1, 0])
}

function buildSlot() {
  return makeBox(
    [SLOT.left, behindBase(REAR_ROOM.reach), SLOT.bottom],
    [SLOT.right, behindBase(-OVERRUN), SLOT.top]
  )
}

// The notches run up past the parting line, where the top case's tongues close them, and the slot stops short of it.
function buildRearOpenings() {
  const notches = Object.values(OPENINGS).map(opening =>
      rearOutline({ ...opening, top: PARTING_REAR + OVERRUN }, -OVERRUN, REAR_WALL + OVERRUN)
    ),
    slot = buildSlot()

  return makeCompound([...notches, slot])
}

function buildRearRoom(margin = 0) {
  const { left, right, reach, floor, top } = REAR_ROOM

  return makeBox(
    [left + margin, behindBase(reach - margin), floor + margin],
    [right - margin, behindBase(REAR_WALL + margin), top - margin]
  )
}

function buildGrilleCuts() {
  const { left, right, cutBack, slots, share, bottom, top } = GRILLE,
    recess = makeBox(
      [left, behindBase(cutBack), -OVERRUN],
      [right, behindBase(-OVERRUN), PARTING_REAR + OVERRUN]
    ),
    pitch = (right - left) / slots,
    width = pitch * share,
    cuts = [recess]

  for (let index = 0; index < slots; index++) {
    const middle = left + (index + 0.5) * pitch,
      slot = makeBox(
        [middle - width / 2, behindBase(cutBack + REAR_WALL + OVERRUN), bottom],
        [middle + width / 2, behindBase(cutBack - OVERRUN), top]
      )

    cuts.push(slot)
  }

  return cuts
}

// The grille's room stands behind its own wall.
function buildGrilleRoom(margin = 0) {
  const { left, right, reach, floor, top } = GRILLE_ROOM

  return makeBox(
    [left + margin, behindBase(reach - margin), floor + margin],
    [right - margin, behindBase(GRILLE.cutBack + REAR_WALL + margin), top - margin]
  )
}

// The left end's openings run through the base's leaning end, set in under the top case, from the given distance in to the given reach.
function endOpening({ rear, front, bottom, top }, from, to) {
  const frontY = fromRear(front),
    rearY = fromRear(rear)

  return makeBox([from, frontY, bottom], [to, rearY, top])
}

function joystickOpening(joystick) {
  const top = partingBehind(joystick.front) - 4 * HAIRLINE

  return { ...joystick, top }
}

// Through the end's wall at its thickest, at its foot.
const END_THROUGH = baseInsetAt(0) + END_ROOM.wall + OVERRUN

function buildEndOpenings() {
  const sockets = Object.values(JOYSTICKS),
    joysticks = sockets.map(function (joystick) {
      const opening = joystickOpening(joystick)

      return endOpening(opening, -OVERRUN, END_THROUGH)
    }),
    reset = endOpening(RESET, -OVERRUN, END_THROUGH)

  return makeCompound([...joysticks, reset])
}

function buildEndRoom(margin = 0) {
  const { wall, reach, fromRear: rearDistance, toRear, floor, top } = END_ROOM,
    inner = baseInsetAt(0) + wall

  return makeBox(
    [inner + margin, fromRear(toRear - margin), floor + margin],
    [reach - margin, fromRear(rearDistance + margin), top - margin]
  )
}

function buildFrontVents() {
  const vents = []

  for (let index = 0; index < FRONT_VENTS.count; index++) {
    const middle = FRONT_VENTS.first + index * FRONT_VENTS.pitch,
      vent = makeBox(
        [middle - FRONT_VENTS.width / 2, -OVERRUN, -OVERRUN],
        [middle + FRONT_VENTS.width / 2, FRONT_VENTS.reach, FRONT_VENTS.top]
      )

    vents.push(vent)
  }

  return makeCompound(vents)
}

function buildFrontRoom(margin = 0) {
  const { left, right, fromRear: rearDistance, toRear, floor, top } = FRONT_ROOM

  return makeBox(
    [left + margin, fromRear(toRear) + margin, floor + margin],
    [right - margin, fromRear(rearDistance) - margin, top - margin]
  )
}

function buildBase() {
  const body = buildBaseBody(),
    openings = buildRearOpenings(),
    rearRoom = buildRearRoom(),
    grilleCuts = buildGrilleCuts(),
    grilleRoom = buildGrilleRoom(),
    endOpenings = buildEndOpenings(),
    endRoom = buildEndRoom(),
    frontVents = buildFrontVents(),
    frontRoom = buildFrontRoom(),
    cuts = [
      openings,
      rearRoom,
      ...grilleCuts,
      grilleRoom,
      endOpenings,
      endRoom,
      frontVents,
      frontRoom
    ],
    base = cuts.reduce((shape, cut) => shape.cut(cut), body)

  return { name: "base", shape: base.translate(CENTRING), material: CASE }
}

// A room's dark lining, a hairline inside it; sockets standing in its openings show their faces in front of it.
function lining(build) {
  const room = build(HAIRLINE),
    hollow = build(HAIRLINE + LINING)

  return room.cut(hollow)
}

// A well's dark floor, a lining thick, a hairline inside it.
function wellFloor(plane, outline, depth) {
  const inside = grown(outline, -HAIRLINE)

  return planeBox(plane, inside, depth - HAIRLINE, LINING - depth + HAIRLINE)
}

// Everything that shows dark inside the case: the rooms behind its openings, the slot cut through the rear's to show the board, the comb's hollow, the wells' floors and the azimuth hole's bottom.
function buildInside() {
  const rearRoom = lining(buildRearRoom),
    slot = buildSlot(),
    rear = rearRoom.cut(slot),
    grille = lining(buildGrilleRoom),
    end = lining(buildEndRoom),
    front = lining(buildFrontRoom),
    comb = buildCombRoom(HAIRLINE),
    keyFloor = wellFloor(TOP_PLANE, KEY_WELL, WELL_DEPTH),
    deckKeyFloor = wellFloor(TOP_PLANE, DECK_KEY_WELL, DECK_KEY_WELL.depth),
    azimuthBottom = { ...AZIMUTH, diameter: AZIMUTH.diameter - 2 * HAIRLINE },
    azimuth = cylinderInPlane(
      TOP_PLANE,
      azimuthBottom,
      AZIMUTH.depth - HAIRLINE,
      LINING - AZIMUTH.depth + HAIRLINE
    ),
    whole = makeCompound([rear, grille, end, front, comb, keyFloor, deckKeyFloor, azimuth])

  return { name: "inside", shape: whole.translate(CENTRING), material: INSIDE }
}

// The compartment under the door, lined in the deck's grey.
function buildCompartmentLining() {
  const lined = lining(buildCompartment)

  return { name: "compartment", shape: lined.translate(CENTRING), material: DECK_FLOOR_PLASTIC }
}

// Behind each rear opening its socket's dark body fills the notch from its face back into the room, below its tongue or the parting line.
function socketBody(opening, face) {
  const wallTop = partingBehind(BASE_REAR + REAR_WALL),
    top = opening.tongue ?? wallTop,
    shrunk = {
      ...opening,
      left: opening.left + HAIRLINE,
      right: opening.right - HAIRLINE,
      bottom: opening.bottom + HAIRLINE,
      top: top - HAIRLINE
    }

  return rearOutline(shrunk, face, REAR_ROOM.reach - LINING - 2 * HAIRLINE)
}

function buildPowerJack() {
  const { middle, foot, width, height, depth, axis, mouth, mating, setBack } = POWER_SOCKET,
    body = makeBox(
      [middle - width / 2, behindBase(setBack + depth), foot],
      [middle + width / 2, behindBase(setBack), foot + height]
    ),
    bore = cylinderBehindBase(mouth / 2, middle, foot + axis, setBack - OVERRUN, setBack + mating)

  return body.cut(bore)
}

function buildSockets() {
  const { sound, tv, rgb, keypad, rs232Midi } = OPENINGS,
    jackBore = cylinderBehindBase(
      JACK.bore / 2,
      JACK.middle,
      JACK.height,
      JACK.face - OVERRUN,
      JACK.face + JACK.ring
    ),
    jack = socketBody(sound, JACK.face).cut(jackBore),
    modulator = socketBody(tv, TV_SOCKET.root),
    din = socketBody(rgb, DIN_SOCKET.setBack),
    cavities = [keypad, rs232Midi].map(function (opening) {
      const [width, height] = BT_SOCKET.cavity,
        middle = (opening.left + opening.right) / 2,
        level = (opening.bottom + opening.tongue) / 2

      return makeBox(
        [middle - width / 2, behindBase(BT_SOCKET.setBack + BT_SOCKET.depth), level - height / 2],
        [middle + width / 2, behindBase(BT_SOCKET.setBack - OVERRUN), level + height / 2]
      )
    }),
    bt = [keypad, rs232Midi].map((opening, index) =>
      socketBody(opening, BT_SOCKET.setBack).cut(cavities[index])
    ),
    power = buildPowerJack(),
    all = makeCompound([jack, din, ...bt, power])

  return [
    { name: "sockets", shape: all.translate(CENTRING), material: INSIDE },
    {
      name: "modulator",
      shape: modulator.translate(CENTRING),
      material: INSIDE,
      versions: STANDARD_VERSIONS
    }
  ]
}

// The metal that shows at the rear: the SOUND jack's ring and the power jack's pin, and the TV socket's ring from its face to the modulator.
function buildRearMetal() {
  const jackRing = cylinderBehindBase(
      JACK.ring / 2,
      JACK.middle,
      JACK.height,
      JACK.face - 0.5,
      JACK.face + HAIRLINE
    ),
    jackBore = cylinderBehindBase(JACK.bore / 2, JACK.middle, JACK.height, 0, JACK.face + OVERRUN),
    tvRing = cylinderBehindBase(
      TV_SOCKET.ring / 2,
      TV_SOCKET.middle,
      TV_SOCKET.height,
      TV_SOCKET.face,
      TV_SOCKET.root + HAIRLINE
    ),
    tvBore = cylinderBehindBase(
      TV_SOCKET.bore / 2,
      TV_SOCKET.middle,
      TV_SOCKET.height,
      0,
      TV_SOCKET.root + OVERRUN
    ),
    { middle, foot, axis, pin, mating, setBack, pinInside } = POWER_SOCKET,
    pinShape = cylinderBehindBase(
      pin / 2,
      middle,
      foot + axis,
      setBack + pinInside,
      setBack + mating + HAIRLINE
    ),
    jackMetal = jackRing.cut(jackBore),
    tvMetal = tvRing.cut(tvBore),
    metal = makeCompound([jackMetal, pinShape])

  return [
    { name: "rear-metal", shape: metal.translate(CENTRING), material: NICKEL },
    {
      name: "tv-ring",
      shape: tvMetal.translate(CENTRING),
      material: NICKEL,
      versions: STANDARD_VERSIONS
    }
  ]
}

// The board as far as the room behind the rear shows it, inside the room's lining, its key gap cut from its edge.
const BOARD_PLAN = {
  left: REAR_ROOM.left + LINING + 2 * HAIRLINE,
  right: REAR_ROOM.right - LINING - 2 * HAIRLINE,
  front: behindBase(REAR_ROOM.reach - LINING - 2 * HAIRLINE),
  rear: behindBase(BOARD.setBack)
}

function centredFace({ left, right, front, rear }) {
  return {
    left: left + CENTRING[0],
    right: right + CENTRING[0],
    front: front + CENTRING[1],
    rear: rear + CENTRING[1]
  }
}

function buildBoard() {
  const { left, right, front, rear } = BOARD_PLAN,
    slab = makeBox([left, front, BOARD.bottom], [right, rear, BOARD.top]),
    notch = makeBox(
      [
        BOARD.keyGap - POLARISING_SLOT.width / 2,
        rear - POLARISING_SLOT.depth,
        BOARD.bottom - OVERRUN
      ],
      [BOARD.keyGap + POLARISING_SLOT.width / 2, rear + OVERRUN, BOARD.top + OVERRUN]
    ),
    board = slab.cut(notch)

  return {
    name: "board",
    shape: board.translate(CENTRING),
    material: BOARD_PLATE,
    face: centredFace(BOARD_PLAN),
    print: BOARD_PRINT
  }
}

// The D-shaped shell, its wide side up, drawn across the end about its pins' middle, drawn in by the given inset.
function dShellSection({ middle, pins }, inset) {
  const half = D_SHELL.height / 2 - inset,
    top = D_SHELL.top / 2 - inset,
    foot = D_SHELL.foot / 2 - inset,
    corner = D_SHELL.corner - inset,
    across = fromRear(middle)

  return draw([across - foot, pins - half])
    .lineTo([across + foot, pins - half])
    .customCorner(corner)
    .lineTo([across + top, pins + half])
    .customCorner(corner)
    .lineTo([across - top, pins + half])
    .customCorner(corner)
    .closeWithCustomCorner(corner)
}

// Where a joystick socket's shell's front stands: on the base's leaning end at its pins' height.
function shellFront({ pins }) {
  return baseInsetAt(pins)
}

// The sockets' bodies fill their openings from the inside of the end's wall, each about its shell, which reaches into it to the face its pins stand on.
const END_BODY_REACH = END_ROOM.reach - LINING - 2 * HAIRLINE,
  END_WALL_INSIDE = baseInsetAt(0) + END_ROOM.wall

function buildJoysticks() {
  const bodies = [],
    shells = [],
    pins = []

  for (const joystick of Object.values(JOYSTICKS)) {
    const opening = joystickOpening(joystick),
      front = shellFront(joystick),
      face = front + D_SHELL.standing,
      shrunk = {
        rear: opening.rear + HAIRLINE,
        front: opening.front - HAIRLINE,
        bottom: opening.bottom + HAIRLINE,
        top: opening.top - HAIRLINE
      },
      block = endOpening(shrunk, END_WALL_INSIDE + HAIRLINE, END_BODY_REACH),
      pocketSection = dShellSection(joystick, -HAIRLINE),
      pocket = sketchAcross(pocketSection, front - OVERRUN, face - front + OVERRUN),
      body = block.cut(pocket),
      outer = dShellSection(joystick, 0),
      inner = dShellSection(joystick, D_SHELL.wall),
      outerShell = sketchAcross(outer, front, D_SHELL.standing),
      innerShell = sketchAcross(inner, front - OVERRUN, D_SHELL.standing + OVERRUN),
      shell = outerShell.cut(innerShell),
      across = fromRear(joystick.middle),
      rows = [
        { count: 5, height: joystick.pins + D_PINS.rows / 2 },
        { count: 4, height: joystick.pins - D_PINS.rows / 2 }
      ]

    bodies.push(body)
    shells.push(shell)

    for (const { count, height } of rows) {
      for (let index = 0; index < count; index++) {
        const offset = (index - (count - 1) / 2) * D_PINS.pitch,
          pin = makeCylinder(
            D_PINS.diameter / 2,
            D_PINS.standing + HAIRLINE,
            [face + HAIRLINE, across + offset, height],
            [-1, 0, 0]
          )

        pins.push(pin)
      }
    }
  }

  const bodyShapes = makeCompound(bodies),
    shellShapes = makeCompound(shells),
    pinShapes = makeCompound(pins)

  return [
    { name: "joystick-sockets", shape: bodyShapes.translate(CENTRING), material: INSIDE },
    { name: "joystick-shells", shape: shellShapes.translate(CENTRING), material: SHELL_METAL },
    { name: "joystick-pins", shape: pinShapes.translate(CENTRING), material: PIN_METAL }
  ]
}

function buildResetKnob() {
  const middle = (RESET.rear + RESET.front) / 2,
    level = (RESET.bottom + RESET.top) / 2,
    half = RESET_KNOB.side / 2,
    face = baseInsetAt(level) + RESET_KNOB.setBack,
    outline = {
      rear: middle - half,
      front: middle + half,
      bottom: level - half,
      top: level + half
    },
    knob = endOpening(outline, face, END_BODY_REACH)

  return { name: "reset-knob", shape: knob.translate(CENTRING), material: KNOB }
}

function buildFeet() {
  const feet = FEET.map(function ({ middle, fromRear: rearDistance }) {
      const across = fromRear(rearDistance),
        foot = makeCylinder(FOOT.diameter / 2, FOOT.height, [middle, across, -FOOT.height]),
        hole = makeCylinder(FOOT.hole / 2, FOOT.holeDepth + OVERRUN, [
          middle,
          across,
          -FOOT.height - OVERRUN
        ])

      return foot.cut(hole)
    }),
    standing = makeCompound(feet)

  return { name: "rubber-feet", shape: standing.translate(CENTRING), material: RUBBER_FOOT }
}

// A section through a cap: its outline's points, rounded at every corner, in the plane at the given height.
function roundedSection(points, corner, height) {
  const [first, ...rest] = points

  let pen = draw(first)

  for (const point of rest) {
    pen = pen.lineTo(point).customCorner(corner)
  }

  const outline = pen.closeWithCustomCorner(corner)

  return outline.sketchOnPlane("XY", height)
}

// How far a cap's foot and top stand in from its cell, which is a key wide and a row deep.
const CELL_FOOT = { side: KEYCAP.gap / 2, rear: (ROW_PITCH - KEYCAP.foot) / 2 }

function footInset() {
  return { side: CELL_FOOT.side, rear: CELL_FOOT.rear, front: CELL_FOOT.rear }
}

function topInset({ side, rear, front }) {
  return { side: CELL_FOOT.side + side, rear: CELL_FOOT.rear + rear, front: CELL_FOOT.rear + front }
}

// A key's cell about its middle, a width in keys, drawn in by the given inset.
function cellOutline(width, { side, rear, front }) {
  const half = (width * KEY_PITCH) / 2 - side,
    depth = ROW_PITCH / 2

  return [
    [-half, -depth + front],
    [half, -depth + front],
    [half, depth - rear],
    [-half, depth - rear]
  ]
}

// ENTER's two cells about its leg's middle, the arm a row behind at the right.
function enterOutline({ side, rear, front }) {
  const { arm, leg } = ENTER_KEY,
    middle = leg.left + leg.width / 2,
    left = (leg.left - middle) * KEY_PITCH + side,
    right = (leg.left + leg.width - middle) * KEY_PITCH - side,
    armLeft = (arm.left - middle) * KEY_PITCH + side,
    frontEdge = -ROW_PITCH / 2 + front,
    shoulder = ROW_PITCH / 2 - rear,
    rearEdge = (3 * ROW_PITCH) / 2 - rear

  return [
    [left, frontEdge],
    [right, frontEdge],
    [right, rearEdge],
    [armLeft, rearEdge],
    [armLeft, shoulder],
    [left, shoulder]
  ]
}

function topFace(points) {
  const across = points.map(([x]) => x),
    along = points.map(([, y]) => y)

  return {
    left: Math.min(...across),
    right: Math.max(...across),
    front: Math.min(...along),
    rear: Math.max(...along)
  }
}

// A cap is lofted from its foot, level with the top, to its own top; a key's width of top is dished across by a cylinder whose chord is the top's width.
function buildCap(footPoints, topPoints, dished) {
  const foot = roundedSection(footPoints, KEYCAP.footCorner, 0),
    top = roundedSection(topPoints, KEYCAP.topCorner, KEYCAP.height),
    cap = foot.loftWith(top, { ruled: true }),
    face = topFace(topPoints),
    chord = (face.right - face.left) / 2,
    radius = (chord ** 2 + KEYCAP.dish ** 2) / (2 * KEYCAP.dish),
    length = face.rear - face.front + 2 * OVERRUN,
    axis = [
      (face.left + face.right) / 2,
      face.front - OVERRUN,
      KEYCAP.height - KEYCAP.dish + radius
    ],
    dish = makeCylinder(radius, length, axis, [0, 1, 0])

  return dished ? cap.cut(dish) : cap
}

const KEY_SHAPES = [
  { name: "keys", width: 1, top: KEYCAP.top, dished: true },
  { name: "keys-1-5", width: 1.5, top: KEYCAP.top, dished: false },
  { name: "keys-1-75", width: 1.75, top: KEYCAP.top, dished: false },
  { name: "keys-2-25", width: 2.25, top: KEYCAP.top, dished: false },
  { name: "space-key", width: 4.5, top: SPACE_TOP, dished: false }
]

// Each key stands at its cell's middle on the top, and carries its top's rectangle of the legends' atlas, measured from the number row's rear edge.
function layKey(key) {
  const width = key.width ?? 1,
    { top: inset } = KEY_SHAPES.find(shape => shape.width == width),
    atlasX = (key.left + width / 2) * KEY_PITCH,
    atlasY = (key.row + 0.5) * ROW_PITCH,
    x = KEY_BLOCK_LEFT + atlasX,
    place = onPlaneAt(TOP_PLANE, x, KEYS_REAR - atlasY, 0),
    insetTop = topInset(inset),
    points = cellOutline(width, insetTop),
    face = topFace(points),
    left = atlasX + face.left,
    rear = atlasY - face.rear,
    legend = [
      left / LEGEND_ATLAS_WIDTH,
      rear / LEGEND_ATLAS_DEPTH,
      (face.right - face.left) / LEGEND_ATLAS_WIDTH,
      (face.rear - face.front) / LEGEND_ATLAS_DEPTH
    ]

  return { ...key, width, face, place: centred(place), legend, printedAt: [left, rear] }
}

function layEnterKey() {
  const { leg, row } = ENTER_KEY,
    atlasX = (leg.left + leg.width / 2) * KEY_PITCH,
    atlasY = (row + 0.5) * ROW_PITCH,
    x = KEY_BLOCK_LEFT + atlasX,
    place = onPlaneAt(TOP_PLANE, x, KEYS_REAR - atlasY, 0),
    insetTop = topInset(ENTER_TOP),
    points = enterOutline(insetTop),
    face = topFace(points),
    left = atlasX + face.left,
    rear = atlasY - face.rear,
    legRear = atlasY - (ROW_PITCH / 2 - insetTop.rear),
    legend = [
      left / LEGEND_ATLAS_WIDTH,
      rear / LEGEND_ATLAS_DEPTH,
      (face.right - face.left) / LEGEND_ATLAS_WIDTH,
      (face.rear - face.front) / LEGEND_ATLAS_DEPTH
    ]

  return { ...ENTER_KEY, face, place: centred(place), legend, printedAt: [left, legRear] }
}

function instances(keys) {
  return keys.map(function ({ number, shift, place, legend }) {
    return { number, shift, place, legend }
  })
}

function buildKeys(laid, enter) {
  const footing = footInset(),
    keycaps = KEY_SHAPES.map(function ({ name, width, top, dished }) {
      const keys = laid.filter(key => key.width == width),
        footPoints = cellOutline(width, footing),
        insetTop = topInset(top),
        topPoints = cellOutline(width, insetTop),
        shape = buildCap(footPoints, topPoints, dished),
        [first] = keys

      return {
        name,
        shape,
        material: KEY_PLASTIC,
        face: first.face,
        tilt: TOP_PLANE.fall,
        legends: LEGENDS_PRINT,
        keys: instances(keys)
      }
    }),
    enterFoot = enterOutline(footing),
    enterTopInset = topInset(ENTER_TOP),
    enterTop = enterOutline(enterTopInset),
    enterShape = buildCap(enterFoot, enterTop, false)

  return [
    ...keycaps,
    {
      name: "enter-key",
      shape: enterShape,
      material: KEY_PLASTIC,
      face: enter.face,
      tilt: TOP_PLANE.fall,
      legends: LEGENDS_PRINT,
      keys: instances([enter])
    }
  ]
}

// A part lying flat in a plane, a hairline under it, or standing as given: its shape about its own middle, the face its print is laid by, its place and its tilt.
function planePart({ name, plane, outline, thickness, material, standing = -HAIRLINE }) {
  const { left, right, fromRear: rearDistance, toRear } = outline,
    width = right - left,
    depth = toRear - rearDistance,
    shape = drawRectangle(width, depth).sketchOnPlane("XY").extrude(-thickness),
    middle = fromRear((rearDistance + toRear) / 2),
    along = alongPlane(plane, middle),
    place = onPlaneAt(plane, (left + right) / 2, along, standing),
    face = { left: -width / 2, right: width / 2, front: -depth / 2, rear: depth / 2 }

  return { name, shape, material, face, tilt: plane.fall, place: centred(place) }
}

function buildBadges() {
  const sinclair = flushPlate(BLOCK_PLANE, SINCLAIR_OUTLINE),
    capacity = flushPlate(BLOCK_PLANE, CAPACITY_OUTLINE),
    name = flushPlate(BLOCK_PLANE, NAME_OUTLINE),
    plates = [
      [sinclair, SINCLAIR_PRINT, SINCLAIR_PLATE],
      [capacity, CAPACITY_PRINT, CAPACITY_PLATE],
      [name, NAME_PRINT, NAME_PLATE]
    ],
    parts = plates.map(([plate, print, material]) => ({
      name: print,
      shape: plate.plate,
      material,
      face: plate.face,
      tilt: plate.tilt,
      place: plate.place,
      print
    }))

  return { parts, rooms: [sinclair.room, capacity.room, name.room] }
}

function subtracted(place, origin) {
  return place.map((value, axis) => value - origin[axis])
}

// The door: its frame behind the window, the clear window, and the inlay over the cassette's front, each flush with the bands' top, and the holder hanging under the window. It swings on its hinge, so each of its parts is given from the hinge's line, and a cassette's seat stands among them.
function buildDoor() {
  const middle = (DOOR.left + DOOR.right) / 2,
    hingeAlong = alongFromRear(TOP_PLANE, DOOR.fromRear - DOOR_HINGE.behind),
    hingeAt = onPlaneAt(TOP_PLANE, middle, hingeAlong, -DOOR_HINGE.below),
    hinge = centred(hingeAt),
    toHinge = hinge.map(value => -value),
    seatFromRear = SPINDLES.fromRear + SEATED.hubsBehindEdge - SEATED.depth / 2,
    seatAlong = alongFromRear(TOP_PLANE, seatFromRear),
    seatBelow = SEATED.upperFace + SEATED.thickness / 2,
    seatAt = onPlaneAt(TOP_PLANE, SPINDLES.middle, seatAlong, -seatBelow),
    seat = centred(seatAt),
    across = { left: DOOR.left + HAIRLINE, right: DOOR.right - HAIRLINE },
    rail = planePart({
      name: "cassette-door-rail",
      plane: TOP_PLANE,
      outline: { ...across, fromRear: DOOR.fromRear + HAIRLINE, toRear: DOOR_WINDOW.fromRear },
      thickness: DOOR_THICKNESS,
      material: DOOR_PLASTIC
    }),
    window = planePart({
      name: "cassette-window",
      plane: TOP_PLANE,
      outline: { ...across, ...DOOR_WINDOW },
      thickness: WINDOW_THICKNESS,
      material: WINDOW
    }),
    inlay = planePart({
      name: INLAY_PRINT,
      plane: TOP_PLANE,
      outline: { ...across, fromRear: DOOR_WINDOW.toRear, toRear: DOOR.toRear - HAIRLINE },
      thickness: DOOR_THICKNESS,
      material: INLAY_PLATE
    }),
    holderTop = WINDOW_THICKNESS + 2 * HAIRLINE,
    plate = planeBox(
      TOP_PLANE,
      grown(COMPARTMENT, -LINING - 2 * HAIRLINE),
      holderTop + HOLDER.thickness,
      -holderTop
    ),
    opening = planeBox(
      TOP_PLANE,
      { ...HOLDER, toRear: COMPARTMENT.toRear + OVERRUN },
      holderTop + HOLDER.thickness + OVERRUN,
      OVERRUN
    ),
    holder = plate.cut(opening),
    parts = [
      rail,
      window,
      { ...inlay, print: INLAY_PRINT },
      { name: "cassette-holder", shape: holder.translate(CENTRING), material: HOLDER_PLASTIC }
    ],
    hinged = parts.map(function (part) {
      const placed = Object.hasOwn(part, "place")

      if (placed) {
        return { ...part, place: subtracted(part.place, hinge) }
      }

      return { ...part, shape: part.shape.translate(toHinge) }
    })

  return {
    name: "cassette-door",
    place: hinge,
    parts: [
      ...hinged,
      { name: "cassette-seat", place: subtracted(seat, hinge), tilt: TOP_PLANE.fall, parts: [] }
    ]
  }
}

// The compartment's floor carries the spindles and the pad between them.
const DECK_FLOOR = -(COMPARTMENT.depth - HAIRLINE - LINING)

function spindleMiddles() {
  return [SPINDLES.middle - SPINDLES.pitch / 2, SPINDLES.middle + SPINDLES.pitch / 2]
}

function buildSpindles() {
  const along = alongFromRear(TOP_PLANE, SPINDLES.fromRear),
    cones = [],
    tips = []

  for (const middle of spindleMiddles()) {
    const shoulderAt = DECK_FLOOR + SPINDLE.shoulderHeight,
      base = drawCircle(SPINDLE.base / 2).sketchOnPlane("XY", DECK_FLOOR),
      shoulder = drawCircle(SPINDLE.shoulder / 2).sketchOnPlane("XY", shoulderAt),
      cone = base.loftWith(shoulder),
      shaftHeight = SPINDLE.height - SPINDLE.shoulderHeight + HAIRLINE,
      shaft = makeCylinder(SPINDLE.shaft / 2, shaftHeight, [0, 0, shoulderAt - HAIRLINE]),
      tip = makeCylinder(SPINDLE.tip / 2, SPINDLE.tipHeight, [
        0,
        0,
        DECK_FLOOR + SPINDLE.height - HAIRLINE
      ]),
      spindle = makeCompound([cone, shaft]).translate([middle, along, 0]),
      tipPlaced = tip.translate([middle, along, 0]),
      coneOnFloor = onPlane(TOP_PLANE, spindle),
      tipOnFloor = onPlane(TOP_PLANE, tipPlaced)

    cones.push(coneOnFloor)
    tips.push(tipOnFloor)
  }

  const pad = planeBox(TOP_PLANE, PAD, -DECK_FLOOR, DECK_FLOOR + PAD.thickness),
    coneShapes = makeCompound(cones),
    tipShapes = makeCompound(tips)

  return [
    { name: "spindles", shape: coneShapes.translate(CENTRING), material: INSIDE },
    { name: "deck-metal", shape: tipShapes.translate(CENTRING), material: DECK_METAL },
    { name: "pad", shape: pad.translate(CENTRING), material: PAD_FELT }
  ]
}

// The datacorder's keys share one print, each one's face reaching across the whole of it so that its own top lands on its own sixth.
const [DECK_TOP_WIDTH, DECK_TOP_DEPTH] = DECK_KEY.top,
  DECK_KEY_MARGIN = (DECK_KEY.pitch - DECK_TOP_WIDTH) / 2,
  DECK_KEY_DEPTH = DECK_KEY_WELL.toRear - DECK_KEY.clearance - DECK_KEY.topRear,
  DECK_KEY_TOP_MIDDLE = DECK_KEY.topRear + DECK_TOP_DEPTH / 2

// A key's side seen from its left: its rear upright under its top, its top, a sloped face down to its lip and the lip upright to its foot; its sides drawn in from its foot to its top. Its top's middle stands at its own origin.
function buildDeckKeyShape() {
  const { foot, lip } = DECK_KEY,
    height = KEYCAP.height,
    rear = DECK_TOP_DEPTH / 2,
    front = rear - DECK_KEY_DEPTH,
    side = draw([rear, -height])
      .lineTo([rear, 0])
      .lineTo([-rear, 0])
      .lineTo([front, lip - height])
      .lineTo([front, -height])
      .close(),
    prism = sketchAcross(side, -foot / 2, foot),
    taper = (foot - DECK_TOP_WIDTH) / (2 * height),
    span = DECK_KEY_DEPTH + 2 * OVERRUN,
    middle = (rear + front) / 2,
    below = drawRectangle(foot + 2 * taper * OVERRUN, span)
      .translate(0, middle)
      .sketchOnPlane("XY", -height - OVERRUN),
    above = drawRectangle(DECK_TOP_WIDTH - 2 * taper * OVERRUN, span)
      .translate(0, middle)
      .sketchOnPlane("XY", OVERRUN),
    sides = below.loftWith(above, { ruled: true })

  return prism.intersect(sides)
}

// Each key stands on its lever's rod, so that the page turns it there, its top as high as the bottom row's.
function buildDeckKeys() {
  const { pitch, first } = DECK_KEY,
    { behind, below } = DECK_KEY.rod,
    along = alongFromRear(TOP_PLANE, DECK_KEY_TOP_MIDDLE),
    cap = buildDeckKeyShape(),
    shape = cap.translate([0, -behind, below])

  return DECK_KEYS.map(function (key, index) {
    const middle = first + index * pitch,
      place = onPlaneAt(TOP_PLANE, middle, along + behind, KEYCAP.height - below),
      left = -DECK_TOP_WIDTH / 2 - index * pitch - DECK_KEY_MARGIN,
      face = {
        left,
        right: left + DECK_KEYS.length * pitch,
        front: -DECK_TOP_DEPTH / 2 - behind,
        rear: DECK_TOP_DEPTH / 2 - behind
      }

    return {
      name: key.name,
      shape,
      material: DECK_KEY_PLASTIC,
      face,
      tilt: TOP_PLANE.fall,
      place: centred(place),
      print: DECK_KEYS_PRINT
    }
  })
}

function plugSection(diameter, y) {
  return drawCircle(diameter / 2).sketchOnPlane("XZ", -y)
}

// A plug's moulded body and strain relief, standing so far back of its shoulder, ahead of which it enters its socket along y, its tail behind where the cable leaves it.
function plugMoulding({ body, length, reliefStart, relief }, cable, behind = 0) {
  const back = behind + length,
    moulding = makeCylinder(body / 2, length, [0, -back, 0], [0, 1, 0]),
    reliefFront = plugSection(reliefStart, -back),
    reliefEnd = plugSection(cable, -(back + relief)),
    strainRelief = reliefFront.loftWith(reliefEnd, { ruled: true })

  return moulding.fuse(strainRelief)
}

// A lead held in one of the case's sockets by a plug of its own, the anchor, whose shoulder stands where given, running from the anchor's tail, where its cable shows in the sheath given, to the plug the desk carries into the socket the lead names. Unlaid, it stands stowed inside the case.
function buildAnchoredLead({
  name,
  at,
  anchorTail,
  anchorParts,
  plugTail,
  plugParts,
  lead,
  sheath
}) {
  const anchor = `${name}-anchor`,
    [across, along, height] = at,
    showing = anchorTail + CABLE_SHOWING,
    cable = makeCylinder(lead.cable / 2, 2 * CABLE_SHOWING, [0, -showing, 0], [0, 1, 0]),
    tip = centred([across, along + showing, height]),
    stowed = centred([WIDTH / 2, DEPTH / 2, PARTING_REAR / 2])

  return [
    {
      name: anchor,
      place: centred(at),
      turn: 180,
      parts: [...anchorParts, { name: `${anchor}-cable`, shape: cable, ...sheath }]
    },
    { name: `${name}-tip`, place: tip, parts: [] },
    {
      name: `${name}-lead`,
      place: stowed,
      lead: {
        ...lead,
        tip: `${name}-tip`,
        tail: `${name}-plug-tail`,
        sheath: `${anchor}-cable`,
        anchor
      },
      parts: [...plugParts, { name: `${name}-plug-tail`, place: [0, -plugTail, 0], parts: [] }]
    }
  ]
}

// The aerial lead is held in the TV socket by a phono plug whose shell stands on the modulator's face about the ring, and runs to the television's aerial socket.
function buildAerialLead() {
  const phono = PHONO_PLUG,
    aerial = AERIAL_PLUG,
    cable = AERIAL_LEAD.cable,
    shoulder = behindBase(TV_SOCKET.root),
    phonoShell = makeCylinder(
      phono.shell / 2,
      phono.shellLength,
      [0, -phono.shellLength, 0],
      [0, 1, 0]
    ),
    phonoMoulding = plugMoulding(phono, cable, phono.shellLength),
    aerialShell = makeCylinder(aerial.shell / 2, aerial.shellLength, [0, 0, 0], [0, 1, 0]),
    aerialMoulding = plugMoulding(aerial, cable)

  return buildAnchoredLead({
    name: "tv",
    at: [TV_SOCKET.middle, shoulder, TV_SOCKET.height],
    anchorTail: phono.shellLength + phono.length + phono.relief,
    anchorParts: [
      { name: "tv-anchor-shell", shape: phonoShell, material: NICKEL },
      { name: "tv-anchor-plug", shape: phonoMoulding, material: LEAD_GREY }
    ],
    plugTail: aerial.length + aerial.relief,
    plugParts: [
      { name: "tv-plug", shape: aerialMoulding, material: LEAD_GREY },
      { name: "tv-shell", shape: aerialShell, material: NICKEL }
    ],
    lead: { ...AERIAL_LEAD, socket: "aerial-mouth", versions: STANDARD_VERSIONS },
    sheath: { material: LEAD_GREY }
  })
}

// The SOUND lead is held in SOUND by its jack plug, the body against the jack's face, and runs to the monitor's AUDIO IN.
function buildSoundLead() {
  const phono = PHONO_PLUG,
    { cable } = SOUND_LEAD,
    jackMoulding = plugMoulding(phono, cable),
    phonoShell = makeCylinder(phono.shell / 2, phono.shellLength, [0, 0, 0], [0, 1, 0]),
    phonoMoulding = plugMoulding(phono, cable),
    shoulder = behindBase(JACK.face)

  return buildAnchoredLead({
    name: "sound",
    at: [JACK.middle, shoulder, JACK.height],
    anchorTail: phono.length + phono.relief,
    anchorParts: [{ name: "sound-anchor-plug", shape: jackMoulding, material: LEAD_GREY }],
    plugTail: phono.length + phono.relief,
    plugParts: [
      { name: "sound-plug", shape: phonoMoulding, material: LEAD_GREY },
      { name: "sound-shell", shape: phonoShell, material: NICKEL }
    ],
    lead: { ...SOUND_LEAD, socket: "audio-in-mouth", versions: STANDARD_VERSIONS },
    sheath: { material: LEAD_GREY }
  })
}

// Rings stepping in and out along y behind the given distance, narrowing from one diameter to another: a ribbed relief or boot.
function ribbedBoot({ diameter, end, length, rings }, behind) {
  const steps = 2 * rings,
    step = length / steps,
    parts = []

  for (let index = 0; index < steps; index++) {
    const share = (index + 0.5) / steps,
      groove = index % 2 == 1,
      across = diameter + (end - diameter) * share,
      ring = groove ? across * RIB_DEPTH : across,
      back = behind + (index + 1) * step,
      section = makeCylinder(ring / 2, step, [0, -back, 0], [0, 1, 0])

    parts.push(section)
  }

  return makeCompound(parts)
}

// The SCART plug's face about its middle, upright: its full long side above, its narrower one, chamfered, below, and the end between them slanting, as the monitor's socket stands, seen from behind its slanted end on the left and its narrower side below [E], on three rears: https://bigbookofamigahardware.com/bboah/product.aspx?id=879, https://www.finn.no/422949656 and https://upload.wikimedia.org/wikipedia/commons/c/ce/Commodore1084_first_version_back.jpg
function scartFace({ across, chamfered, tall }) {
  const half = across / 2,
    inset = across - chamfered,
    up = tall / 2,
    down = -tall / 2

  return draw([-half, up])
    .lineTo([half, up])
    .lineTo([half, down])
    .lineTo([-half + inset, down])
    .close()
}

// A prism ahead along y from one distance to another, of the given face.
function prismAhead(face, from, to) {
  return face.sketchOnPlane("XZ", -to).extrude(to - from)
}

function hoodSection(across, thick, behind) {
  const outline = drawRoundedRectangle(across, thick, SCART_PLUG.hood.corner)

  return outline.sketchOnPlane("XZ", behind)
}

// The RGB to SCART lead is held in the RGB socket by its DIN plug, its moulding against the base's face, and runs to the monitor's Euroconnector.
function buildRgbLead() {
  const din = DIN_PLUG,
    dinShell = makeCylinder(din.shell / 2, din.shellLength, [0, 0, 0], [0, 1, 0]),
    dinMoulding = makeCylinder(din.moulding / 2, din.length, [0, -din.length, 0], [0, 1, 0]),
    dinRelief = ribbedBoot(din.relief, din.length),
    { shell, insert, hood, boot } = SCART_PLUG,
    slant = (insert.across - insert.chamfered) * (shell.tall / insert.tall),
    shellFace = scartFace({
      across: shell.across,
      chamfered: shell.across - slant,
      tall: shell.tall
    }),
    // A sketch is destroyed by the extrusion it feeds, so the insert's outline is drawn again for the cavity.
    insertFace = scartFace(insert),
    cavityFace = scartFace(insert),
    shellSolid = prismAhead(shellFace, 0, shell.ahead),
    cavity = prismAhead(cavityFace, shell.ahead - insert.sunk - HAIRLINE, shell.ahead + OVERRUN),
    scartShell = shellSolid.cut(cavity),
    scartInsert = prismAhead(insertFace, 0, shell.ahead - insert.sunk),
    hoodFront = hoodSection(hood.across, hood.thick, 0),
    hoodBack = hoodSection(hood.endAcross, hood.endThick, hood.length),
    scartHood = hoodFront.loftWith(hoodBack, { ruled: true }),
    scartBoot = ribbedBoot(boot, hood.length),
    shoulder = behindBase(0)

  return buildAnchoredLead({
    name: "rgb",
    at: [DIN_SOCKET.middle, shoulder, DIN_SOCKET.height],
    anchorTail: din.length + din.relief.length,
    anchorParts: [
      { name: "rgb-anchor-shell", shape: dinShell, material: NICKEL },
      { name: "rgb-anchor-plug", shape: dinMoulding, material: DIN_MOULDING },
      { name: "rgb-anchor-relief", shape: dinRelief, material: DIN_MOULDING }
    ],
    plugTail: hood.length + boot.length,
    plugParts: [
      { name: "rgb-plug", shape: scartHood, material: SCART_MOULDING },
      { name: "rgb-boot", shape: scartBoot, material: SCART_MOULDING },
      { name: "rgb-shell", shape: scartShell, material: NICKEL },
      { name: "rgb-insert", shape: scartInsert, material: SCART_INSERT }
    ],
    lead: { ...RGB_LEAD, socket: "euro-connector-mouth" },
    sheath: { material: RGB_CABLE }
  })
}

// Where a plug's shoulder stands in a socket, by the name the desk joins it by: the adaptor's plug's face, its barrel home in the power jack, standing as far out of the jack's face as its barrel outreaches the jack's mating depth; and a joystick plug's flange against JOYSTICK 1's shell's front, its D reaching into the shell as far as the shell stands out of the socket's body, about the pins, its way out of the left end.
function socketMouths() {
  const { middle, foot, axis, mating, setBack } = POWER_SOCKET,
    out = DC_PLUG_BARREL - mating,
    shoulder = behindBase(setBack - out),
    power = centred([middle, shoulder, foot + axis]),
    { joystick1 } = JOYSTICKS,
    front = shellFront(joystick1),
    across = fromRear(joystick1.middle),
    joystickAt = centred([front, across, joystick1.pins])

  return [
    { name: "9v-dc-mouth", place: power, turn: 180, parts: [] },
    { name: "joystick-1-mouth", place: joystickAt, turn: -90, parts: [] }
  ]
}

function fontSize(capHeight) {
  return capHeight / HEROS_CAP_HEIGHT
}

function escapeXml(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
}

function svgOpen(width, height) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
}

function drawGround(width, height, colour) {
  return `<rect width="${width}" height="${height}" fill="${colour}"/>`
}

function textElement(text, { size, italic, letters }, placing) {
  const escaped = escapeXml(text),
    style = italic ? "italic" : "normal"

  return `<text font-family="${HEROS}" font-weight="700" font-style="${style}" font-size="${size}" letter-spacing="${letters}"${placing}>${escaped}</text>`
}

// Where a text set in Heros Bold or Bold Italic inks, about its origin on its baseline.
function inkOf(text, style) {
  const element = textElement(text, style, ""),
    svg = `<svg xmlns="http://www.w3.org/2000/svg">${element}</svg>`,
    fontFiles = [HEROS_BOLD, HEROS_BOLD_ITALIC],
    setting = new Resvg(svg, { font: { loadSystemFonts: false, fontFiles } }),
    box = setting.getBBox()

  return { left: box.x, right: box.x + box.width, top: box.y, bottom: box.y + box.height }
}

// A text set from its capitals' height on a baseline, the left or right edge or the middle of its ink at x, squeezed or stretched to a given width and turned about that point.
function drawText(
  text,
  {
    left: x,
    baseline,
    capHeight,
    ink,
    italic = false,
    tracking = 0,
    width = null,
    anchor = "start",
    turn = 0
  }
) {
  const size = fontSize(capHeight),
    style = { size, italic, letters: tracking * size },
    inked = inkOf(text, style),
    scale = width ? width / (inked.right - inked.left) : 1,
    anchors = { start: inked.left, middle: (inked.left + inked.right) / 2, end: inked.right },
    origin = anchors[anchor]

  return textElement(
    text,
    style,
    ` transform="translate(${x} ${baseline}) rotate(${turn}) scale(${scale} 1) translate(${-origin} 0)" fill="${ink}"`
  )
}

// A text stretched to fill an ink box measured on a photograph, optionally edged and laid over what lies beneath it.
function drawFitted(text, { left, right, top, bottom }, { ink, italic, edge = null, opacity = 1 }) {
  const size = 10,
    style = { size, italic, letters: 0 },
    inked = inkOf(text, style),
    across = (right - left) / (inked.right - inked.left),
    up = (bottom - top) / (inked.bottom - inked.top),
    stroke = edge ? ` stroke="${edge.ink}" stroke-width="${(2 * edge.width) / (across + up)}"` : ""

  return textElement(
    text,
    style,
    ` transform="translate(${left} ${top}) scale(${across} ${up}) translate(${-inked.left} ${-inked.top})" fill="${ink}" fill-opacity="${opacity}"${stroke}`
  )
}

function drawRectangleSvg({ left, right, top, bottom }, fill) {
  return `<rect x="${left}" y="${top}" width="${right - left}" height="${bottom - top}" fill="${fill}"/>`
}

function drawPolyline(points, ink, stroke) {
  const listed = points.map(([x, y]) => `${x},${y}`)

  return `<polyline points="${listed.join(" ")}" fill="none" stroke="${ink}" stroke-width="${stroke}"/>`
}

// An open chevron about its middle, pointing the way given, its span across that way and its length along its arms' ends.
function drawChevron(way, [x, y], { span, length, stroke }, ink) {
  const half = span / 2,
    reach = length / 2,
    ways = {
      left: [
        [x + half, y - reach],
        [x - half, y],
        [x + half, y + reach]
      ],
      right: [
        [x - half, y - reach],
        [x + half, y],
        [x - half, y + reach]
      ],
      up: [
        [x - reach, y + half],
        [x, y - half],
        [x + reach, y + half]
      ],
      down: [
        [x - reach, y - half],
        [x, y + half],
        [x + reach, y - half]
      ]
    }

  return drawPolyline(ways[way], ink, stroke)
}

function drawSlashedZero(place) {
  const style = { size: fontSize(place.capHeight), italic: true, letters: 0 },
    inked = inkOf("0", style),
    width = inked.right - inked.left,
    zero = drawText("0", { ...place, ink: INKS.white, italic: true }),
    foot = [place.left - SLASH.below, place.baseline + SLASH.below],
    head = [place.left + width + SLASH.below, place.baseline - place.capHeight - SLASH.above]

  return zero + drawPolyline([foot, head], INKS.white, SLASH.stroke)
}

function drawUnderscore() {
  const { left, baseline } = LEGEND.symbol,
    middle = baseline - UNDERSCORE.rise,
    bar = {
      left,
      right: left + UNDERSCORE.width,
      top: middle - UNDERSCORE.thickness / 2,
      bottom: middle + UNDERSCORE.thickness / 2
    }

  return drawRectangleSvg(bar, INKS.white)
}

// ENTER's word, and its hook running on from it at its mid-height and rising at its end.
function drawEnter(word) {
  const place = LEGEND.enter,
    style = {
      size: fontSize(place.capHeight),
      italic: true,
      letters: WORD_TRACKING * fontSize(place.capHeight)
    },
    inked = inkOf(word, style),
    start = place.left + inked.right - inked.left + HOOK.gap,
    level = place.baseline - place.capHeight / 2,
    end = start + HOOK.run,
    hook = [
      [start, level],
      [end, level],
      [end, level - HOOK.rise]
    ],
    text = drawText(word, { ...place, ink: INKS.white, italic: true, tracking: WORD_TRACKING })

  return text + drawPolyline(hook, INKS.white, HOOK.stroke)
}

function drawWord(word, place) {
  return drawText(word, { ...place, ink: INKS.white, italic: true, tracking: WORD_TRACKING })
}

function drawCharacter(character, place) {
  return drawText(character, { ...place, ink: INKS.white, italic: true })
}

// A key's legends, each kind drawn where it is given, about its top's rear left corner.
function drawKeyLegend(legend, face) {
  const slashed = legend.digit == "0",
    middle = [(face.right - face.left) / 2, (face.rear - face.front) / 2],
    [upper, lower] = legend.lines ?? [],
    digit = slashed
      ? drawSlashedZero(LEGEND.character)
      : legend.digit && drawCharacter(legend.digit, LEGEND.character)

  return [
    legend.character && drawCharacter(legend.character, LEGEND.character),
    digit,
    legend.symbol && drawCharacter(legend.symbol, LEGEND.symbol),
    legend.underscore && drawUnderscore(),
    legend.shifted && drawWord(legend.shifted, LEGEND.shifted),
    legend.word && drawWord(legend.word, LEGEND.word),
    upper && drawWord(upper, LEGEND.upperLine),
    lower && drawWord(lower, LEGEND.word),
    legend.large && drawWord(legend.large, LEGEND.large),
    legend.enter && drawEnter(legend.enter),
    legend.chevron && drawChevron(legend.chevron, middle, CHEVRON, INKS.white),
    legend.mark && drawCharacter(legend.mark, LEGEND.mark),
    legend.comma && drawCharacter(legend.comma, LEGEND.comma)
  ]
    .filter(Boolean)
    .join("")
}

function drawLegends(laid, language) {
  const drawn = [svgOpen(LEGEND_ATLAS_WIDTH, LEGEND_ATLAS_DEPTH)]

  for (const key of laid) {
    const [x, y] = key.printedAt,
      legend = key[language] ?? key.en,
      lettering = drawKeyLegend(legend, key.face)

    drawn.push(`<g transform="translate(${x} ${y})">${lettering}</g>`)
  }

  drawn.push("</svg>")

  return drawn.join("\n")
}

// The end's words run with the parting line, falling toward the front, each from where its ink starts, standing on its baseline so far above that line.
function drawEndWords(words) {
  const width = END_FRAME.front - END_FRAME.rear,
    height = END_FRAME.top - END_FRAME.bottom,
    drawn = [svgOpen(width, height), drawGround(width, height, CASE.colour)]

  for (const { word, rear, above, width: inkWidth = null } of words) {
    const baseline = partingBehind(rear) + above,
      text = drawText(word, {
        left: rear - END_FRAME.rear,
        baseline: END_FRAME.top - baseline,
        capHeight: END_CAP_HEIGHT,
        ink: INKS.white,
        width: inkWidth,
        turn: PARTING_PLANE.fall
      })

    drawn.push(text)
  }

  drawn.push("</svg>")

  return drawn.join("\n")
}

function drawRearWords(words) {
  const { left, right, bottom, top, capHeight, above } = REAR_LETTERING,
    width = right - left,
    height = top - bottom,
    drawn = [svgOpen(width, height), drawGround(width, height, CASE.colour)]

  for (const { word, middle, line = 0 } of words) {
    const text = drawText(word, {
      left: right - middle,
      baseline: top - above[line],
      capHeight,
      ink: INKS.white,
      anchor: "middle"
    })

    drawn.push(text)
  }

  drawn.push("</svg>")

  return drawn.join("\n")
}

// A print's frame over an outline measured from the rear, and a box measured likewise within it.
function frameOf({ left, right, fromRear: rearDistance, toRear }) {
  return { width: right - left, depth: toRear - rearDistance }
}

function boxWithin(box, outline) {
  return {
    left: box.left - outline.left,
    right: box.right - outline.left,
    top: box.fromRear - outline.fromRear,
    bottom: box.toRear - outline.fromRear
  }
}

// The logotype's blocks are drawn red on the case, edged and parted in the light of their raised sides.
function drawSinclair() {
  const { width, depth } = frameOf(SINCLAIR_OUTLINE),
    scale = SINCLAIR.width / SINCLAIR_MARK.width,
    placing = {
      x: SINCLAIR.left - SINCLAIR_OUTLINE.left,
      y: SINCLAIR.foot - SINCLAIR_MARK.height * scale - SINCLAIR_OUTLINE.fromRear,
      scale,
      below: PRINT_MARGIN
    },
    inks = { face: INKS.sinclair, gap: INKS.metal, ground: CASE.colour },
    mark = drawSinclairMark(placing, inks)

  return [svgOpen(width, depth), drawGround(width, depth, CASE.colour), ...mark, "</svg>"].join(
    "\n"
  )
}

function drawCapacity() {
  const { width, depth } = frameOf(CAPACITY_OUTLINE),
    { text } = BADGE_WORDS.capacity,
    box = boxWithin(BADGE_WORDS.capacity, CAPACITY_OUTLINE),
    word = drawFitted(text, box, {
      ink: INKS.capacity,
      italic: true,
      edge: { ink: INKS.metal, width: LETTER_EDGE }
    })

  return [svgOpen(width, depth), drawGround(width, depth, CASE.colour), word, "</svg>"].join("\n")
}

function drawModelName() {
  const { width, depth } = frameOf(NAME_OUTLINE),
    { name, plus, two } = BADGE_WORDS,
    words = [name, plus, two].map(function (badge) {
      const box = boxWithin(badge, NAME_OUTLINE)

      return drawFitted(badge.text, box, { ink: INKS.metal, italic: true })
    })

  return [svgOpen(width, depth), drawGround(width, depth, CASE.colour), ...words, "</svg>"].join(
    "\n"
  )
}

// The inlay's panel on the door's frame, and the rainbow across its foot, its letters the stripes darkened.
function drawInlay() {
  const outline = {
      left: DOOR.left + HAIRLINE,
      right: DOOR.right - HAIRLINE,
      fromRear: DOOR_WINDOW.toRear,
      toRear: DOOR.toRear - HAIRLINE
    },
    { width, depth } = frameOf(outline),
    panel = boxWithin(INLAY, outline),
    band = boxWithin(RAINBOW, outline),
    height = band.bottom - band.top,
    parts = [0, ...RAINBOW_PARTS, 1],
    stripes = INKS.rainbow.map(function (ink, index) {
      const stripe = {
        ...band,
        top: band.top + parts[index] * height,
        bottom: band.top + parts[index + 1] * height
      }

      return drawRectangleSvg(stripe, ink)
    }),
    letters = drawFitted(RAINBOW_LETTERS.word, band, {
      ink: "#000000",
      italic: true,
      opacity: RAINBOW_LETTERS.darkening
    })

  return [
    svgOpen(width, depth),
    drawGround(width, depth, DOOR_PLASTIC.colour),
    drawRectangleSvg(panel, INKS.inlay),
    ...stripes,
    letters,
    "</svg>"
  ].join("\n")
}

// The keys' symbols, each about its top's middle.
function drawRecordDot([x, y]) {
  return `<circle cx="${x}" cy="${y}" r="${DECK_SYMBOL.dot / 2}" fill="${INKS.record}"/>`
}

function drawPlaySymbol(middle) {
  return drawChevron("right", middle, DECK_SYMBOL.chevron, INKS.symbol)
}

function drawChevronPair(way, [x, y]) {
  const { chevron } = DECK_SYMBOL,
    pair = chevron.apart / 2,
    behind = drawChevron(way, [x - pair, y], chevron, INKS.symbol),
    ahead = drawChevron(way, [x + pair, y], chevron, INKS.symbol)

  return behind + ahead
}

function drawRewindSymbol(middle) {
  return drawChevronPair("left", middle)
}

function drawFastForwardSymbol(middle) {
  return drawChevronPair("right", middle)
}

// A roof over a bar, the two centred together.
function drawEjectSymbol([x, y]) {
  const { chevron, eject } = DECK_SYMBOL,
    [barWidth, barHeight] = eject.bar,
    whole = eject.rise + eject.gap + barHeight,
    top = y - whole / 2,
    roofShape = { span: eject.rise, length: eject.span, stroke: chevron.stroke },
    roof = drawChevron("up", [x, top + eject.rise / 2], roofShape, INKS.symbol),
    barTop = top + eject.rise + eject.gap,
    bar = {
      left: x - barWidth / 2,
      right: x + barWidth / 2,
      top: barTop,
      bottom: barTop + barHeight
    }

  return roof + drawRectangleSvg(bar, INKS.symbol)
}

function drawPauseSymbol([x, y]) {
  const { pause } = DECK_SYMBOL,
    bars = [-1, 1].map(function (side) {
      const middle = x + (side * pause.apart) / 2,
        bar = {
          left: middle - pause.width / 2,
          right: middle + pause.width / 2,
          top: y - pause.height / 2,
          bottom: y + pause.height / 2
        }

      return drawRectangleSvg(bar, INKS.symbol)
    })

  return bars.join("")
}

const DECK_SYMBOL_DRAWINGS = {
  record: drawRecordDot,
  play: drawPlaySymbol,
  rewind: drawRewindSymbol,
  "fast-forward": drawFastForwardSymbol,
  eject: drawEjectSymbol,
  pause: drawPauseSymbol
}

function drawDeckKeys() {
  const { pitch } = DECK_KEY,
    width = DECK_KEYS.length * pitch,
    drawn = [
      svgOpen(width, DECK_TOP_DEPTH),
      drawGround(width, DECK_TOP_DEPTH, DECK_KEY_PLASTIC.colour)
    ]

  for (const [index, key] of DECK_KEYS.entries()) {
    const middle = [index * pitch + pitch / 2, DECK_TOP_DEPTH / 2],
      drawSymbol = DECK_SYMBOL_DRAWINGS[key.symbol],
      symbol = drawSymbol(middle)

    drawn.push(symbol)
  }

  drawn.push("</svg>")

  return drawn.join("\n")
}

function drawBoard() {
  const width = BOARD_PLAN.right - BOARD_PLAN.left,
    depth = BOARD_PLAN.rear - BOARD_PLAN.front,
    first = BOARD.keyGap - FINGERS.polarising * FINGERS.pitch,
    fingers = []

  for (let index = 0; index < FINGERS.count; index++) {
    const middle = first + index * FINGERS.pitch - BOARD_PLAN.left,
      fingered = index != FINGERS.polarising

    if (fingered) {
      const finger = drawRectangleSvg(
        {
          left: middle - FINGERS.width / 2,
          right: middle + FINGERS.width / 2,
          top: 0,
          bottom: FINGERS.length
        },
        INKS.finger
      )

      fingers.push(finger)
    }
  }

  return [
    svgOpen(width, depth),
    drawGround(width, depth, BOARD_PLATE.colour),
    ...fingers,
    "</svg>"
  ].join("\n")
}

export function buildSpectrumPlus2() {
  const laid = KEYS.map(layKey),
    enter = layEnterKey(),
    lettered = [...laid, enter],
    badges = buildBadges(),
    endPlates = buildEndPlates(),
    rearPlate = buildRearPlate(),
    cuts = [
      buildCombSlots(),
      buildCombRoom(),
      buildGrooves(),
      buildKeyWell(),
      buildDoorRecess(),
      buildCompartment(),
      buildDeckKeyWell(),
      buildAzimuthHole(),
      buildLampOpening(),
      buildBadgeGrooves(),
      ...badges.rooms,
      endPlates.rooms,
      rearPlate.room
    ],
    topCase = buildTopCase(cuts),
    printedIn = (languages, name, pixels, drawFor) =>
      languages.map(language => ({ name, language, svg: drawFor(language), pixels })),
    [language] = LANGUAGES,
    prints = [
      ...printedIn(KEYBOARD_LANGUAGES, LEGENDS_PRINT, LEGEND_PIXELS, each =>
        drawLegends(lettered, each)
      ),
      ...printedIn(LANGUAGES, END_PRINT, WORD_PIXELS, each => drawEndWords(END_WORDS[each])),
      ...printedIn(LANGUAGES, REAR_PRINT, REAR_PIXELS, each => drawRearWords(REAR_WORDS[each])),
      { name: SINCLAIR_PRINT, language, svg: drawSinclair(), pixels: WORD_PIXELS },
      { name: CAPACITY_PRINT, language, svg: drawCapacity(), pixels: WORD_PIXELS },
      { name: NAME_PRINT, language, svg: drawModelName(), pixels: WORD_PIXELS },
      { name: INLAY_PRINT, language, svg: drawInlay(), pixels: WORD_PIXELS },
      { name: DECK_KEYS_PRINT, language, svg: drawDeckKeys(), pixels: WORD_PIXELS },
      { name: BOARD_PRINT, language, svg: drawBoard(), pixels: BOARD_PIXELS }
    ]

  return {
    tessellation: TESSELLATION,
    parts: [
      { name: "top-case", shape: topCase.translate(CENTRING), material: CASE },
      buildBase(),
      buildFeet(),
      buildInside(),
      ...buildKeys(laid, enter),
      ...badges.parts,
      buildLamp(),
      {
        name: END_PRINT,
        shape: endPlates.plates.translate(CENTRING),
        material: END_PLATE,
        mapping: endMapping,
        print: END_PRINT
      },
      {
        name: REAR_PRINT,
        shape: rearPlate.plate.translate(CENTRING),
        material: REAR_PLATE,
        mapping: rearMapping,
        print: REAR_PRINT
      },
      buildDoor(),
      buildCompartmentLining(),
      ...buildSpindles(),
      ...buildDeckKeys(),
      ...buildSockets(),
      ...buildRearMetal(),
      buildBoard(),
      ...buildJoysticks(),
      buildResetKnob(),
      ...socketMouths(),
      ...buildAerialLead(),
      ...buildRgbLead(),
      ...buildSoundLead()
    ],
    prints
  }
}
