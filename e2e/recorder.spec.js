import {
  CPC_PRINTING,
  CPC_WHITE_BORDER,
  SPECTRUM_GREEN,
  SPECTRUM_PRINTING,
  SPECTRUM_STOPPING,
  playOnMachine
} from "./tapes.js"
import {
  LIT,
  SLOW_WAIT,
  blank,
  clickAt,
  filesLaidOut,
  lightAt,
  pressInBar,
  settled,
  standAs
} from "./desk_scene.js"
import { expect, test } from "@playwright/test"

// Where the lid and PLAY stand on the canvas in the recorder's view, and a
// place on the CTM644's glass where the border shows, as fractions of its
// size.
const LID = { x: 0.47, y: 0.35 },
  PLAY = { x: 0.41, y: 0.75 },
  BORDER = { x: 0.5, y: 0.13 }

// A stream writes in ink 1 at start-up, which starts as colour 24, the
// firmware's characters from &3800, mode 1; and a Spectrum writes in black ink,
// samples 0 and 8, from its 48K ROM's characters: machine.spec.js says where
// each comes from.
const CPC_TEXT = { pens: [0x0a], matrices: 0x3800, pixel: 2 },
  SPECTRUM_TEXT = { pens: [0, 8], matrices: 0x3c00, pixel: 1 }

// LOAD "" on a 48K, as its keys are lettered: J where the cursor stands at K,
// and a quote twice, SYMBOL SHIFT, the browser's CONTROL, with P.
const LOAD_TAPE = ["KeyJ", ["ControlLeft", "KeyP"], ["ControlLeft", "KeyP"], "Enter"]

// A 6128 loads from its disc "Unless |tape is entered" [A], CPC6128 User
// Instructions, Foundation Course ch. 1 p. 76:
// https://archive.org/details/amstrad-cpc-6128-user-manual. | is SHIFT with @,
// and RUN" CONTROL and the small ENTER, after which the firmware asks for PLAY
// and a key, a second behind as it empties the keyboard.
const TAPE_THEN_RUN = [
  ["ShiftLeft", "Backquote"],
  "KeyT",
  "KeyA",
  "KeyP",
  "KeyE",
  "Enter",
  ["ControlLeft", "NumpadEnter"],
  1000,
  "Space"
]

test("a 48K loads the program on a tape while PLAY holds the head on it, and not before", async function ({
  page
}) {
  await blank(page)

  const [waiting, played] = await playOnMachine(page, {
    computer: "spectrum48",
    tape: SPECTRUM_PRINTING,
    strokes: LOAD_TAPE,
    playing: [false, true],
    reading: SPECTRUM_TEXT
  })

  expect(waiting.shown).not.toContain("LOADED")
  expect(played.shown).toContain("LOADED")
})

test("a 48K's tape stands where its image marks a stop, and plays on once PLAY is pressed again", async function ({
  page
}) {
  await blank(page)

  const [stopped, , playedOn] = await playOnMachine(page, {
    computer: "spectrum48",
    tape: SPECTRUM_STOPPING,
    strokes: LOAD_TAPE,
    playing: [true, false, true],
    reading: SPECTRUM_TEXT
  })

  expect(stopped.halted).toBe(true)
  expect(stopped.shown).not.toContain("LOADED")
  expect(playedOn.halted).toBe(false)
  expect(playedOn.shown).toContain("LOADED")
})

test("a 6128 runs a recorder's motor while its firmware reads the tape, and stops it once the program is in", async function ({
  page
}) {
  await blank(page)

  const [reading, loaded] = await playOnMachine(page, {
    computer: "cpc6128",
    tape: CPC_PRINTING,
    strokes: TAPE_THEN_RUN,
    playing: [false, true],
    reading: CPC_TEXT
  })

  expect(reading.motor).toBe(true)
  expect(reading.shown).not.toContain("LOADED")
  expect(loaded.motor).toBe(false)
  expect(loaded.shown).toContain("LOADED")
})

test("a tape chosen at the lid goes into a 6128's recorder, and the program on it runs once |TAPE sends RUN\" to it and PLAY is pressed", async function ({
  page
}) {
  const allowed = SLOW_WAIT.timeout * 6

  test.setTimeout(allowed)

  const laidOut = filesLaidOut(page),
    controls = page.locator("colophon-desk-controls"),
    held = page.locator(".holder[data-view='recorder'] output")

  await page.emulateMedia({ reducedMotion: "reduce" })
  await standAs(page, 'computer="cpc6128" monitor="ctm644" recorder="crc1001"')
  await pressInBar(page, "Recorder")
  laidOut.push(CPC_WHITE_BORDER)
  await clickAt(page, LID)
  await expect(held).toHaveText("border.cdt", SLOW_WAIT)
  await pressInBar(page, "Screen")

  const dark = await lightAt(page, BORDER)

  await controls.focus()
  await page.keyboard.down("Shift")
  await page.keyboard.press("Backquote")
  await page.keyboard.up("Shift")
  await page.keyboard.type("tape")
  await page.keyboard.press("Enter")
  await settled(page)
  await page.keyboard.down("Control")
  await page.keyboard.press("NumpadEnter")
  await page.keyboard.up("Control")
  await settled(page)
  await pressInBar(page, "Recorder")
  await clickAt(page, PLAY)
  await pressInBar(page, "Screen")
  await page.keyboard.press("Space")
  await expect.poll(() => lightAt(page, BORDER), { timeout: allowed }).toBeGreaterThan(dark + LIT)
})

test("a tape chosen at the lid goes into a 48K's recorder", async function ({ page }) {
  const laidOut = filesLaidOut(page),
    held = page.locator(".holder[data-view='recorder'] output")

  test.setTimeout(SLOW_WAIT.timeout * 4)
  await page.emulateMedia({ reducedMotion: "reduce" })
  await standAs(page, 'computer="spectrum48" television="kv1400" recorder="crc1001"')
  await pressInBar(page, "Recorder")
  laidOut.push(SPECTRUM_GREEN)
  await clickAt(page, LID)
  await expect(held).toHaveText("green.tap", SLOW_WAIT)
})
