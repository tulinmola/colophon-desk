import {
  draw,
  drawRectangle,
  drawRoundedRectangle,
  makeBox,
  makeCompound,
  makeCylinder,
  makeSphere
} from "replicad"

// x runs from the left side, y back from the lower edge of the face and z up from the desk, in millimetres.

// Philips' CM8833 colour monitor in its first version: a front moulding, the "Cabinet" 4822 430 70433, a "Rear cover" 4822 432 92046, a "Foot" 4822 462 10269 under them, and the "Picture tube … M34EAQ10X" [A], service manual pp. 0–1: https://archive.org/download/philipscm8833sm/philipscm8833sm.pdf. That manual has no exploded view and no dimensioned drawing, and no unit was measured.
// The front is read on the user manual's drawing and on photographs of four units, the sides and the rear on two of them and on a Commodore 1084 of the first version, whose rear cover, its vents, housing, label's place, sockets' strip and grilles, is this one's [E]: https://www.finn.no/422949656, https://bigbookofamigahardware.com/bboah/product.aspx?id=879, https://novahollandia.nl/?p=4103, https://repairbas.file-hunter.com/new-doc/english_BAS%2309_CM8833.pdf, and the 1084's https://upload.wikimedia.org/wikipedia/commons/d/d2/Commodore1084_first_version_side.jpg and https://upload.wikimedia.org/wikipedia/commons/c/ce/Commodore1084_first_version_back.jpg

// "323 H × 350 W × 381 D mm, 11 kg" [A], user manual: https://archive.org/download/philips-cm-8833-user-manual/Philips%20CM8833%20User%20Manual.pdf
const WIDTH = 350,
  HEIGHT = 323,
  DEPTH = 381

const RADIANS = Math.PI / 180

// The face is flush with the sides, a seam and nothing proud [E]. It leans back: the front moulding reads 35 to 45 deep at its top and 54 to 59 at the face's lower edge on FINN's two sides, 4.0° and 2.7°, and BBoAH's left side leans the same way [E]; the mean is taken. The moulding reads about 48 deep, 45 to 52, which is taken at the face's mid-height.
// The top falls about 9 from the seam to the face, where the user manual's drawing makes it 6.6, and the underside rises about 20 from the seam to the face's lower edge, both on FINN's side [E]. Behind that the sides end about 7.5 above the desk: 7.4 on the 1084's rear at 3.77 pixels to the millimetre, 9 on the user manual's drawing [E].
const FACE_LEAN = 3.3,
  FRONT_DEPTH = 48,
  TOP_FALL = 9,
  UNDERSIDE_RISE = 20,
  UNDERSIDE = 7.5

const LEAN = FACE_LEAN * RADIANS,
  FACE_TOP = HEIGHT - TOP_FALL,
  FACE_BOTTOM = UNDERSIDE + UNDERSIDE_RISE,
  FACE_REACH = (FACE_TOP - FACE_BOTTOM) * Math.tan(LEAN),
  SEAM = FRONT_DEPTH + FACE_REACH / 2

// No view measures how the mouldings' edges are rounded: 3 is taken along the face's edges, 4 at the front's upright corners and where the rear cover turns, and 6 where the long slope meets the top of the back; the back's upright corners, where notches are cut, are taken square. The seam is a groove whose width and depth no view shows: 0.8 and 0.6 are taken.
const EDGE_RADIUS = 3,
  CORNER_RADIUS = 4,
  SLOPE_RADIUS = 6,
  SEAM_GROOVE = { width: 0.8, depth: 0.6 }

// The rear cover's side, rectified on the 1084's side photograph from the vanishing point of a grille slat and the base edge, the camera's 19 mm lens and the height, behind the seam and up from the desk: the top falls about 5° to 313 at 107, a riser drops to 294 at 120, a slope of about 22° runs to 229 at 276, and the back stands upright at 287, ±15 [E]. On the same photograph a chamfer about 10 up and 25 forward takes the back's foot [E], weak.
const RISER_TOP = [SEAM + 107, 313],
  RISER_FOOT = [SEAM + 120, 294],
  SLOPE_END = [SEAM + 276, 229],
  BACK = SEAM + 287,
  BACK_CHAMFER = { up: 10, run: 25 }

// The rear housing stands out of the back over the tube's neck, its sides tapered and louvred [E]. Seen from behind on BBoAH's rear, scaled on Philips' 350, its outline reads about 194 across and 165 tall, a reading made as of its back panel [E]; but its sides taper, so the outline seen from behind is its foot, where it leaves the back, and the 1084's rear seen square-on agrees, 195 across from 64 to 225 up [E]. The foot is taken 194 across from 60 to 225 up, and the housing reaches Philips' 381 behind the face, 38 out of the back.
// Inside the louvred sides its flat back reads 160 across, from 69 to 192 up, on the 1084's rear [E], weak: the camera stood nearer it than the foot. How its corners are rounded is not read: 4 at its foot and 8 at its back are taken.
const HOUSING_FOOT = { width: 194, bottom: 60, top: 225, radius: 4 },
  HOUSING_BACK = { width: 160, bottom: 69, top: 192, radius: 8 }

// The vents' counts are exact and their sizes ±10%, on the 1084's rear at 3.77 pixels to the millimetre [E]: 56 across the riser, the row behind the front moulding, about 311 wide; 55 across the long slope, about 298 wide, from 0.55 of its length to its foot, each slot about 2.4 across on a pitch of about 5.5; on the housing 25 across its top from a quarter of the way back along it, 26 across its bottom and 16 up each side from 87 to 176 and from 0.15 of the way back, on a pitch of about 5.6. How far the bottom's run under the housing is not seen, and 20 is taken.
// Two dark notches open the riser's top near its ends, about 21 across, their middles 40.5 and 309.5 across and 13 down it [E]. How deep the slots and the notches run is not read: 4 and 12 are taken, and behind them is the dark of the inside; each notch is cut from 3 above the riser's edge, through its rounding, a choice of drawing. Each slot is drawn 1.5 short of the edges and turns of the face it opens, a choice of drawing.
const RISER_VENTS = { count: 56, span: 311, width: 2.4 },
  SLOPE_VENTS = { count: 55, span: 298, width: 2.4, from: 0.55 },
  HOUSING_VENTS = {
    top: 25,
    bottom: 26,
    sides: 16,
    sideMiddle: 131.5,
    pitch: 5.6,
    width: 2.4,
    topFrom: 0.25,
    sideFrom: 0.15,
    bottomReach: 20
  },
  VENT_DEPTH = 4,
  SLOT_MARGIN = 1.5,
  HANDHOLDS = { middles: [40.5, 309.5], width: 21, drop: 13, depth: 12, opening: 3 }

// Each back corner carries 14 notches from 90 to 172 up [E], the 1084's rear and side; how far each runs into the back and along the side is not read, and 4 and 8 are taken, as is each notch's 2.6.
// Both sides carry a grille low at the rear, from 155 to 279 behind the seam and 91 to 155 up, about 12 slots on a pitch of 4.8 [E], before the speakers, "Speaker (2x) 3 inch" [A], service manual p. 14. Each slot is taken as half its pitch.
const CORNER_NOTCHES = { count: 14, bottom: 90, top: 172, height: 2.6, into: 4, along: 8 },
  SIDE_GRILLE = { from: SEAM + 155, to: SEAM + 279, count: 12, pitch: 4.8, middle: 123 }

// The 3.5 mm headphone socket stands in the left side only [A], user manual, in its grille, 245 behind the seam and 96 up [E]. Its ring is 8 across, standing 1 proud: a guess.
const PHONES = { behind: SEAM + 245, height: 96, ring: 8, bore: 3.5, standing: 1 }

// The sockets stand on a strip let into the foot of the back, open below, 18 in from either side and 48 tall from the cabinet's foot [E]. How deep it runs is read from how far its walls show on the 1084's rear, about 30, that camera standing about 790 behind it by its lens and Philips' 350 [E], weak.
const SOCKET_STRIP = { inset: 18, height: 48, depth: 30 }

const SOCKET_FACE = BACK - SOCKET_STRIP.depth,
  SOCKET_TOP = UNDERSIDE + SOCKET_STRIP.height

// Seen from behind, the sockets stand from the left at STATUS 67, CVBS IN 80, AUDIO IN 96, TTL RGB 119, the Euroconnector 186.5, VCR 230, V. HEIGHT 249, V. CENTERING 267 and H. WIDTH 304 [E], on BBoAH's rear scaled on Philips' 350, where FINN's reads TTL RGB 121, the Euroconnector 186.2 and H. WIDTH 297 [E]; BBoAH's are taken and the disagreements stand. Up from the desk they read 21.7 at the switches, 25.5 at the phono sockets, 26.4 at the DIN and 27.2 at the presets, on novahollandia's low view of the rear, which makes the Euroconnector 24.4 where BBoAH's makes it 26; the latter is taken for it and the disagreement stands.
// How far each stands out of the strip, and the switches' and presets' sizes beyond what that view shows, are guesses: the switches 7.5 by 8.5 and 3 out, the phono sockets' sleeves 8 across about a bore of 4 and 6 out, under the shell of a phono plug, a third of an inch across [C]: https://en.wikipedia.org/wiki/RCA_connector, the DIN's ring 15 across and 3 out, the floors of both halfway out, and the presets 10 across and 4 out, with a slot 1 wide and 1.5 deep.
const SWITCHES = { places: [67, 230], height: 21.7, width: 7.5, tall: 8.5, standing: 3 },
  PHONO_SOCKETS = {
    places: { cvbsIn: 80, audioIn: 96 },
    height: 25.5,
    sleeve: 8,
    bore: 4,
    standing: 6
  },
  DIN_SOCKET = { place: 119, height: 26.4, ring: 15, wall: 0.8, standing: 3 },
  PRESETS = {
    places: [249, 267, 304],
    height: 27.2,
    diameter: 10,
    standing: 4,
    slot: { width: 1, depth: 1.5 }
  }

// "Scart (euro) socket 21-pole" [A], service manual. Its middle stands 186.5 from the left seen from behind, 186.2 on FINN's rear, and 26 up, its long axis across; seen from behind its slanted end is on the left and its narrower long side below [E], on BBoAH's rear, FINN's and the 1084's.
// It sits in a raised frame that reads 53 to 58 across on FINN's, BBoAH's and novahollandia's rears, where another reading of BBoAH's alone, scaled on Philips' 350, makes it about 50 by 19.5 [E]: 55 is taken, and 21 tall, which the plug drawn in tools/models/spectrumplus2.js needs. That plug's shell is 43.4 across its full long side and 17.5 tall, its end slanting 2.3 over the insert's 15 [A]: https://static.chipdip.ru/lib/621/DOC041621319.pdf. The opening is that shell grown 0.3 all round; how far the frame stands, its corners and how deep the opening runs are not read: 1, 2 and 14 are taken, the shell reaching 13 into it.
const EURO_CONNECTOR = {
  middle: WIDTH - 186.5,
  height: 26,
  frame: { across: 55, tall: 21, radius: 2, standing: 1 },
  shell: { across: 43.4, tall: 17.5 },
  slant: 2.3 / 15,
  clearance: 0.3,
  depth: 14,
  lining: 0.5
}

