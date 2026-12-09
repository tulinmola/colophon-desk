import {
  CPC_PRINTING,
  CPC_WHITE_BORDER,
  SPECTRUM_GREEN,
  SPECTRUM_PRINTING,
  playOnMachine
} from "./tapes.js"
import {
  LIT,
  SLOW_WAIT,
  blank,
  clickAt,
  filesLaidOut,
  greennessAt,
  lightAt,
  pressInBar,
  settled,
  standAs
} from "./desk_scene.js"
import { expect, test } from "@playwright/test"
import archive from "./archive.js"

// Where the lid and two of the keys stand on the canvas in the 464's
// datacorder's view, and a place on the monitor's glass where the border shows;
// and where the +2's door and its PLAY stand in its own, and a place in the
// middle of the CM8833's glass; as fractions of its size.
const LID = { x: 0.5, y: 0.42 },
  PLAY = { x: 0.41, y: 0.81 },
  STOP_EJECT = { x: 0.67, y: 0.75 },
  BORDER = { x: 0.5, y: 0.13 },
  DOOR = { x: 0.5, y: 0.35 },
  PLUS2_PLAY = { x: 0.375, y: 0.77 },
  GLASS = { x: 0.5, y: 0.45 }

// A stream writes in ink 1 at start-up, which starts as colour 24, the
// firmware's characters from &3800, mode 1; and a +2 writes in black ink,
// samples 0 and 8, from the characters of the 48K ROM its chip holds in its
// second half: machine.spec.js says where each comes from.
const CPC_TEXT = { pens: [0x0a], matrices: 0x3800, pixel: 2 },
  PLUS2_TEXT = { pens: [0, 8], matrices: 0x4000 + 0x3c00, pixel: 1 }

// Places along the tape, in milliseconds: the image's lead-in is 3 seconds of
// silence, which ends 5.7 seconds in behind the leader tape the emulator's
// tzx.c plays first, and the header's record about 2 seconds after it, inside
// the data's leader.
const INTO_LEAD_IN = 4000,
  PAST_HEADER = 8500

// RUN" is CONTROL and the small ENTER, which the user instructions give for
// loading the first program on a tape, and the firmware then asks for PLAY and
// a key: https://archive.org/details/cpc464.en. It empties the keyboard as it
// asks, so the key waits a second behind.
const RUN_TAPE = [["ControlLeft", "NumpadEnter"], 1000, "Space"]

// The +2 starts up at its menu with its first choice, Tape Loader, standing
// lit, and ENTER takes it.
const TAPE_LOADER = ["Enter"]

function playOn464(page, { windTo, playing }) {
  return playOnMachine(page, {
    computer: "cpc464",
    tape: CPC_PRINTING,
    windTo,
    strokes: RUN_TAPE,
    playing,
    reading: CPC_TEXT
  })
}

test("a 464 loads the program on a tape while PLAY holds the head on it, and not before", async function ({
  page
}) {
  await blank(page)

  const [waiting, played] = await playOn464(page, { playing: [false, true] })

  expect(waiting.shown).toContain("Press PLAY then any key:")
  expect(waiting.shown).not.toContain("LOADED")
  expect(played.shown).toContain("LOADED")
})

test("a tape wound into its lead-in still loads, and one wound past its header has nothing to load", async function ({
  page
}) {
  await blank(page)

  const [intoLeadIn] = await playOn464(page, { windTo: INTO_LEAD_IN, playing: [true] }),
    [pastHeader] = await playOn464(page, { windTo: PAST_HEADER, playing: [true] })

  expect(intoLeadIn.shown).toContain("LOADED")
  expect(pastHeader.shown).not.toContain("LOADED")
})

test("a +2's Tape Loader loads the program on a tape while PLAY holds the head on it, and not before", async function ({
  page
}) {
  await blank(page)

  const [waiting, played] = await playOnMachine(page, {
    computer: "spectrumplus2",
    tape: SPECTRUM_PRINTING,
    strokes: TAPE_LOADER,
    playing: [false, true],
    reading: PLUS2_TEXT
  })

  expect(waiting.shown).not.toContain("LOADED")
  expect(played.shown).toContain("LOADED")
})

async function standListening(page) {
  const laidOut = filesLaidOut(page)

  await page.emulateMedia({ reducedMotion: "reduce" })
  await standAs(page, 'computer="cpc464" monitor="ctm644"')
  await pressInBar(page, "Datacorder")

  return laidOut
}

async function chooseAtLid(page, laidOut, file) {
  laidOut.push(file)
  await clickAt(page, LID)
}