// A lead into the Euroconnector from in front comes round the monitor's left side, the nearer to the socket, passing 10 clear of its front left corner and of the back's left corner on the desk, and one into AUDIO IN comes the same way beside it: a drawing choice.
const AROUND = 10

// The tube's face: "Useful screen dimensions diagonal min. 335,4 mm", 280.8 by 210.6, its long edges arcs of 2773 and its short edges of 2299, met by corners of 11.6 "Co-ordinates for radius R = 11,6 mm … x = 126,98 mm … y = 90,76 mm" [A], Philips data handbook T8, 1986, M34EAQ00X/10X, notes and Fig. 5: https://ftp.mirrorservice.org/sites/www.bitsavers.org/components/philips/_dataBooks/1986_T08_Philips_Colour_TV_Picture_Tubes_and_Colour_Data_Graphic_Display_Tube_Assemblies.pdf
// The opening is that useful screen: it reads 280 across on the user manual's drawing and on RepairBAS's photograph, and 210 to 219 tall on photographs, 202 on the drawing [E], the moulding cropping the tube where its screen is usable.
const SCREEN = {
  halfWidth: 140.4,
  halfHeight: 105.3,
  long: 2773,
  short: 2299,
  corner: 11.6,
  cornerMiddle: [126.98, 90.76]
}

// The same sheet's Fig. 4a draws the face's contour along the long axis with "R 640" pointed at it near the middle and "R 530" pointed at it toward the edge, the latter's centre "9,2" off the axis. Read so, the face is an arc of 640 at its middle running tangent into arcs of 530 whose centres stand 9.2 off the axis, 110 nearer the face than its own, which meet it 53.5 out: a centre 9.2 off the axis means nothing for a single radius, and is exactly where a tangent compound arc needs it. Only that section is drawn, so the face is taken as the same contour turned about the axis.
// It falls 9.2 behind its apex at the middle of the opening's long edges, 16.9 at its short ones and 24.6 at its corners. The tube is "dark glass", its 10X suffix a "high gloss screen" [A], the same sheet.
const FACE = { middle: 640, edge: 530, offAxis: 9.2 }

const EDGE_CENTRE_RISE = Math.sqrt((FACE.middle - FACE.edge) ** 2 - FACE.offAxis ** 2),
  BLEND = (FACE.offAxis * FACE.middle) / (FACE.middle - FACE.edge)

// How far the face falls behind its apex at a distance from its axis.
function sagitta(across) {
  const middle = across <= BLEND

  if (middle) {
    return FACE.middle - Math.sqrt(FACE.middle ** 2 - across ** 2)
  }

  return FACE.middle - EDGE_CENTRE_RISE - Math.sqrt(FACE.edge ** 2 - (across - FACE.offAxis) ** 2)
}

// Round the opening a sloped surround falls from the face toward the glass, about 6 wide [A], read on the user manual's drawing p. 1 scaled on its 350: https://archive.org/download/philips-cm-8833-user-manual/Philips%20CM8833%20User%20Manual.pdf. The same drawing stands the surround's outer edge 31.5 in from the left, 33.2 from the right, 30.7 below the top and 247 below it [A], read so, about a middle the opening is taken to share; but the tube's useful screen inside that edge would leave a surround only 2.3 wide at the sides and 2.9 above and below, and FINN's front, seen off the axis, reads it from about 21 to 33 in from either side at mid-height [E].
// The surround is drawn 6 wide about the useful screen, its outer edge straight and its corners taken at 2, and the drawing's edge and FINN's stand beside it.
// How far the glass stands behind the face is not measured: its apex is taken 2 behind, which no side view contradicts. The surround falls to the opening a hair before the glass's highest edge, the middle of its long edges, and behind it a bore runs on 3 past the glass's corners, the dark line round the picture that RepairBAS's photograph shows thickening into them.
// The glass is cut to the opening and a margin of 2 the surround and the bore hide, and 35 deep, which clears the 25.3 its face falls to the margin's corners; its outer band is turned 10 past them, so that the cut never meets its own edge. All are choices of drawing.
const DRAWN_SURROUND = {
    left: 31.5,
    right: WIDTH - 33.2,
    top: HEIGHT - 30.7,
    bottom: HEIGHT - 247
  },
  SURROUND = { width: 6, radius: 2 },
  GLASS_LIP = 2,
  GLASS_MARGIN = 2,
  GLASS_THICKNESS = 35,
  BAND_PAST = 10,
  BORE_PAST = 3,
  HAIRLINE = 0.1

const SCREEN_CORNER = Math.hypot(SCREEN.halfWidth, SCREEN.halfHeight),
  OPENING_MIDDLE = [
    (DRAWN_SURROUND.left + DRAWN_SURROUND.right) / 2,
    (DRAWN_SURROUND.bottom + DRAWN_SURROUND.top) / 2
  ],
  SURROUND_DEPTH = GLASS_LIP + sagitta(SCREEN.halfHeight) - HAIRLINE,
  BORE_DEPTH = GLASS_LIP + sagitta(SCREEN_CORNER) + BORE_PAST

// The picture is the whole beam path a +2 draws, 456 samples by 311 lines, its paper at samples 130 to 385 and lines 59 to 250 [A], the emulator's cli/main.c: https://github.com/tulinmola/colophon-emulator/blob/b7e1b8b/cli/main.c. A sample is half a T-state of the +2's 3546895 Hz clock, SPECTRUM_PLUS2_CLOCK_HERTZ in the emulator's src/spectrum.h; its line sync's middle stands at sample 16, and its frame sync began 120 samples into the row four above its first [E], as src/js/models/tea2000.js reads them.
// Philips sizes the picture on a cross-hatch, turning R485 "until 14 blocks correspond with a width of 26 cm" and R353 "until 10 blocks correspond with a height of 18.5 cm" [A], service manual p. 2. The PM5515 it names draws its vertical lines from twenty times the line's frequency [A], its service manual p. 4-10: https://archive.org/download/philips_pm5515_pm5516_pm5518/pm5515_pm5516_pm5518_text.pdf, 3.2 µs apart; the PM5519, which the CM8533's manual names for the same adjustments [A], its p. 3: https://archive.org/download/manual_CM8533_SM_PHILIPS_EN_DE/CM8533_SM_PHILIPS_EN_DE_text.pdf, gives "17 vertical lines … (distance 3.2 µs)" and "13 horizontal lines (distance 24 lines)" [A], its service manual p. 29: https://archive.org/download/philips_pm5519/pm5519.pdf. So a microsecond is 5.80 mm on the glass and a line 0.771 [E], and the useful screen shows 48.4 µs by 273 lines.
// The centring "can be adjusted with R450" and "with R364" [A], service manual p. 2, which names no target, and the owner turns H. CENTRING besides: the cross-hatch is taken centred on the glass, a choice. Its first vertical line stands 12.4 µs after the line blanking's edge, the 12 µs blanking "finished delayed by 0.4 µs" [A], the PM5519's pp. 20–21, so the ninth of seventeen, at the middle, stands 12.4 + 8 × 3.2 µs after it, 34.15 µs after the line sync's middle, the sync lasting 4.7 µs after a front porch of 1.5 [E], ITU-R BT.470-6, Table 1-1: https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.470-6-199811-S!!PDF-E.pdf. Where its horizontal lines stand in the field is not given; the cross-hatch's middle line is taken on PAL's active field's, 166.25 lines after the field sync's first edge [E], as tools/models/kv1400.js takes it, a choice.
const RASTER = { columns: 456, rows: 311 },
  CLOCK = 3546895,
  SAMPLES_A_MICROSECOND = (2 * CLOCK) / 1e6,
  LINE_SYNC_MIDDLE = 16,
  FIELD_SYNC = { rowsAbove: 4, samplesInto: 120 },
  CROSSHATCH = {
    block: 3.2,
    blockLines: 24,
    across: 14,
    width: 260,
    down: 10,
    height: 185,
    firstLine: 12.4,
    middleLine: 8
  },
  FRONT_PORCH = 1.5,
  LINE_SYNC = 4.7,
  FIELD_MIDDLE = 166.25,
  MICROSECOND = CROSSHATCH.width / (CROSSHATCH.across * CROSSHATCH.block),
  SAMPLE = MICROSECOND / SAMPLES_A_MICROSECOND,
  LINE = CROSSHATCH.height / (CROSSHATCH.down * CROSSHATCH.blockLines),
  ROWS_AFTER_FIELD_SYNC = FIELD_SYNC.rowsAbove - FIELD_SYNC.samplesInto / RASTER.columns,
  CROSSHATCH_MIDDLE =
    CROSSHATCH.firstLine + CROSSHATCH.middleLine * CROSSHATCH.block - FRONT_PORCH - LINE_SYNC / 2,
  SHOWN_MIDDLE = [
    LINE_SYNC_MIDDLE + CROSSHATCH_MIDDLE * SAMPLES_A_MICROSECOND,
    FIELD_MIDDLE - ROWS_AFTER_FIELD_SYNC
  ]

// Below the glass the face carries PHILIPS, black, centred, about 34 by 7.5 about a middle 259 below the top [E], on novahollandia's and BBoAH's fronts.
// Under it a strip runs the face's width, about 17 tall from 275 below the top [E], 273 to 283 on photographs and 15.8 on the drawing. It reads 0.5 to 0.7 of the face's light, the shade of its own recess [E]; how deep that recess is, and the ends left standing beside it, are not read: 1.5 and 1.5 are taken. The 3.5 left below it is the face's lower lip.
const PHILIPS_WORD = {
    word: "PHILIPS",
    middle: WIDTH / 2,
    width: 34,
    capHeight: 7.5,
    height: HEIGHT - 259
  },
  STRIP = { bottom: FACE_BOTTOM + 3.5, top: HEIGHT - 275, setBack: 1.5, end: 1.5 }

const STRIP_LENGTH = (STRIP.top - STRIP.bottom) / Math.cos(LEAN)

// The thumbwheels, left to right the "Knobs for vol/col/cont/brith/hor. centr" in reverse, H. centring, brightness, contrast, colour and volume [A], service manual; their middles 139, 162, 185, 208.5 and 232 across [E], and each shows a chord of 13 to 16 below the strip [E]. They turn flat in the lip, their tops seen from above on novahollandia's front [E]; how big they are, how far they stand out of it and how thick they are are not read, and 16 across, 5 out, which shows a chord of 14.8, and 2.5 are taken. Each turns in a slot 0.5 wider at either end and 0.2 taller above and below, a choice of drawing.
// On the strip the INPUT button at 268.5 and GREEN at 279.5, about 8 across; the green lamp, "CQW11B (green)" [A], service manual p. 13, at 295; and the power button, oblong, about 21 by 9.5, at 312 [E]. The buttons' middles stand 0.48 down the strip, and the lamp's and the power button's 0.53, on novahollandia's front [E]. How far each stands out of the strip is not read: 2.5, and the lamp 0.5, are taken, the lamp 2.5 across.
const WHEELS = { places: [139, 162, 185, 208.5, 232], diameter: 16, out: 5, thickness: 2.5 },
  WHEEL_SLOT = { past: 0.5, over: 0.2 },
  BUTTONS = { places: [268.5, 279.5], diameter: 8, down: 0.48, standing: 2.5 },
  LAMP_SPOT = { place: 295, diameter: 2.5, down: 0.53, standing: 0.5 },
  POWER_BUTTON = { place: 312, width: 21, height: 9.5, down: 0.53, standing: 2.5 }

// The foot stands under the cabinet about 322 across and 22 tall at its front, set back under the lip [E], and runs back under the rear cover to 211 behind the seam, on the 1084's side [E]. Its front stands upright where the underside has risen to its height.
// "CM 8833" stands on it black and bold, 285 to 309 across [E]; its capitals read 3.6 tall on novahollandia's front and 4.2 on BBoAH's about a middle 8 up, and 6 to 7 in another reading of them and of FINN's front [E]; 3.8 is taken.
const FOOT = { width: 322, height: 22, back: SEAM + 211 },
  MODEL_WORD = { word: "CM 8833", left: 285, width: 24, capHeight: 3.8, height: 8 }

const FOOT_FRONT = (SEAM * (FACE_BOTTOM - FOOT.height)) / (FACE_BOTTOM - UNDERSIDE)

// "Pad (4x)" 4822 462 40831 [A], service manual p. 1. Two stand under the rear corners on FINN's, novahollandia's and the 1084's rears, about 33 across and 25 in from either side, as light as the cabinet [E], weak; how far they run under it is not seen, and 30 before the back's chamfer is taken. The other two are not seen and are not drawn.
const PADS = { width: 33, inset: 25, depth: 30 }

// The strip's own words and signs, across from the left and down the strip as shares of it, on novahollandia's front at 4.42 pixels to the millimetre [E]: "PERSONAL MONITOR" from 9 to 52, its capitals 3.6 tall, 4 to 5 in another reading, on a baseline 0.6 down, its letters leaning about 12°, as on FINN's front; the RGB cubes from 53 to 63 about a middle 0.51 down, three cubes seen from below in a triangle, each a blue face, a red one and a green one.
// A sign over each thumbwheel 0.73 down, about 2.6 tall: a picture within a picture, a sun, a half-filled disc, a disc with a sector filled and a rising wedge, their details not resolved and drawn as they read; "INPUT II" over the INPUT button and "INPUT I" and "GREEN" under the buttons, their capitals 2 tall, on baselines 0.27 and 0.92 down; and the power sign at 330, 0.58 down. Two smaller signs beside the GREEN button are not resolved and not drawn.
const PERSONAL_WORDS = {
    word: "PERSONAL MONITOR",
    left: 9,
    width: 43,
    capHeight: 3.6,
    down: 0.6,
    slant: 12
  },
  CUBES = { middle: 58, width: 10, down: 0.51 },
  WHEEL_SIGNS = { down: 0.73, size: 2.6 },
  BUTTON_WORDS = [
    { word: "INPUT II", button: 0, from: -12.8, width: 13.6, down: 0.27 },
    { word: "INPUT I", button: 0, from: -13.3, width: 13.4, down: 0.92 },
    { word: "GREEN", button: 1, from: -5.1, width: 8.8, down: 0.92 }
  ],
  BUTTON_CAP_HEIGHT = 2,
  POWER_SIGN = { middle: 330, down: 0.58, size: 2.6 },
  SIGN_STROKE = 0.3

// The sockets' strip's words and signs, across from the left seen from behind and up from the desk, read on novahollandia's low view of the rear, mapped by the sockets' places above at 3.16 pixels to the millimetre [E]. Over the sockets stand a screen, a note and, over each preset, a frame with a stroke in it, their details not resolved and drawn as they read.
const SOCKET_WORDS = [
    { word: "INPUT I", left: 78.3, width: 15.9, capHeight: 3.2, baseline: 44.7 },
    { word: "INPUT II", left: 141.7, width: 15.5, capHeight: 3.2, baseline: 44.7 },
    { word: "STATUS", left: 61.5, width: 11.1, capHeight: 2.2, baseline: 30.8 },
    { word: "VCR", left: 226.9, width: 6, capHeight: 2.2, baseline: 30.8 },
    { word: "RGB", left: 66.3, width: 5.7, capHeight: 1.9, baseline: 16.8 },
    { word: "CVBS IN", left: 75.8, width: 14.2, capHeight: 1.9, baseline: 16.8 },
    { word: "AUDIO IN", left: 90.7, width: 13.6, capHeight: 1.9, baseline: 16.8 },
    { word: "TTL RGB", left: 112.2, width: 14.3, capHeight: 2.2, baseline: 15.5 },
    { word: "V. HEIGHT", left: 240.5, width: 14.9, capHeight: 1.9, baseline: 18.1 },
    { word: "V. CENTERING", left: 256.7, width: 19.9, capHeight: 1.9, baseline: 18.1 },
    { word: "H. WIDTH", left: 297.5, width: 14.3, capHeight: 1.9, baseline: 18.1 }
  ],
  INPUT_BRACKET = { left: 123.3, right: 175.9, gap: [139.7, 159.2], line: 45.8, foot: 43.7 },
  SOCKET_SIGNS = {
    above: 39.6,
    screen: 79.6,
    note: 94.5,
    presets: [
      {
        across: 248.4,
        mark: [
          [0, -1.2],
          [0, 1.2]
        ]
      },
      {
        across: 268.1,
        mark: [
          [-1.8, 0],
          [1.8, 0]
        ]
      },
      {
        across: 305.5,
        mark: [
          [-1.8, -0.6],
          [1.8, -0.6]
        ]
      }
    ]
  }

// The housing's back carries a grey approval sticker in four languages, about 69 by 66, at the top of the back, and under it the type plate, about 44 by 33 [E], on novahollandia's rear and FINN's; their words as novahollandia's /00G and FINN's sharper /05G read them [A], read on those photographs, its serial number and its approval marks left off. Each line is set at Heros's own width at the size read, the sticker's blocks parted by a rule; the sticker's top is taken 2 below the back's.
const STICKER = { left: 143.3, right: 212.3, top: HOUSING_BACK.top - 2, tall: 66 },
  TYPE_PLATE = { left: 156.5, right: 200.5, tall: 33 },
  STICKER_BLOCKS = [
    [
      "General approbation Vfg 1046/1984",
      "The X-radiation occurring in this apparatus",
      "is adequately screened.",
      "Max. accelerating voltage 25.0 KV."
    ],
    [
      "Allgemeine Genehmigung Vfg 1046/1984",
      "Die in diesem Gerät entstehende",
      "Röntgenstrahlung ist ausreichend abgeschirmt.",
      "Beschleunigungsspannung max. 25.0 KV.",
      "Zulassung NDS 601/86 RÖ"
    ],
    [
      "Approbation général Vfg 1046/1984",
      "La protection contre les rayons-X",
      "engendrés par cet appareil est efficacement assurée.",
      "Tension d'accélération maxi. 25.0 KV."
    ],
    [
      "Aprobación general Vfg 1046/1984",
      "La protección contra la radiación X generada",
      "en este aparato es más que suficiente.",
      "Tensión de aceleración: 25.0 KV máx."
    ]
  ],
  STICKER_TYPE = { capHeight: 1.6, pitch: 3.35, gap: 1.5, margin: 2, rule: 0.25 },
  PLATE_LINES = [
    { line: "TYPE CM8833/00G", capHeight: 2.6, weight: 400 },
    { line: "220V~50Hz", end: "75W", capHeight: 2.4, weight: 400 },
    { line: "PHILIPS", capHeight: 2.6, weight: 700 },
    { line: "Made in Taiwan", capHeight: 2.1, weight: 400 }
  ]

// FINN's front balanced to its white wall, which stands beside the monitor and takes the light as its face does, reads the face below the glass #c9c2bc and the band beside the glass #aea8a3 [E]; BBoAH's reads #d1c6b6 raw [E]. The face below the glass, the broadest plain of it, is taken. No frame holds a card, and the units are aged: the reading is good for the hue and no more, and its lightness is a guess. The strip and the foot read 0.5 to 0.7 of the face, shade, and are its plastic.
// The buttons and the thumbwheels read dark olive grey, #65635a on the same front balanced so [E]. Philips makes two finishes, G and S, which change the cabinet, the rear cover, the foot, the buttons and the knobs [A], service manual p. 1; which colour each is, is not stated, and every Mk1 photographed is a G and light.
// The lamp, unlit, the sockets' black and the metal are guesses, the black as dark as the other monitors' insides and the metal the nickel of the plugs; the glass is as dark as their tubes', and smooth, roughness 0.1, a guess at "high gloss".
const CABINET = { name: "cabinet", colour: "#c9c2bc" },
  FITTING = { name: "fitting", colour: "#65635a" },
  LAMP = { name: "lamp", colour: "#2e4a2c" },
  INSIDE = { name: "inside", colour: "#141414" },
  NICKEL = { name: "nickel", colour: "#a3a199", roughness: 0.3 },
  PHOSPHOR = { name: "phosphor", colour: "#0b0c0d", roughness: 0.1 }

// The words are printed black [E]. The RGB cubes read #222c52, #741e22 and #2c5749 on novahollandia's front, where its face reads #949188, and they are drawn in that proportion to the cabinet's colour [E]. On novahollandia's rear the sticker reads 0.88, 0.89 and 0.97 of the housing's red, green and blue and the type plate 1.2, and each is drawn so beside the cabinet's colour [E].
// A printed part carries a material of its own because the page inks a print over the material it finds, and a material shared with the shell would carry the print onto the shell.
const INK = "#141414",
  CUBE_INKS = { blue: "#2e3b71", red: "#9e282f", green: "#3c7465" },
  STICKER_GREY = "#b0acb6",
  PLATE_CREAM = "#f1e9e2",
  PHILIPS_FACE = { name: "philips", colour: CABINET.colour },
  STRIP_FACE = { name: "control-strip", colour: CABINET.colour },
  MODEL_FACE = { name: "model-name", colour: CABINET.colour },
  SOCKETS_FACE = { name: "socket-words", colour: CABINET.colour },
  LABEL_FACE = { name: "label", colour: CABINET.colour }

// TeX Gyre Heros stands in for Philips' lettering and its PHILIPS word mark, its capitals 0.729 of its size; every word measured is fitted to its width, so the stand-in's own widths decide nothing there, and an oblique word is its regular cut slanted, its italic being bold: https://www.gust.org.pl/projects/e-foundry/tex-gyre/heros
const HEROS = "TeX Gyre Heros",
  HEROS_CAP_HEIGHT = 0.729

// The monitor is lettered in English alone.
const ENGLISH = "en"