test("a tape chosen at the lid goes into the datacorder, and the program on it runs once PLAY is pressed", async function ({
  page
}) {
  const allowed = SLOW_WAIT.timeout * 6

  test.setTimeout(allowed)

  const laidOut = await standListening(page),
    controls = page.locator("colophon-desk-controls"),
    held = page.locator(".holder[data-view='datacorder'] output")

  await chooseAtLid(page, laidOut, CPC_WHITE_BORDER)
  await expect(held).toHaveText("border.cdt")
  await pressInBar(page, "Screen")

  const dark = await lightAt(page, BORDER)

  await controls.focus()
  await page.keyboard.down("Control")
  await page.keyboard.press("NumpadEnter")
  await page.keyboard.up("Control")
  await settled(page)
  await pressInBar(page, "Datacorder")
  await clickAt(page, PLAY)
  await pressInBar(page, "Screen")
  await page.keyboard.press("Space")
  await expect.poll(() => lightAt(page, BORDER), { timeout: allowed }).toBeGreaterThan(dark + LIT)
})

// What green must stand above the red and the blue beside it before the glass
// counts as green: a Spectrum never shows it while it loads, its border "red"
// and "cyan" for a leader, and "blue and yellow" for data [C], LD-BYTES:
// https://skoolkid.github.io/rom/asm/0556.html, and its paper white.
const GREENER = 40

test("a tape chosen at a +2's door goes into its datacorder, and the program on it runs once PLAY is pressed", async function ({
  page
}) {
  const allowed = SLOW_WAIT.timeout * 6

  test.setTimeout(allowed)

  const laidOut = filesLaidOut(page),
    controls = page.locator("colophon-desk-controls"),
    held = page.locator(".holder[data-view='datacorder'] output")

  await page.emulateMedia({ reducedMotion: "reduce" })
  await standAs(page, 'computer="spectrumplus2" monitor="cm8833"')
  await pressInBar(page, "Datacorder")
  laidOut.push(SPECTRUM_GREEN)
  await clickAt(page, DOOR)
  await expect(held).toHaveText("green.tap")
  await controls.focus()
  await page.keyboard.press("Enter")
  await clickAt(page, PLUS2_PLAY)
  await pressInBar(page, "Screen")
  await expect.poll(() => greennessAt(page, GLASS), { timeout: allowed }).toBeGreaterThan(GREENER)
})

test("a file that is not a tape is refused", async function ({ page }) {
  const laidOut = await standListening(page),
    notice = page.locator("output[name='datacorder']"),
    notATape = { ...CPC_WHITE_BORDER, name: "notes.cdt", buffer: Buffer.from("notes") }

  await chooseAtLid(page, laidOut, notATape)
  await expect(notice).toHaveText(
    "notes.cdt was refused: carries no .cdt signature, and a bare .tap is a Spectrum's alone"
  )
})

test("an archive holding a tape puts that tape in, under its own name", async function ({ page }) {
  const laidOut = await standListening(page),
    held = page.locator(".holder[data-view='datacorder'] output"),
    zipped = archive("cpc-power.zip", [
      { name: "readme.txt", contents: Buffer.from("notes") },
      { name: "BORDER.CDT", contents: CPC_WHITE_BORDER.buffer }
    ])

  await chooseAtLid(page, laidOut, zipped)
  await expect(held).toHaveText("BORDER.CDT", SLOW_WAIT)
})

test("an archive holding a tape, dropped on a 464 with a DDI-1 beside it, goes into the datacorder", async function ({
  page
}) {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await standAs(page, 'computer="cpc464" monitor="ctm644" drive="ddi1"')

  const controls = page.locator("colophon-desk-controls"),
    held = page.locator(".holder[data-view='datacorder'] output"),
    zipped = archive("cpc-power.zip", [{ name: "BORDER.CDT", contents: CPC_WHITE_BORDER.buffer }]),
    bytes = Array.from(zipped.buffer),
    carried = await page.evaluateHandle(
      function ([name, contents]) {
        const transfer = new DataTransfer(),
          file = new File([new Uint8Array(contents)], name)

        transfer.items.add(file)

        return transfer
      },
      [zipped.name, bytes]
    )

  await controls.dispatchEvent("dragenter", { dataTransfer: carried })
  await controls.dispatchEvent("drop", { dataTransfer: carried })
  await expect(held).toHaveText("BORDER.CDT", SLOW_WAIT)
})

test("STOP/EJECT lets PLAY up first, and only pressed again opens the lid", async function ({
  page
}) {
  const laidOut = await standListening(page),
    held = page.locator(".holder[data-view='datacorder'] output")

  await chooseAtLid(page, laidOut, CPC_WHITE_BORDER)
  await expect(held).toHaveText("border.cdt")
  await clickAt(page, PLAY)
  await clickAt(page, STOP_EJECT)
  await expect(held).toHaveText("border.cdt")
  await clickAt(page, STOP_EJECT)
  await expect(held).toHaveText("empty")
})

test("with nothing down, STOP/EJECT opens the lid at once", async function ({ page }) {
  const laidOut = await standListening(page),
    held = page.locator(".holder[data-view='datacorder'] output")

  await chooseAtLid(page, laidOut, CPC_WHITE_BORDER)
  await expect(held).toHaveText("border.cdt")
  await clickAt(page, STOP_EJECT)
  await expect(held).toHaveText("empty")
})