// A printed part is the thinnest plate that can carry a print, sunk flush into the moulding, its rectangle grown by 1 so that no stroke falls on an edge; the strip's small words want their strokes clean at twelve pixels to the millimetre, as the other monitors' do.
const PLATE_THICKNESS = 0.3,
  PLATE_MARGIN = 1,
  PLATE_PIXELS = 12

// A cut runs this far past the faces it opens, so the kernel is never left two coplanar faces to join.
const OVERRUN = 1

// How far the triangles may stray from a curved face, in millimetres, and turn from one another along it, in radians: a choice of how finely to draw, not a figure of the machine.
const TESSELLATION = { tolerance: 0.5, angularTolerance: 1 }

const CENTRING = [-WIDTH / 2, -DEPTH / 2, 0]

function centred(point) {
  return point.map((value, axis) => value + CENTRING[axis])
}

// Up the face from its lower edge, of a height above the desk.
function along(height) {
  return (height - FACE_BOTTOM) / Math.cos(LEAN)
}

// A point on the face, x across it, y up it from its lower edge and z out of it, where it stands in the monitor.
function fromFace([across, up, out]) {
  return [
    across,
    up * Math.sin(LEAN) - out * Math.cos(LEAN),
    FACE_BOTTOM + up * Math.cos(LEAN) + out * Math.sin(LEAN)
  ]
}

// A shape drawn on the face is turned and lifted to stand where the face stands.
function onFace(shape) {
  return shape.rotate(90 - FACE_LEAN, [0, 0, 0], [1, 0, 0]).translate([0, 0, FACE_BOTTOM])
}

// A shape drawn on a face of the side's outline, x across, y along the face from a point of the outline toward another and z out of it, is turned and lifted to stand there.
function onSideFace(shape, [fromBehind, fromHeight], [toBehind, toHeight]) {
  const angle = Math.atan2(toHeight - fromHeight, toBehind - fromBehind) / RADIANS

  return shape.rotate(angle, [0, 0, 0], [1, 0, 0]).translate([0, fromBehind, fromHeight])
}

function sideFaceLength([fromBehind, fromHeight], [toBehind, toHeight]) {
  return Math.hypot(toBehind - fromBehind, toHeight - fromHeight)
}

// A rounded outline about its middle, drawn anticlockwise from the left end of its lower edge: its long and short edges bowed outward by their sagittas, its corners turned from where they leave the long edges to where they meet the short ones.
function drawOutline({ onLong, onShort, bows, corner }) {
  const [longAcross, longUp] = onLong,
    [shortAcross, shortUp] = onShort,
    points = [
      [-longAcross, -longUp],
      [longAcross, -longUp],
      [shortAcross, -shortUp],
      [shortAcross, shortUp],
      [longAcross, longUp],
      [-longAcross, longUp],
      [-shortAcross, shortUp],
      [-shortAcross, -shortUp]
    ],
    sagittas = [bows.long, corner, bows.short, corner, bows.long, corner, bows.short, corner]

  let pen = draw(points[0])

  for (let index = 0; index < points.length; index++) {
    const end = points[(index + 1) % points.length],
      bowed = sagittas[index] != 0

    pen = bowed ? pen.sagittaArcTo(end, -sagittas[index]) : pen.lineTo(end)
  }

  return pen.close()
}

function arcSagitta(radius, chord) {
  return radius - Math.sqrt(radius ** 2 - (chord / 2) ** 2)
}

// The useful screen grown by a step: each arc keeps its centre and takes the step on its radius, and each corner meets its edges where the line between their centres crosses them.
function screenOutline(step) {
  const { halfWidth, halfHeight, long, short, corner, cornerMiddle } = SCREEN,
    [cornerAcross, cornerUp] = cornerMiddle,
    longCentreUp = halfHeight - long,
    shortCentreAcross = halfWidth - short,
    towardLong = Math.hypot(cornerAcross, cornerUp - longCentreUp),
    towardShort = Math.hypot(cornerAcross - shortCentreAcross, cornerUp),
    onLong = [
      (cornerAcross * (long + step)) / towardLong,
      longCentreUp + ((cornerUp - longCentreUp) * (long + step)) / towardLong
    ],
    onShort = [
      shortCentreAcross + ((cornerAcross - shortCentreAcross) * (short + step)) / towardShort,
      (cornerUp * (short + step)) / towardShort
    ],
    cornerChord = Math.hypot(onShort[0] - onLong[0], onShort[1] - onLong[1]),
    bows = {
      long: arcSagitta(long + step, 2 * onLong[0]),
      short: arcSagitta(short + step, 2 * onShort[1])
    }

  const cornerBow = arcSagitta(corner + step, cornerChord)

  return drawOutline({ onLong, onShort, bows, corner: cornerBow })
}

function surroundOutline() {
  const { width, radius } = SURROUND,
    halfWidth = SCREEN.halfWidth + width,
    halfHeight = SCREEN.halfHeight + width,
    cornerChord = radius * Math.SQRT2,
    cornerBow = arcSagitta(radius, cornerChord)

  return drawOutline({
    onLong: [halfWidth - radius, halfHeight],
    onShort: [halfWidth, halfHeight - radius],
    bows: { long: 0, short: 0 },
    corner: cornerBow
  })
}

const OPENING_UP = along(OPENING_MIDDLE[1])

// The surround is lofted from its outer edge in the face to the opening, and the bore carries the opening on behind the glass. A sketch is destroyed by the loft or the extrusion it feeds, so each outline is drawn again for the next.
function buildFunnel() {
  const [across] = OPENING_MIDDLE,
    rim = surroundOutline().translate(across, OPENING_UP).sketchOnPlane("XY"),
    opening = screenOutline(0).translate(across, OPENING_UP).sketchOnPlane("XY", -SURROUND_DEPTH),
    walls = rim.loftWith(opening, { ruled: true }),
    mouth = surroundOutline().translate(across, OPENING_UP).sketchOnPlane("XY").extrude(OVERRUN),
    bore = screenOutline(0)
      .translate(across, OPENING_UP)
      .sketchOnPlane("XY", -SURROUND_DEPTH)
      .extrude(-(BORE_DEPTH - SURROUND_DEPTH)),
    funnel = walls.fuse(mouth).fuse(bore)

  return onFace(funnel)
}

// The plan's corners are rounded, and the plan leans back with the face.
function buildLeaningPlan() {
  const front = -(FACE_BOTTOM + OVERRUN) * Math.tan(LEAN),
    reach = HEIGHT + 2 * OVERRUN,
    outline = drawRoundedRectangle(WIDTH, 2 * SEAM, CORNER_RADIUS).translate(
      WIDTH / 2,
      front + SEAM
    ),
    direction = [0, Math.sin(LEAN), Math.cos(LEAN)]

  return outline
    .sketchOnPlane("XY", -OVERRUN)
    .extrude(reach / Math.cos(LEAN), { extrusionDirection: direction })
}

function buildFrontShell() {
  const side = draw([0, FACE_BOTTOM])
      .lineTo([FACE_REACH, FACE_TOP])
      .customCorner(EDGE_RADIUS)
      .lineTo([SEAM, HEIGHT])
      .lineTo([SEAM, UNDERSIDE])
      .closeWithCustomCorner(EDGE_RADIUS),
    body = side.sketchOnPlane("YZ", -OVERRUN).extrude(WIDTH + 2 * OVERRUN),
    plan = buildLeaningPlan()

  return body.intersect(plan)
}

// A box on the face, across and up it from its lower edge and out of it.
function faceBox([fromAcross, fromUp, fromOut], [toAcross, toUp, toOut]) {
  const box = makeBox([fromAcross, fromUp, fromOut], [toAcross, toUp, toOut])

  return onFace(box)
}

function buildStripRecess() {
  const floor = -(STRIP.setBack + PLATE_THICKNESS)

  return faceBox(
    [STRIP.end, along(STRIP.bottom), floor],
    [WIDTH - STRIP.end, along(STRIP.top), OVERRUN]
  )
}

// Where each thumbwheel's axle meets its underside.
function wheelFoot(across) {
  const radius = WHEELS.diameter / 2,
    lipMiddle = (FACE_BOTTOM + STRIP.bottom) / 2

  return [across, radius - WHEELS.out, lipMiddle - WHEELS.thickness / 2]
}

// Each thumbwheel turns in a slot through the lip.
function buildWheelSlots() {
  const radius = WHEELS.diameter / 2,
    slots = WHEELS.places.map(function (across) {
      const [, behind, foot] = wheelFoot(across)

      return makeBox(
        [across - radius - WHEEL_SLOT.past, -OVERRUN, foot - WHEEL_SLOT.over],
        [
          across + radius + WHEEL_SLOT.past,
          behind + radius + WHEEL_SLOT.past,
          foot + WHEELS.thickness + WHEEL_SLOT.over
        ]
      )
    })

  return makeCompound(slots)
}

// The rectangle round a word fitted on the face, grown by the plate's margin, across and up from the desk.
function wordPanel({ middle, left, width, capHeight, height }) {
  const start = left ?? middle - width / 2

  return {
    left: start - PLATE_MARGIN,
    right: start + width + PLATE_MARGIN,
    bottom: height - capHeight / 2 - PLATE_MARGIN,
    top: height + capHeight / 2 + PLATE_MARGIN
  }
}

const PHILIPS_PANEL = wordPanel(PHILIPS_WORD),
  MODEL_PANEL = wordPanel(MODEL_WORD),
  STRIP_PANEL = { left: STRIP.end, right: WIDTH - STRIP.end, bottom: STRIP.bottom, top: STRIP.top }

function buildPhilipsRecess() {
  const { left, right, bottom, top } = PHILIPS_PANEL

  return faceBox(
    [left - HAIRLINE, along(bottom) - HAIRLINE, -PLATE_THICKNESS],
    [right + HAIRLINE, along(top) + HAIRLINE, OVERRUN]
  )
}

function buildFrontCabinet() {
  const shell = buildFrontShell(),
    funnel = buildFunnel(),
    stripRecess = buildStripRecess(),
    wheelSlots = buildWheelSlots(),
    philipsRecess = buildPhilipsRecess(),
    cut = shell.cut(funnel).cut(stripRecess).cut(wheelSlots).cut(philipsRecess)

  return { name: "front-cabinet", shape: cut.translate(CENTRING), material: CABINET }
}

// A plate printed on the face, drawn flat about its middle, turned up with the face and set flush where its rectangle stands, out of the face by the given distance.
function buildFacePlate(panel, material, out) {
  const width = panel.right - panel.left,
    tall = along(panel.top) - along(panel.bottom),
    plate = drawRectangle(width, tall).sketchOnPlane("XY").extrude(-PLATE_THICKNESS),
    face = { left: -width / 2, right: width / 2, front: -tall / 2, rear: tall / 2 },
    middle = [(panel.left + panel.right) / 2, (along(panel.bottom) + along(panel.top)) / 2, out],
    standing = fromFace(middle),
    place = centred(standing)

  return {
    name: material.name,
    shape: plate,
    material,
    face,
    tilt: 90 - FACE_LEAN,
    place,
    print: material.name
  }
}

function buildWheels() {
  const radius = WHEELS.diameter / 2,
    wheels = WHEELS.places.map(function (across) {
      const foot = wheelFoot(across)

      return makeCylinder(radius, WHEELS.thickness, foot, [0, 0, 1])
    }),
    all = makeCompound(wheels)

  return { name: "thumbwheels", shape: all.translate(CENTRING), material: FITTING }
}

function stripUp(down) {
  return along(STRIP.top) - down * STRIP_LENGTH
}

// The buttons stand out of the strip's floor along the face's own outward line.
function buildButtons() {
  const floor = -STRIP.setBack - OVERRUN,
    reach = STRIP.setBack + OVERRUN,
    buttonsUp = stripUp(BUTTONS.down),
    powerUp = stripUp(POWER_BUTTON.down),
    round = BUTTONS.places.map(function (across) {
      return makeCylinder(
        BUTTONS.diameter / 2,
        reach + BUTTONS.standing,
        [across, buttonsUp, floor],
        [0, 0, 1]
      )
    }),
    power = drawRoundedRectangle(POWER_BUTTON.width, POWER_BUTTON.height, POWER_BUTTON.height / 2)
      .translate(POWER_BUTTON.place, powerUp)
      .sketchOnPlane("XY", floor)
      .extrude(reach + POWER_BUTTON.standing),
    all = makeCompound([...round, power]),
    standing = onFace(all)

  return { name: "buttons", shape: standing.translate(CENTRING), material: FITTING }
}

function buildLamp() {
  const up = stripUp(LAMP_SPOT.down),
    lamp = makeCylinder(
      LAMP_SPOT.diameter / 2,
      OVERRUN + LAMP_SPOT.standing,
      [LAMP_SPOT.place, up, -STRIP.setBack - OVERRUN],
      [0, 0, 1]
    ),
    standing = onFace(lamp)

  return { name: "lamp", shape: standing.translate(CENTRING), material: LAMP }
}

// The kernel meshes a sphere on its own poles, so a pole left at the apex rings the middle of the picture with slivers. Turned a quarter aside it is the same solid, meshed as a grid; the band beyond the middle is turned about the axis and has no pole.
function buildFaceMiddle(thickness) {
  const turned = makeSphere(FACE.middle).rotate(90, [0, 0, 0], [1, 0, 0]),
    ball = turned.translate([0, 0, -FACE.middle]),
    column = makeCylinder(BLEND, thickness + 2 * OVERRUN, [0, 0, -thickness - OVERRUN], [0, 0, 1])

  return ball.intersect(column)
}

function edgePoint(across) {
  return [across, -sagitta(across)]
}

function buildFaceBand(reach, thickness) {
  const start = edgePoint(BLEND),
    halfway = edgePoint((BLEND + reach) / 2),
    end = edgePoint(reach),
    profile = draw(start)
      .threePointsArcTo(end, halfway)
      .lineTo([reach, -thickness])
      .lineTo([BLEND, -thickness])
      .close()

  return profile.sketchOnPlane("XZ").revolve([0, 0, 1], { origin: [0, 0, 0] })
}

// The glass is drawn about its apex, x across, y up the face and z out of it, cut to the opening and a margin the surround and the bore hide.
function buildScreen() {
  const thickness = GLASS_THICKNESS,
    reach = SCREEN_CORNER + 2 * GLASS_MARGIN + BAND_PAST,
    middle = buildFaceMiddle(thickness),
    band = buildFaceBand(reach, thickness),
    outline = screenOutline(GLASS_MARGIN)
      .sketchOnPlane("XY", OVERRUN)
      .extrude(-(thickness + OVERRUN)),
    glass = middle.fuse(band).intersect(outline),
    face = {
      left: -SHOWN_MIDDLE[0] * SAMPLE,
      right: (RASTER.columns - SHOWN_MIDDLE[0]) * SAMPLE,
      front: (SHOWN_MIDDLE[1] - RASTER.rows) * LINE,
      rear: SHOWN_MIDDLE[1] * LINE
    },
    apex = fromFace([OPENING_MIDDLE[0], OPENING_UP, -GLASS_LIP]),
    place = centred(apex)

  return {
    name: "screen",
    shape: glass,
    material: PHOSPHOR,
    face,
    tilt: 90 - FACE_LEAN,
    place,
    screen: "M34EAQ10X"
  }
}

function buildFootShape() {
  const side = draw([FOOT_FRONT, 0])
      .lineTo([FOOT_FRONT, FOOT.height + OVERRUN])
      .lineTo([SEAM, UNDERSIDE + OVERRUN])
      .lineTo([FOOT.back, UNDERSIDE + OVERRUN])
      .lineTo([FOOT.back, 0])
      .close(),
    left = (WIDTH - FOOT.width) / 2

  return side.sketchOnPlane("YZ", left).extrude(FOOT.width)
}

function buildModelRecess() {
  const { left, right, bottom, top } = MODEL_PANEL

  return makeBox(
    [left - HAIRLINE, FOOT_FRONT - OVERRUN, bottom - HAIRLINE],
    [right + HAIRLINE, FOOT_FRONT + PLATE_THICKNESS, top + HAIRLINE]
  )
}

function buildFoot() {
  const foot = buildFootShape(),
    recess = buildModelRecess(),
    cut = foot.cut(recess)

  return { name: "foot", shape: cut.translate(CENTRING), material: CABINET }
}

function buildModelPlate() {
  const { left, right, bottom, top } = MODEL_PANEL,
    width = right - left,
    tall = top - bottom,
    plate = drawRectangle(width, tall).sketchOnPlane("XY").extrude(-PLATE_THICKNESS),
    face = { left: -width / 2, right: width / 2, front: -tall / 2, rear: tall / 2 },
    middle = [(left + right) / 2, FOOT_FRONT, (bottom + top) / 2],
    place = centred(middle)

  return {
    name: MODEL_FACE.name,
    shape: plate,
    material: MODEL_FACE,
    face,
    tilt: 90,
    place,
    print: MODEL_FACE.name
  }
}

function buildRearProfile() {
  const side = draw([SEAM, HEIGHT])
    .lineTo(RISER_TOP)
    .customCorner(CORNER_RADIUS)
    .lineTo(RISER_FOOT)
    .customCorner(CORNER_RADIUS)
    .lineTo(SLOPE_END)
    .customCorner(SLOPE_RADIUS)
    .lineTo([BACK, SLOPE_END[1]])
    .customCorner(CORNER_RADIUS)
    .lineTo([BACK, UNDERSIDE + BACK_CHAMFER.up])
    .lineTo([BACK - BACK_CHAMFER.run, UNDERSIDE])
    .lineTo([SEAM, UNDERSIDE])
    .close()

  return side.sketchOnPlane("YZ").extrude(WIDTH)
}

function housingOutline({ width, bottom, top, radius }, behind) {
  return drawRoundedRectangle(width, top - bottom, radius)
    .translate(WIDTH / 2, (bottom + top) / 2)
    .sketchOnPlane("XZ", -behind)
}

const HOUSING_START = BACK - OVERRUN

// The housing narrows from its foot to its back, so it is lofted between the two, its foot standing inside the back.
function buildHousing() {
  const foot = housingOutline(HOUSING_FOOT, HOUSING_START),
    back = housingOutline(HOUSING_BACK, DEPTH)

  return foot.loftWith(back, { ruled: true })
}

// The housing's sides, each from its foot's edge to its back's edge, seen from above.
function housingSide(side) {
  const footEdge = WIDTH / 2 + (side * HOUSING_FOOT.width) / 2,
    backEdge = WIDTH / 2 + (side * HOUSING_BACK.width) / 2

  return { from: [footEdge, HOUSING_START], to: [backEdge, DEPTH] }
}

// How far a turn rounded over a radius reaches along each face it joins, at a point of the outline between two others.
function turnReach(radius, before, [atBehind, atHeight], after) {
  const into = Math.atan2(atHeight - before[1], atBehind - before[0]),
    outOf = Math.atan2(after[1] - atHeight, after[0] - atBehind),
    turn = Math.abs(outOf - into)

  return radius * Math.tan(turn / 2)
}

// The dark plate behind a row of slots, drawn with x across the row, y along the slots and z out of the face: it stands half in their floors and half in the moulding under them, so it shows through them and nowhere else.
function floorBehind(left, right, from, to) {
  return makeBox(
    [left, from + HAIRLINE, -VENT_DEPTH - 0.5],
    [right, to - HAIRLINE, -VENT_DEPTH + 0.5]
  )
}

// A row of slots across a face, drawn with x across, y along the face and z out of it, each its width across, from one distance along it to another and the vents' depth in.
function slotRow({ count, span, width }, from, to) {
  const pitch = (span - width) / (count - 1),
    left = WIDTH / 2 - span / 2,
    right = WIDTH / 2 + span / 2,
    slots = []

  for (let index = 0; index < count; index++) {
    const middle = left + width / 2 + index * pitch,
      slot = makeBox([middle - width / 2, from, -VENT_DEPTH], [middle + width / 2, to, OVERRUN])

    slots.push(slot)
  }

  const floor = floorBehind(left, right, from, to)

  return { slots: makeCompound(slots), floor }
}

// A row drawn on a face, its slots and its dark plate each set where the face stands.
function setRow({ slots, floor }, setOnFace) {
  return { slots: setOnFace(slots), floor: setOnFace(floor) }
}

function housingRow(count) {
  const { pitch, width } = HOUSING_VENTS

  return { count, span: (count - 1) * pitch + width, width }
}

function riserVents() {
  const length = sideFaceLength(RISER_TOP, RISER_FOOT),
    from = turnReach(CORNER_RADIUS, [SEAM, HEIGHT], RISER_TOP, RISER_FOOT) + SLOT_MARGIN,
    to = length - turnReach(CORNER_RADIUS, RISER_TOP, RISER_FOOT, SLOPE_END) - SLOT_MARGIN,
    row = slotRow(RISER_VENTS, from, to)

  return setRow(row, shape => onSideFace(shape, RISER_TOP, RISER_FOOT))
}

function slopeVents() {
  const length = sideFaceLength(RISER_FOOT, SLOPE_END),
    backTop = [BACK, SLOPE_END[1]],
    to = length - turnReach(SLOPE_RADIUS, RISER_FOOT, SLOPE_END, backTop) - SLOT_MARGIN,
    row = slotRow(SLOPE_VENTS, SLOPE_VENTS.from * length, to)

  return setRow(row, shape => onSideFace(shape, RISER_FOOT, SLOPE_END))
}

// The handholds open the riser's top, from a little above its edge, and run into it, their floors the inside's dark.
function handholds() {
  const { width, drop, depth, opening } = HANDHOLDS,
    pockets = HANDHOLDS.middles.map(middle =>
      makeBox([middle - width / 2, -opening, -depth], [middle + width / 2, drop, OVERRUN])
    ),
    floors = HANDHOLDS.middles.map(middle =>
      makeBox([middle - width / 2, 0, -depth - 0.5], [middle + width / 2, drop, -depth + 0.5])
    ),
    pocketed = makeCompound(pockets),
    floored = makeCompound(floors)

  return {
    pockets: onSideFace(pocketed, RISER_TOP, RISER_FOOT),
    floors: onSideFace(floored, RISER_TOP, RISER_FOOT)
  }
}

function housingTopVents() {
  const from = [HOUSING_START, HOUSING_FOOT.top],
    to = [DEPTH, HOUSING_BACK.top],
    length = sideFaceLength(from, to),
    vents = housingRow(HOUSING_VENTS.top),
    row = slotRow(vents, HOUSING_VENTS.topFrom * length, length - SLOT_MARGIN)

  return setRow(row, shape => onSideFace(shape, from, to))
}

function housingBottomVents() {
  const from = [DEPTH, HOUSING_BACK.bottom],
    to = [HOUSING_START, HOUSING_FOOT.bottom],
    vents = housingRow(HOUSING_VENTS.bottom),
    row = slotRow(vents, SLOT_MARGIN, HOUSING_VENTS.bottomReach)

  return setRow(row, shape => onSideFace(shape, from, to))
}

// A column of louvres up a face, drawn with x along them, y up and z out of the face, each its height tall, from one distance along the face to another and the vents' depth in.
function louvreColumn({ count, pitch, tall, middle }, from, to) {
  const first = middle - ((count - 1) * pitch) / 2,
    bottom = first - tall / 2,
    top = first + (count - 1) * pitch + tall / 2,
    louvres = []

  for (let index = 0; index < count; index++) {
    const height = first + index * pitch,
      louvre = makeBox([from, height - tall / 2, -VENT_DEPTH], [to, height + tall / 2, OVERRUN])

    louvres.push(louvre)
  }

  const floor = floorBehind(from, to, bottom, top)

  return { slots: makeCompound(louvres), floor }
}

// A column drawn so stands on a face on the monitor's right, running back from a point at a heading in plan, x along the face, y up and z out of it.
function onRightFace(shape, [across, behind], heading) {
  const standing = shape.rotate(90, [0, 0, 0], [1, 0, 0]),
    turned = standing.rotate(heading, [0, 0, 0], [0, 0, 1])

  return turned.translate([across, behind, 0])
}

// What stands on the monitor's right, and the same on its left.
function bothSides(shape) {
  const left = shape.clone().mirror("YZ", [WIDTH / 2, 0, 0])

  return makeCompound([shape, left])
}

// A row drawn on a face on the monitor's right, set there and again on the left.
function setOnBothSides(row, setOnRight) {
  return setRow(row, function (shape) {
    const right = setOnRight(shape)

    return bothSides(right)
  })
}

function housingLouvres() {
  const { from, to } = housingSide(1),
    length = Math.hypot(to[0] - from[0], to[1] - from[1]),
    heading = Math.atan2(to[1] - from[1], to[0] - from[0]) / RADIANS,
    { sides, pitch, width, sideMiddle } = HOUSING_VENTS,
    column = { count: sides, pitch, tall: width, middle: sideMiddle },
    row = louvreColumn(column, HOUSING_VENTS.sideFrom * length, length - SLOT_MARGIN)

  return setOnBothSides(row, shape => onRightFace(shape, from, heading))
}

function sideGrilles() {
  const { from, to, count, pitch, middle } = SIDE_GRILLE,
    column = { count, pitch, tall: pitch / 2, middle },
    row = louvreColumn(column, from, to)

  return setOnBothSides(row, shape => onRightFace(shape, [WIDTH, 0], 90))
}

function buildPads() {
  const { width, inset, depth } = PADS,
    back = BACK - BACK_CHAMFER.run,
    right = makeBox(
      [WIDTH - inset - width, back - depth, 0],
      [WIDTH - inset, back, UNDERSIDE + OVERRUN]
    ),
    both = bothSides(right)

  return { name: "pads", shape: both.translate(CENTRING), material: CABINET }
}

function cornerNotches() {
  const { count, bottom, top, height, into, along: reach } = CORNER_NOTCHES,
    pitch = (top - bottom - height) / (count - 1),
    notches = []

  for (let index = 0; index < count; index++) {
    const foot = bottom + index * pitch,
      notch = makeBox(
        [WIDTH - into, BACK - reach, foot],
        [WIDTH + OVERRUN, BACK + OVERRUN, foot + height]
      )

    notches.push(notch)
  }

  const right = makeCompound(notches)

  return bothSides(right)
}

function seamGrooves() {
  const { width, depth } = SEAM_GROOVE,
    near = SEAM,
    far = SEAM + width,
    left = makeBox([-OVERRUN, near, -OVERRUN], [depth, far, HEIGHT + OVERRUN]),
    right = makeBox([WIDTH - depth, near, -OVERRUN], [WIDTH + OVERRUN, far, HEIGHT + OVERRUN]),
    top = makeBox([-OVERRUN, near, HEIGHT - depth], [WIDTH + OVERRUN, far, HEIGHT + OVERRUN])

  return makeCompound([left, right, top])
}

function buildSocketStrip() {
  const { inset } = SOCKET_STRIP

  return makeBox([inset, SOCKET_FACE, -OVERRUN], [WIDTH - inset, BACK + OVERRUN, SOCKET_TOP])
}

const SOCKET_PANEL = {
  left: SOCKET_STRIP.inset + PLATE_MARGIN,
  right: WIDTH - SOCKET_STRIP.inset - PLATE_MARGIN,
  bottom: UNDERSIDE + PLATE_MARGIN,
  top: SOCKET_TOP - PLATE_MARGIN
}

function buildSocketsRecess() {
  const { left, right, bottom, top } = SOCKET_PANEL

  return makeBox(
    [left - HAIRLINE, SOCKET_FACE - PLATE_THICKNESS, bottom - HAIRLINE],
    [right + HAIRLINE, SOCKET_FACE + OVERRUN, top + HAIRLINE]
  )
}

const LABEL_PANEL = {
  left: STICKER.left - PLATE_MARGIN,
  right: STICKER.right + PLATE_MARGIN,
  bottom: STICKER.top - STICKER.tall - TYPE_PLATE.tall - PLATE_MARGIN,
  top: STICKER.top + PLATE_MARGIN
}

function buildLabelRecess() {
  const { left, right, bottom, top } = LABEL_PANEL

  return makeBox(
    [left - HAIRLINE, DEPTH - PLATE_THICKNESS, bottom - HAIRLINE],
    [right + HAIRLINE, DEPTH + OVERRUN, top + HAIRLINE]
  )
}

// The Euroconnector's opening seen from behind about its middle, x across from the left seen from the front and y up: its full long side above, its narrower one below and its slanted end, on the left seen from behind, at the monitor's right.
function drawEuroOpening(grown) {
  const { shell, clearance, slant } = EURO_CONNECTOR,
    across = shell.across + 2 * (clearance + grown),
    tall = shell.tall + 2 * (clearance + grown),
    half = across / 2,
    inset = slant * tall

  return draw([-half, tall / 2])
    .lineTo([half, tall / 2])
    .lineTo([half - inset, -tall / 2])
    .lineTo([-half, -tall / 2])
    .close()
}

const EURO_FRAME_FACE = SOCKET_FACE + EURO_CONNECTOR.frame.standing

// A prism of the opening's outline, between two distances behind the face, about the Euroconnector's middle.
function euroPrism(grown, from, to) {
  return drawEuroOpening(grown)
    .translate(EURO_CONNECTOR.middle, EURO_CONNECTOR.height)
    .sketchOnPlane("XZ", -to)
    .extrude(to - from)
}

function buildEuroHole() {
  const { depth, lining } = EURO_CONNECTOR

  return euroPrism(lining, EURO_FRAME_FACE - depth - lining, EURO_FRAME_FACE + OVERRUN)
}

function buildRearCover() {
  const profile = buildRearProfile(),
    housing = buildHousing(),
    body = profile.fuse(housing),
    holds = handholds(),
    rows = [
      riserVents(),
      slopeVents(),
      housingTopVents(),
      housingBottomVents(),
      housingLouvres(),
      sideGrilles()
    ],
    rowSlots = rows.map(row => row.slots),
    slots = makeCompound(rowSlots),
    notches = cornerNotches(),
    grooves = seamGrooves(),
    strip = buildSocketStrip(),
    socketsRecess = buildSocketsRecess(),
    labelRecess = buildLabelRecess(),
    euroHole = buildEuroHole(),
    phonesHole = makeCylinder(
      PHONES.bore / 2,
      2 * VENT_DEPTH,
      [-OVERRUN, PHONES.behind, PHONES.height],
      [1, 0, 0]
    ),
    cut = body
      .cut(slots)
      .cut(holds.pockets)
      .cut(notches)
      .cut(grooves)
      .cut(strip)
      .cut(socketsRecess)
      .cut(labelRecess)
      .cut(euroHole)
      .cut(phonesHole),
    rowFloors = rows.map(row => row.floor),
    floors = makeCompound([...rowFloors, holds.floors])

  return [
    { name: "rear-cover", shape: cut.translate(CENTRING), material: CABINET },
    { name: "vent-floors", shape: floors.translate(CENTRING), material: INSIDE }
  ]
}

function buildPhones() {
  const { behind, height, ring, bore, standing } = PHONES,
    collar = makeCylinder(ring / 2, standing + OVERRUN, [-standing, behind, height], [1, 0, 0]),
    hole = makeCylinder(
      bore / 2,
      standing + 2 * OVERRUN,
      [-standing - OVERRUN, behind, height],
      [1, 0, 0]
    ),
    metal = collar.cut(hole),
    dark = makeCylinder(bore / 2, OVERRUN, [OVERRUN, behind, height], [1, 0, 0])

  return [
    { name: "phones-ring", shape: metal.translate(CENTRING), material: NICKEL },
    { name: "phones-bore", shape: dark.translate(CENTRING), material: INSIDE }
  ]
}

// Seen from behind, a socket's place from the left is the monitor's from its right.
function fromRight(place) {
  return WIDTH - place
}

// A cylinder standing out of the sockets' strip toward the back, from inside it.
function standingOut(diameter, standing, across, height) {
  return makeCylinder(
    diameter / 2,
    standing + OVERRUN,
    [across, SOCKET_FACE - OVERRUN, height],
    [0, 1, 0]
  )
}

function buildSocketBodies() {
  const switches = SWITCHES.places.map(function (place) {
      const across = fromRight(place),
        { width, tall, standing, height } = SWITCHES

      return makeBox(
        [across - width / 2, SOCKET_FACE - OVERRUN, height - tall / 2],
        [across + width / 2, SOCKET_FACE + standing, height + tall / 2]
      )
    }),
    phonoBores = Object.values(PHONO_SOCKETS.places).map(function (place) {
      const across = fromRight(place)

      return standingOut(
        PHONO_SOCKETS.bore,
        PHONO_SOCKETS.standing / 2,
        across,
        PHONO_SOCKETS.height
      )
    }),
    dinAcross = fromRight(DIN_SOCKET.place),
    dinInsert = standingOut(
      DIN_SOCKET.ring - 2 * DIN_SOCKET.wall,
      DIN_SOCKET.standing / 2,
      dinAcross,
      DIN_SOCKET.height
    ),
    presets = PRESETS.places.map(function (place) {
      const across = fromRight(place),
        knob = standingOut(PRESETS.diameter, PRESETS.standing, across, PRESETS.height),
        slot = makeBox(
          [
            across - PRESETS.diameter / 2 - OVERRUN,
            SOCKET_FACE + PRESETS.standing - PRESETS.slot.depth,
            PRESETS.height - PRESETS.slot.width / 2
          ],
          [
            across + PRESETS.diameter / 2 + OVERRUN,
            SOCKET_FACE + PRESETS.standing + OVERRUN,
            PRESETS.height + PRESETS.slot.width / 2
          ]
        )

      return knob.cut(slot)
    }),
    all = makeCompound([...switches, ...phonoBores, dinInsert, ...presets])

  return { name: "socket-bodies", shape: all.translate(CENTRING), material: INSIDE }
}

function buildSocketMetal() {
  const sleeves = Object.values(PHONO_SOCKETS.places).map(function (place) {
      const across = fromRight(place),
        outer = standingOut(
          PHONO_SOCKETS.sleeve,
          PHONO_SOCKETS.standing,
          across,
          PHONO_SOCKETS.height
        ),
        inner = standingOut(
          PHONO_SOCKETS.bore,
          PHONO_SOCKETS.standing + OVERRUN,
          across,
          PHONO_SOCKETS.height
        )

      return outer.cut(inner)
    }),
    dinAcross = fromRight(DIN_SOCKET.place),
    ringOuter = standingOut(DIN_SOCKET.ring, DIN_SOCKET.standing, dinAcross, DIN_SOCKET.height),
    ringInner = standingOut(
      DIN_SOCKET.ring - 2 * DIN_SOCKET.wall,
      DIN_SOCKET.standing + OVERRUN,
      dinAcross,
      DIN_SOCKET.height
    ),
    ring = ringOuter.cut(ringInner),
    all = makeCompound([...sleeves, ring])

  return { name: "socket-metal", shape: all.translate(CENTRING), material: NICKEL }
}

// The frame stands on the strip round the opening; inside it the socket's black lines the opening and closes its floor, where the plug's contacts meet.
function buildEuroConnector() {
  const { frame, depth, lining } = EURO_CONNECTOR,
    raised = drawRoundedRectangle(frame.across, frame.tall, frame.radius)
      .translate(EURO_CONNECTOR.middle, EURO_CONNECTOR.height)
      .sketchOnPlane("XZ", -EURO_FRAME_FACE)
      .extrude(frame.standing + OVERRUN),
    hole = euroPrism(lining, EURO_FRAME_FACE - depth - lining - OVERRUN, EURO_FRAME_FACE + OVERRUN),
    framed = raised.cut(hole),
    cup = euroPrism(lining, EURO_FRAME_FACE - depth - lining, EURO_FRAME_FACE),
    opening = euroPrism(0, EURO_FRAME_FACE - depth, EURO_FRAME_FACE + OVERRUN),
    lined = cup.cut(opening)

  return [
    { name: "euro-connector-frame", shape: framed.translate(CENTRING), material: CABINET },
    { name: "euro-connector", shape: lined.translate(CENTRING), material: INSIDE }
  ]
}

// AUDIO IN is heard with the INPUT switch at I: "With the INPUT I/II switch you can either choose the signal from the phono connectors or from the EURO/DIN connectors" [A], user manual p. 3: https://archive.org/download/philips-cm-8833-user-manual/Philips%20CM8833%20User%20Manual.pdf. There IC801, an HEF4053BP, takes the phono AUDIO into both TDA1013A amplifiers, and SCART 6 and 2 at II [A], service manual p. 4: https://archive.org/download/philipscm8833sm/philipscm8833sm.pdf. Whatever the switch chooses, SCART 15, 11 and 7 reach the TDA3505 through TS211 to TS213, and SCART 16 or RGB STATUS switches it to them, SCART 20 reaches the sync processor through R406, TS405 and TS418, and RGB STATUS shorts the composite video the switch chooses through TS509 [A], pp. 15 and 16; "Pin 20 is also used for the synchronisation signal of a linear RGB input" [A], user manual p. 4. So an RGB picture from the Euroconnector shows, in sync, at I [E], where the rear's own print sets the Euroconnector under INPUT II, as drawn here; the disagreement stands.
// Where each plug stands when it is home, its way out of the back, and the way a lead comes to it round the monitor's left side, by the names the desk joins it by: a SCART plug's shoulder against the Euroconnector's frame, and a phono plug's shell over AUDIO IN's sleeve, the plug's face on the sleeve's end.
function mouths() {
  const audioIn = fromRight(PHONO_SOCKETS.places.audioIn),
    places = {
      "euro-connector-mouth": [EURO_CONNECTOR.middle, EURO_FRAME_FACE, EURO_CONNECTOR.height],
      "audio-in-mouth": [audioIn, SOCKET_FACE + PHONO_SOCKETS.standing, PHONO_SOCKETS.height]
    },
    front = centred([-AROUND, -AROUND, 0]),
    rear = centred([-AROUND, BACK + AROUND, 0])

  return Object.entries(places).flatMap(function ([name, place]) {
    return [
      { name, place: centred(place), turn: 180, parts: [] },
      {
        name: `${name}-way`,
        parts: [
          { name: `${name}-way-front`, place: front, parts: [] },
          { name: `${name}-way-rear`, place: rear, parts: [] }
        ]
      }
    ]
  })
}

// A plate printed on the back, its print laid across it as it is seen from behind.
function buildRearPlate(panel, behind) {
  const { left, right, bottom, top } = panel,
    plate = makeBox([left, behind - PLATE_THICKNESS, bottom], [right, behind, top]),
    mapping = function ([x, , z]) {
      const across = WIDTH - (x - CENTRING[0])

      return [(across - (WIDTH - right)) / (right - left), (top - z) / (top - bottom)]
    }

  return { plate, mapping }
}

function buildSocketsPlate() {
  const { plate, mapping } = buildRearPlate(SOCKET_PANEL, SOCKET_FACE),
    hole = euroPrism(
      EURO_CONNECTOR.lining,
      SOCKET_FACE - OVERRUN - PLATE_THICKNESS,
      SOCKET_FACE + OVERRUN
    ),
    cut = plate.cut(hole)

  return {
    name: SOCKETS_FACE.name,
    shape: cut.translate(CENTRING),
    material: SOCKETS_FACE,
    mapping,
    print: SOCKETS_FACE.name
  }
}

function buildLabelPlate() {
  const { plate, mapping } = buildRearPlate(LABEL_PANEL, DEPTH)

  return {
    name: LABEL_FACE.name,
    shape: plate.translate(CENTRING),
    material: LABEL_FACE,
    mapping,
    print: LABEL_FACE.name
  }
}

function fontSize(capHeight) {
  return capHeight / HEROS_CAP_HEIGHT
}

// A word fitted to its width on its baseline, leaning forward by its slant in degrees.
function drawFittedWord({ word, left, width, capHeight, slant = 0 }, baseline, weight) {
  const size = fontSize(capHeight)

  return `<text transform="translate(${left} ${baseline}) skewX(${-slant})" font-family="${HEROS}" font-size="${size}" font-weight="${weight}" fill="${INK}" textLength="${width}" lengthAdjust="spacingAndGlyphs">${word}</text>`
}

// A line set at Heros's own width, from where it starts or back from where it ends.
function drawSetLine({ line, at, baseline, capHeight, weight, anchor = "start" }) {
  const size = fontSize(capHeight)

  return `<text x="${at}" y="${baseline}" font-family="${HEROS}" font-size="${size}" font-weight="${weight}" fill="${INK}" text-anchor="${anchor}">${line}</text>`
}

// Each print is drawn in its own measurements, x across and y down, and shifted into its panel's frame, so that every figure reads as it was measured.
function drawPanel({ left, right, top, bottom }, backing, drawn) {
  const width = right - left,
    height = bottom - top

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" fill="${backing}"/>`,
    `<g transform="translate(${-left} ${-top})">`,
    drawn,
    "</g>",
    "</svg>"
  ].join("\n")
}

// A front panel's rectangle as its print is drawn, down from the cabinet's top.
function belowTop({ left, right, bottom, top }) {
  return { left, right, top: HEIGHT - top, bottom: HEIGHT - bottom }
}

function drawPhilips() {
  const baseline = HEIGHT - (PHILIPS_WORD.height - PHILIPS_WORD.capHeight / 2),
    left = PHILIPS_WORD.middle - PHILIPS_WORD.width / 2,
    word = drawFittedWord({ ...PHILIPS_WORD, left }, baseline, 700),
    panel = belowTop(PHILIPS_PANEL)

  return drawPanel(panel, PHILIPS_FACE.colour, word)
}

function drawModelName() {
  const baseline = HEIGHT - (MODEL_WORD.height - MODEL_WORD.capHeight / 2),
    word = drawFittedWord(MODEL_WORD, baseline, 700),
    panel = belowTop(MODEL_PANEL)

  return drawPanel(panel, MODEL_FACE.colour, word)
}

const STROKED = `fill="none" stroke="${INK}" stroke-width="${SIGN_STROKE}"`,
  INKED = `fill="${INK}"`

// A cube seen from below about its middle: a hexagon standing on a point, its upper left face blue, its upper right red and its lower green, parted by thin lines of the strip's own colour.
function drawCube([middleAcross, middleDown], radius) {
  function corner(angle) {
    return [
      middleAcross + radius * Math.cos(angle * RADIANS),
      middleDown - radius * Math.sin(angle * RADIANS)
    ]
  }

  const middle = [middleAcross, middleDown],
    faces = [
      { ink: CUBE_INKS.red, corners: [middle, corner(90), corner(30), corner(-30)] },
      { ink: CUBE_INKS.green, corners: [middle, corner(-30), corner(-90), corner(-150)] },
      { ink: CUBE_INKS.blue, corners: [middle, corner(-150), corner(150), corner(90)] }
    ],
    drawn = faces.map(function ({ ink, corners }) {
      const points = corners.map(point => point.join(",")).join(" ")

      return `<polygon points="${points}" fill="${ink}" stroke="${STRIP_FACE.colour}" stroke-width="${radius * 0.12}"/>`
    })

  return drawn.join("\n")
}

// Three cubes in a triangle, one above two, each sharing an edge with the others.
function drawCubes() {
  const radius = CUBES.width / (2 * Math.sqrt(3)),
    down = CUBES.down * STRIP_LENGTH,
    step = (Math.sqrt(3) / 2) * radius,
    cubes = [
      [CUBES.middle, down - 0.75 * radius],
      [CUBES.middle - step, down + 0.75 * radius],
      [CUBES.middle + step, down + 0.75 * radius]
    ],
    drawn = cubes.map(middle => drawCube(middle, radius))

  return drawn.join("\n")
}

// H. centring: a picture within a picture.
function drawCentringSign([across, down], size) {
  const half = size / 2

  return [
    `<rect x="${across - half * 1.25}" y="${down - half}" width="${size * 1.25}" height="${size}" rx="${size * 0.15}" ${STROKED}/>`,
    `<rect x="${across}" y="${down - half * 0.55}" width="${half * 0.95}" height="${half * 1.1}" ${INKED}/>`
  ].join("\n")
}

// Brightness: a sun.
function drawBrightnessSign([across, down], size) {
  const half = size / 2,
    rays = [0, 45, 90, 135, 180, 225, 270, 315].map(function (angle) {
      const cos = Math.cos(angle * RADIANS),
        sin = Math.sin(angle * RADIANS)

      return `<line x1="${across + cos * half * 0.65}" y1="${down + sin * half * 0.65}" x2="${across + cos * half}" y2="${down + sin * half}" ${STROKED}/>`
    })

  return [`<circle cx="${across}" cy="${down}" r="${half * 0.45}" ${STROKED}/>`, ...rays].join("\n")
}

// Contrast: a disc, its right half filled.
function drawContrastSign([across, down], size) {
  const radius = size * 0.425

  return [
    `<circle cx="${across}" cy="${down}" r="${radius}" ${STROKED}/>`,
    `<path d="M ${across} ${down - radius} A ${radius} ${radius} 0 0 1 ${across} ${down + radius} Z" ${INKED}/>`
  ].join("\n")
}

// Colour: a disc with its upper third filled.
function drawColourSign([across, down], size) {
  const radius = size * 0.425,
    startX = across + radius * Math.cos(-150 * RADIANS),
    startY = down + radius * Math.sin(-150 * RADIANS),
    endX = across + radius * Math.cos(-30 * RADIANS),
    endY = down + radius * Math.sin(-30 * RADIANS)

  return [
    `<circle cx="${across}" cy="${down}" r="${radius}" ${STROKED}/>`,
    `<path d="M ${across} ${down} L ${startX} ${startY} A ${radius} ${radius} 0 0 1 ${endX} ${endY} Z" ${INKED}/>`
  ].join("\n")
}

// Volume: a wedge rising to the right.
function drawVolumeSign([across, down], size) {
  const half = size / 2

  return `<path d="M ${across - size * 0.8} ${down + half * 0.6} L ${across + size * 0.8} ${down + half * 0.6} L ${across + size * 0.8} ${down - half * 0.6} Z" ${INKED}/>`
}

// The thumbwheels' signs, left to right as the wheels stand.
const WHEEL_SIGN_DRAWINGS = [
  drawCentringSign,
  drawBrightnessSign,
  drawContrastSign,
  drawColourSign,
  drawVolumeSign
]

// The power sign: a ring open at the top and a bar through the opening.
function drawPowerSign([across, down], size) {
  const radius = size / 2,
    startX = across + radius * Math.cos(-60 * RADIANS),
    startY = down + radius * Math.sin(-60 * RADIANS),
    endX = across + radius * Math.cos(-120 * RADIANS)

  return [
    `<path d="M ${startX} ${startY} A ${radius} ${radius} 0 1 1 ${endX} ${startY}" ${STROKED}/>`,
    `<line x1="${across}" y1="${down - radius * 1.1}" x2="${across}" y2="${down}" ${STROKED}/>`
  ].join("\n")
}

function drawControlStrip() {
  const personal = drawFittedWord(PERSONAL_WORDS, PERSONAL_WORDS.down * STRIP_LENGTH, 400),
    cubes = drawCubes(),
    signs = WHEELS.places.map(function (across, index) {
      const drawSign = WHEEL_SIGN_DRAWINGS[index]

      return drawSign([across, WHEEL_SIGNS.down * STRIP_LENGTH], WHEEL_SIGNS.size)
    }),
    words = BUTTON_WORDS.map(function ({ word, button, from, width, down }) {
      const left = BUTTONS.places[button] + from

      return drawFittedWord(
        { word, left, width, capHeight: BUTTON_CAP_HEIGHT },
        down * STRIP_LENGTH,
        400
      )
    }),
    power = drawPowerSign([POWER_SIGN.middle, POWER_SIGN.down * STRIP_LENGTH], POWER_SIGN.size),
    drawn = [personal, cubes, ...signs, ...words, power].join("\n"),
    panel = { left: STRIP_PANEL.left, right: STRIP_PANEL.right, top: 0, bottom: STRIP_LENGTH }

  return drawPanel(panel, STRIP_FACE.colour, drawn)
}

// The sockets' words are drawn seen from behind, x from the left and y down from the strip's top.
function drawSocketWords() {
  const top = SOCKET_PANEL.top,
    down = height => top - height,
    above = down(SOCKET_SIGNS.above),
    words = SOCKET_WORDS.map(function (fitted) {
      const baseline = down(fitted.baseline)

      return drawFittedWord(fitted, baseline, 400)
    }),
    { left, right, gap, line, foot } = INPUT_BRACKET,
    lineDown = down(line),
    footDown = down(foot),
    bracket = [
      `<polyline points="${left},${footDown} ${left},${lineDown} ${gap[0]},${lineDown}" ${STROKED}/>`,
      `<polyline points="${gap[1]},${lineDown} ${right},${lineDown} ${right},${footDown}" ${STROKED}/>`
    ],
    screen = `<rect x="${SOCKET_SIGNS.screen - 2.2}" y="${above - 1.5}" width="4.4" height="3" rx="0.6" ${STROKED}/>`,
    note = SOCKET_SIGNS.note,
    noted = [
      `<ellipse cx="${note - 0.6}" cy="${above + 1.1}" rx="0.75" ry="0.55" ${INKED}/>`,
      `<polyline points="${note + 0.1},${above + 1.1} ${note + 0.1},${above - 1.6} ${note + 1.1},${above - 0.6}" ${STROKED}/>`
    ],
    presets = SOCKET_SIGNS.presets.map(function ({ across, mark }) {
      const [[fromAcross, fromDown], [toAcross, toDown]] = mark

      return [
        `<rect x="${across - 2.4}" y="${above - 1.8}" width="4.8" height="3.6" rx="0.6" ${STROKED}/>`,
        `<line x1="${across + fromAcross}" y1="${above + fromDown}" x2="${across + toAcross}" y2="${above + toDown}" ${STROKED}/>`
      ].join("\n")
    }),
    drawn = [...words, ...bracket, screen, ...noted, ...presets].join("\n"),
    panel = {
      left: WIDTH - SOCKET_PANEL.right,
      right: WIDTH - SOCKET_PANEL.left,
      top: 0,
      bottom: SOCKET_PANEL.top - SOCKET_PANEL.bottom
    }

  return drawPanel(panel, SOCKETS_FACE.colour, drawn)
}

function escapeXml(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
}

// The label is drawn seen from behind, x from the left and y down from its panel's top.
function drawLabel() {
  const fromLeft = across => WIDTH - across,
    left = fromLeft(STICKER.right),
    right = fromLeft(STICKER.left),
    top = LABEL_PANEL.top - STICKER.top,
    { capHeight, pitch, gap, margin, rule } = STICKER_TYPE,
    lines = [],
    rules = []

  let baseline = top + margin + capHeight

  for (const [index, block] of STICKER_BLOCKS.entries()) {
    const following = index > 0

    if (following) {
      rules.push(
        `<rect x="${left + margin}" y="${baseline - capHeight - (pitch + gap - capHeight) / 2}" width="${right - left - 2 * margin}" height="${rule}" fill="${INK}"/>`
      )
    }

    for (const [row, line] of block.entries()) {
      const weight = row == 0 ? 700 : 400,
        text = escapeXml(line),
        set = drawSetLine({ line: text, at: left + margin, baseline, capHeight, weight })

      lines.push(set)
      baseline += pitch
    }

    baseline += gap
  }

  const plateLeft = fromLeft(TYPE_PLATE.right),
    plateRight = fromLeft(TYPE_PLATE.left),
    plateTop = top + STICKER.tall,
    plateLines = [],
    plateRows = PLATE_LINES.length,
    platePitch = (TYPE_PLATE.tall - 2 * margin) / plateRows

  for (const [row, { line, end = "", capHeight: plateCap, weight }] of PLATE_LINES.entries()) {
    const lineBaseline = plateTop + margin + (row + 1) * platePitch - (platePitch - plateCap) / 2,
      shared = { baseline: lineBaseline, capHeight: plateCap, weight },
      set = drawSetLine({ line, at: plateLeft + margin, ...shared }),
      ended = drawSetLine({ line: end, at: plateRight - margin, anchor: "end", ...shared })

    plateLines.push(set, ended)
  }

  const sticker = `<rect x="${left}" y="${top}" width="${right - left}" height="${STICKER.tall}" fill="${STICKER_GREY}"/>`,
    plate = `<rect x="${plateLeft}" y="${plateTop}" width="${plateRight - plateLeft}" height="${TYPE_PLATE.tall}" fill="${PLATE_CREAM}"/>`,
    drawn = [sticker, ...rules, ...lines, plate, ...plateLines].join("\n"),
    panel = {
      left: fromLeft(LABEL_PANEL.right),
      right: fromLeft(LABEL_PANEL.left),
      top: 0,
      bottom: LABEL_PANEL.top - LABEL_PANEL.bottom
    }

  return drawPanel(panel, LABEL_FACE.colour, drawn)
}

export function buildCm8833() {
  const strip = buildFacePlate(STRIP_PANEL, STRIP_FACE, -STRIP.setBack),
    philips = buildFacePlate(PHILIPS_PANEL, PHILIPS_FACE, 0)

  return {
    tessellation: TESSELLATION,
    parts: [
      buildFrontCabinet(),
      ...buildRearCover(),
      buildFoot(),
      buildPads(),
      buildScreen(),
      buildWheels(),
      buildButtons(),
      buildLamp(),
      ...buildPhones(),
      buildSocketBodies(),
      buildSocketMetal(),
      ...buildEuroConnector(),
      philips,
      strip,
      buildModelPlate(),
      buildSocketsPlate(),
      buildLabelPlate(),
      ...mouths()
    ],
    prints: [
      { name: PHILIPS_FACE.name, language: ENGLISH, svg: drawPhilips(), pixels: PLATE_PIXELS },
      { name: STRIP_FACE.name, language: ENGLISH, svg: drawControlStrip(), pixels: PLATE_PIXELS },
      { name: MODEL_FACE.name, language: ENGLISH, svg: drawModelName(), pixels: PLATE_PIXELS },
      { name: SOCKETS_FACE.name, language: ENGLISH, svg: drawSocketWords(), pixels: PLATE_PIXELS },
      { name: LABEL_FACE.name, language: ENGLISH, svg: drawLabel(), pixels: PLATE_PIXELS }
    ]
  }
}
