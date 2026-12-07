import {
  DRIVE,
  SLOW_WAIT,
  blank,
  filesLaidOut,
  pointAt,
  pressInBar,
  settled,
  stand,
  standAs
} from "./desk_scene.js"
import { expect, test } from "@playwright/test"
import archive from "./archive.js"
import { resolve } from "node:path"

const FIRMWARE = "/js/emulator/firmware.js",
  MACHINE_PROBE = resolve(import.meta.dirname, "machine_probe.js"),
  TEXT_PROBE = resolve(import.meta.dirname, "text_probe.js")

// Where the eject button stands on the canvas in the drive's view, as a fraction of its size.
const EJECT_BUTTON = { x: 0.698, y: 0.518 }

// The badge over the power lamp, in the whole desk's view and then in its own,
// which the first click carries the eye to.
const BADGE = { x: 0.646, y: 0.643 },
  BADGE_CLOSE = { x: 0.5, y: 0.5 }

// A disc offered while one is in comes out before it goes back in, which takes
// longer than the camera's flight to the drive, so there is a moment with the
// eye already still and the disc still travelling. The wait lands in it.
const MID_JOURNEY = 1000

// The original image layout [C]: a 256-byte disc header naming the tracks and
// their size, then each track's 256-byte header listing its sectors before
// their bytes: https://cpctech.cpcwiki.de/docs/dsk.html
// AMSDOS's DATA format is 40 tracks of nine 512-byte sectors numbered &C1 to
// &C9, no track reserved, formatted with a gap of &52 [A]:
// https://archive.org/details/SOFT968TheAmstrad6128FirmwareManual
// Its filler byte is &E5 at &0A56 of the AMSDOS image the page fetches, in the
// parameter block AMSDOS starts from, which the switch to DATA, its table at
// &05CA, leaves as it stands [E]; SOFT 968 prints #E9, and the disagreement stands.
// A directory entry whose user number is &E5 holds no file, and one that holds
// a file gives its user number, eight letters of name and three of type [C]:
// https://www.seasip.info/Cpm/format22.html
const TRACKS = 40,
  SECTORS = 9,
  SIZE_CODE = 2,
  SECTOR_BYTES = 512,
  FIRST_SECTOR = 0xc1,
  GAP = 0x52,
  FILLER = 0xe5,
  HEADER_BYTES = 0x100,
  TRACK_BYTES = HEADER_BYTES + SECTORS * SECTOR_BYTES,
  SECTOR_INFO_BYTES = 8,
  DIRECTORY = HEADER_BYTES * 2,
  ENTRY_BYTES = 32

function blankDisc() {
  const image = Buffer.alloc(HEADER_BYTES + TRACKS * TRACK_BYTES)

  image.write("MV - CPCEMU Disk-File\r\nDisk-Info\r\n", 0, "latin1")
  image[0x30] = TRACKS
  image[0x31] = 1
  image.writeUInt16LE(TRACK_BYTES, 0x32)

  for (let track = 0; track < TRACKS; track++) {
    const at = HEADER_BYTES + track * TRACK_BYTES

    image.write("Track-Info\r\n", at, "latin1")
    image[at + 0x10] = track
    image[at + 0x14] = SIZE_CODE
    image[at + 0x15] = SECTORS
    image[at + 0x16] = GAP
    image[at + 0x17] = FILLER

    for (let sector = 0; sector < SECTORS; sector++) {
      const info = at + 0x18 + sector * SECTOR_INFO_BYTES

      image[info] = track
      image[info + 2] = FIRST_SECTOR + sector
      image[info + 3] = SIZE_CODE
    }

    image.fill(FILLER, at + HEADER_BYTES, at + TRACK_BYTES)
  }

  return image
}

// An empty file, for user 0, at the head of the directory.
function discHolding(name, type) {
  const image = blankDisc(),
    paddedName = name.padEnd(8),
    paddedType = type.padEnd(3)

  image.fill(0, DIRECTORY, DIRECTORY + ENTRY_BYTES)
  image.write(paddedName, DIRECTORY + 1, "latin1")
  image.write(paddedType, DIRECTORY + 9, "latin1")

  return image
}

const OCTETS = "application/octet-stream",
  BLANK = { name: "blank.dsk", mimeType: OCTETS, buffer: blankDisc() },
  HOLDING = { name: "holding.dsk", mimeType: OCTETS, buffer: discHolding("COLOPHON", "TXT") }

async function standListening(page) {
  const laidOut = filesLaidOut(page)

  await page.emulateMedia({ reducedMotion: "reduce" })
  await stand(page)

  return laidOut
}

async function chooseAtDrive(page, laidOut, file) {
  const drive = await pointAt(page, DRIVE)

  laidOut.push(file)

  return page.mouse.click(drive.x, drive.y)
}

// The machine drops keys typed while it is still drawing its prompt.
async function catalogue(page) {
  const controls = page.locator("colophon-desk-controls"),
    monitor = controls.getByRole("button", { name: "Screen" })

  await settled(page)
  await controls.focus()
  await page.keyboard.type("cat")
  await page.keyboard.press("Enter")
  await monitor.click()

  return settled(page)
}

test("the machine catalogues the disc chosen at the drive", async function ({ page, context }) {
  const allowed = SLOW_WAIT.timeout * 4

  test.setTimeout(allowed)

  const other = await context.newPage(),
    laidOut = await standListening(page),
    otherLaidOut = await standListening(other),
    held = page.locator(".holder[data-view='drive'] output"),
    otherHeld = other.locator(".holder[data-view='drive'] output")

  await chooseAtDrive(page, laidOut, BLANK)
  await chooseAtDrive(other, otherLaidOut, HOLDING)
  await expect(held).toHaveText("blank.dsk", SLOW_WAIT)
  await expect(otherHeld).toHaveText("holding.dsk")

  const catalogued = await catalogue(page),
    holding = await catalogue(other),
    read = !catalogued.equals(holding)

  expect(read).toBe(true)
})

test("a disc image dropped anywhere on the desk goes into drive A", async function ({ page }) {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await stand(page)

  const controls = page.locator("colophon-desk-controls"),
    held = page.locator(".holder[data-view='drive'] output"),
    image = blankDisc(),
    bytes = Array.from(image),
    carried = await page.evaluateHandle(function (disc) {
      const transfer = new DataTransfer(),
        file = new File([new Uint8Array(disc)], "blank.dsk")

      transfer.items.add(file)

      return transfer
    }, bytes),
    dropAllowed = await controls.evaluate(function (element, transfer) {
      const over = new DragEvent("dragover", { dataTransfer: transfer, cancelable: true })

      element.dispatchEvent(over)

      return over.defaultPrevented
    }, carried)

  expect(dropAllowed).toBe(true)
  await controls.dispatchEvent("dragenter", { dataTransfer: carried })
  await controls.dispatchEvent("drop", { dataTransfer: carried })
  await expect(held).toHaveText("blank.dsk", SLOW_WAIT)
})

test("a disc chosen at the drive is named in the bar, and the camera comes back", async function ({
  page
}) {
  const laidOut = await standListening(page),
    held = page.locator(".holder[data-view='drive'] output"),
    whole = page.getByRole("button", { name: "Desk", exact: true })

  await chooseAtDrive(page, laidOut, BLANK)
  await expect(held).toHaveText("blank.dsk", SLOW_WAIT)
  await expect(whole).toHaveAttribute("aria-pressed", "true")
})

test("a disc with a long name leaves every button of the bar within reach, however wide the page", async function ({
  page
}) {
  const allowed = SLOW_WAIT.timeout * 3

  test.setTimeout(allowed)

  const laidOut = await standListening(page),
    held = page.locator(".holder[data-view='drive'] output"),
    sound = page.locator(".bar button[name='sound']"),
    end = page.locator(".bar > :visible").last(),
    named = { ...BLANK, name: "La Abadia Del Crimen (S) (128K) (1988) (CPM) [Original].dsk" }

  await chooseAtDrive(page, laidOut, named)
  await expect(held).toHaveText(named.name)

  for (const width of [1440, 1024, 480]) {
    await page.setViewportSize({ width, height: 720 })
    await expect(end).toBeInViewport({ ratio: 1 })

    const heard = await sound.getAttribute("aria-pressed")

    await pressInBar(page, "Sound")
    await expect(sound).not.toHaveAttribute("aria-pressed", heard)
  }
})

test("the machine keeps the disc it has until the next one reaches the drive", async function ({
  page
}) {
  const laidOut = await standListening(page),
    held = page.locator(".holder[data-view='drive'] output")

  await chooseAtDrive(page, laidOut, BLANK)
  await expect(held).toHaveText("blank.dsk", SLOW_WAIT)
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await chooseAtDrive(page, laidOut, HOLDING)
  await page.waitForTimeout(MID_JOURNEY)
  await expect(held).toHaveText("blank.dsk", SLOW_WAIT)

  const eject = await pointAt(page, EJECT_BUTTON)

  await page.mouse.click(eject.x, eject.y)
  await settled(page)
  await expect(held).toHaveText("empty")
})

test("the disc carries the name of the file it came from, where the drive leaves it showing", async function ({
  page,
  context
}) {
  const allowed = SLOW_WAIT.timeout * 4

  test.setTimeout(allowed)

  const other = await context.newPage(),
    laidOut = await standListening(page),
    otherLaidOut = await standListening(other),
    sorcery = { ...BLANK, name: "sorcery.dsk" },
    elite = { ...BLANK, name: "elite.dsk" }

  await chooseAtDrive(page, laidOut, sorcery)
  await chooseAtDrive(other, otherLaidOut, elite)
  await expect(page.locator(".holder[data-view='drive'] output")).toHaveText("sorcery.dsk")
  await expect(other.locator(".holder[data-view='drive'] output")).toHaveText("elite.dsk")
  await pressInBar(page, "Drive A")
  await pressInBar(other, "Drive A")

  const one = await settled(page),
    theOther = await settled(other),
    written = !one.equals(theOther)

  expect(written).toBe(true)
})

test("an archive holding one disc puts that disc in, under its own name", async function ({
  page
}) {
  const laidOut = await standListening(page),
    held = page.locator(".holder[data-view='drive'] output"),
    zipped = archive("cpcrulez.zip", [
      { name: "readme.txt", contents: Buffer.from("notes") },
      { name: "SORCERY.dsk", contents: blankDisc() }
    ])

  await chooseAtDrive(page, laidOut, zipped)
  await expect(held).toHaveText("SORCERY.dsk")
})

test("an archive holding several discs offers them, and puts in the one chosen", async function ({
  page
}) {
  const laidOut = await standListening(page),
    held = page.locator(".holder[data-view='drive'] output"),
    discs = page.locator("dialog[name='discs'] menu button"),
    zipped = archive("set.zip", [
      { name: "CARA A.dsk", contents: blankDisc() },
      { name: "CARA B.dsk", contents: discHolding("COLOPHON", "TXT") },
      { name: "readme.txt", contents: Buffer.from("notes") }
    ])

  await chooseAtDrive(page, laidOut, zipped)
  await expect(discs).toHaveText(["CARA A.dsk", "CARA B.dsk"])
  await discs.nth(1).click()
  await expect(held).toHaveText("CARA B.dsk")
})

test("an archive holding no disc is refused", async function ({ page }) {
  const laidOut = await standListening(page),
    notice = page.locator("output[name='drive']"),
    zipped = archive("notes.zip", [{ name: "readme.txt", contents: Buffer.from("notes") }])

  await chooseAtDrive(page, laidOut, zipped)
  await expect(notice).toHaveText("notes.zip was refused: it holds no disc")
})

// A name written before archives carried Unicode is in the code page those
// machines shared, and the archive says so by leaving its flag down. Written
// as latin1 here, \u00a5 is the single byte &A5, which that code page reads Ñ.
test("a disc's name is read by the encoding its archive claims", async function ({ page }) {
  const laidOut = await standListening(page),
    discs = page.locator("dialog[name='discs'] menu button"),
    legacy = "A\u00a5O NUEVO.dsk",
    zipped = archive("legacy.zip", [
      { name: "CANCIÓN.dsk", contents: blankDisc() },
      { name: legacy, contents: blankDisc(), unicode: false }
    ])

  await chooseAtDrive(page, laidOut, zipped)
  await expect(discs).toHaveText(["CANCIÓN.dsk", "AÑO NUEVO.dsk"])
})

// An archive is a file from a stranger, and a name in one is whatever bytes
// were written there.
test("a name in an archive cannot put anything of its own in the page", async function ({ page }) {
  const laidOut = await standListening(page),
    discs = page.locator("dialog[name='discs'] menu button"),
    smuggled = `<img src=x onerror="window.smuggled = true">HACK.dsk`,
    zipped = archive("hack.zip", [
      { name: "PLAIN.dsk", contents: blankDisc() },
      { name: smuggled, contents: blankDisc() }
    ])

  await chooseAtDrive(page, laidOut, zipped)
  await expect(discs).toHaveText(["PLAIN.dsk", smuggled])

  const ran = await page.evaluate(() => window.smuggled === true),
    images = await page.locator("dialog[name='discs'] img").count()

  expect({ ran, images }).toEqual({ ran: false, images: 0 })
})

test("an archive whose list of files is damaged is refused", async function ({ page }) {
  const laidOut = await standListening(page),
    notice = page.locator("output[name='drive']"),
    zipped = archive("torn.zip", [{ name: "GAME.dsk", contents: blankDisc() }])

  // The first entry of the directory, with its own mark struck out.
  const directoryAt = zipped.buffer.readUInt32LE(zipped.buffer.length - 6)

  zipped.buffer.writeUInt32LE(0, directoryAt)

  await chooseAtDrive(page, laidOut, zipped)
  await expect(notice).toHaveText("torn.zip was refused: its list of files is damaged")
})

test("a disc is still in the drive when the power comes back", async function ({ page, context }) {
  const allowed = SLOW_WAIT.timeout * 4

  test.setTimeout(allowed)

  const never = await context.newPage(),
    laidOut = await standListening(page),
    neverLaidOut = await standListening(never),
    held = page.locator(".holder[data-view='drive'] output"),
    turnOff = page.locator("dialog[name='power'] button[value='off']")

  await chooseAtDrive(page, laidOut, BLANK)
  await chooseAtDrive(never, neverLaidOut, BLANK)
  await expect(held).toHaveText("blank.dsk", SLOW_WAIT)

  const badge = await pointAt(page, BADGE)

  await page.mouse.click(badge.x, badge.y)
  await turnOff.click()
  await expect(held).toHaveText("blank.dsk", SLOW_WAIT)

  const close = await pointAt(page, BADGE_CLOSE),
    whole = page.getByRole("button", { name: "Desk", exact: true })

  await page.mouse.click(close.x, close.y)
  await expect(whole).toHaveAttribute("aria-pressed", "true")

  const again = await catalogue(page),
    straight = await catalogue(never),
    alike = again.equals(straight)

  expect(alike).toBe(true)
})

test("a machine left on by the answer is still running", async function ({ page }) {
  const allowed = SLOW_WAIT.timeout * 4

  test.setTimeout(allowed)

  const laidOut = await standListening(page),
    held = page.locator(".holder[data-view='drive'] output"),
    leaveOn = page.locator("dialog[name='power'] button[value='']")

  await chooseAtDrive(page, laidOut, BLANK)
  await expect(held).toHaveText("blank.dsk", SLOW_WAIT)

  const badge = await pointAt(page, BADGE)

  await page.mouse.click(badge.x, badge.y)
  await leaveOn.click()

  const controls = page.locator("colophon-desk-controls"),
    waiting = await settled(page)

  await controls.focus()
  await page.keyboard.type("PRINT 1")
  await page.keyboard.press("Enter")

  const answered = await settled(page),
    ran = !answered.equals(waiting)

  expect(ran).toBe(true)
})

test("a file that is not a disc is refused, and the notice says why", async function ({ page }) {
  const laidOut = await standListening(page),
    notice = page.locator("output[name='drive']"),
    notes = { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("Not a disc.") }

  await chooseAtDrive(page, laidOut, notes)
  await expect(notice).toHaveText("notes.txt was refused: the image is shorter than its own header")
  await expect(page.getByLabel("Views").locator("[aria-pressed='true']")).toHaveCount(0)
})

test("an image larger than a disc's room is refused by its size", async function ({ page }) {
  const laidOut = await standListening(page),
    notice = page.locator("output[name='drive']"),
    huge = { name: "huge.dsk", mimeType: OCTETS, buffer: Buffer.alloc(0x400000) }

  await chooseAtDrive(page, laidOut, huge)
  await expect(notice).toHaveText(
    "huge.dsk was refused: the image is larger than the room a disc is given here"
  )
})

test("the eject button leaves the machine as if it had never been given a disc", async function ({
  page,
  context
}) {
  const allowed = SLOW_WAIT.timeout * 4

  test.setTimeout(allowed)

  const never = await context.newPage(),
    laidOut = await standListening(page),
    held = page.locator(".holder[data-view='drive'] output")

  await never.emulateMedia({ reducedMotion: "reduce" })
  await stand(never)
  await chooseAtDrive(page, laidOut, BLANK)
  await expect(held).toHaveText("blank.dsk", SLOW_WAIT)
  await pressInBar(page, "Eject the disc")
  await expect(held).toHaveText("empty")

  const ejected = await catalogue(page),
    empty = await catalogue(never),
    alike = ejected.equals(empty)

  expect(alike).toBe(true)
})

test("a choice cancelled takes the camera back to the view it left", async function ({ page }) {
  await standListening(page)

  const desk = page.locator("colophon-desk"),
    chosen = desk.getByLabel("Views").locator("[aria-pressed='true']"),
    wholeButton = desk.getByRole("button", { name: "Desk", exact: true }),
    fileInput = desk.locator("input[type='file']"),
    drive = await pointAt(page, DRIVE)

  await page.mouse.click(drive.x, drive.y)
  await expect(chosen).toHaveCount(0)

  await fileInput.dispatchEvent("cancel")
  await expect(wholeButton).toHaveAttribute("aria-pressed", "true")
})

// The lamp is lit for the moments an access lasts, too few to photograph, so
// the line that lights it is read from the machine itself, which is run here
// with nothing drawn.
function catalogueOnMachine(page, disc) {
  return page.evaluate(
    async function ([url, encoded]) {
      const { default: machineAtPrompt } = await import(url),
        { machine: cpc, run, type } = await machineAtPrompt("cpc6128", "es")

      if (encoded != null) {
        const decoded = atob(encoded),
          bytes = Uint8Array.from(decoded, letter => letter.charCodeAt(0))

        cpc.insertDisc(bytes)
      }

      const atPrompt = cpc.driveInUse()

      type(["KeyC", "KeyA", "KeyT", "Enter"])

      let lit = false

      for (let frame = 0; frame < 200 && !lit; frame++) {
        run(20)
        lit = cpc.driveInUse()
      }

      cpc.dispose()

      return { atPrompt, lit }
    },
    [`/@fs${MACHINE_PROBE}`, disc]
  )
}

test("the drive's lamp line goes up while the machine reads the disc", async function ({ page }) {
  await blank(page)

  const disc = blankDisc().toString("base64"),
    seen = await catalogueOnMachine(page, disc)

  expect(seen).toEqual({ atPrompt: false, lit: true })
})

// A command that finds no disc names the drive and fails, and the machine's own
// lamp answers the try, because it is the drive's selection that lights it.
test("the drive's lamp line goes up for a try at a drive with no disc in it", async function ({
  page
}) {
  await blank(page)

  const seen = await catalogueOnMachine(page, null)

  expect(seen).toEqual({ atPrompt: false, lit: true })
})

// A stream writes in ink 1 at start-up, which starts as colour 24, the
// firmware's characters from &3800, mode 1: machine.spec.js says where each
// comes from.
const CPC_TEXT = { pens: [0x0a], matrices: 0x3800, pixel: 2 }

// The lines a UK 464 shows once asked for its catalogue, run with nothing
// drawn, beside the drive given.
function catalogueLines(page, drive) {
  return page.evaluate(
    async function ([machineUrl, textUrl, firmwareUrl, beside, reading]) {
      const { default: machineAtPrompt } = await import(machineUrl),
        { default: readText } = await import(textUrl),
        { default: fetchFirmware } = await import(firmwareUrl),
        { machine, type } = await machineAtPrompt("cpc464", "en", "monitor", beside),
        firmware = await fetchFirmware("cpc464")

      type(["KeyC", "KeyA", "KeyT", "Enter", 2000])

      const lines = await readText(machine.picture, firmware, reading)

      machine.dispose()

      return lines.map(line => line.trim()).filter(line => line != "")
    },
    [`/@fs${MACHINE_PROBE}`, `/@fs${TEXT_PROBE}`, FIRMWARE, drive, CPC_TEXT]
  )
}

test("a 464 reads discs only with a DDI-1 beside it", async function ({ page }) {
  await blank(page)

  const alone = await catalogueLines(page, null),
    interfaced = await catalogueLines(page, "ddi1")

  expect(alone).toContain("Press PLAY then any key:")
  expect(interfaced).toContain("Drive A: disc missing")
})

// Where the DDI-1's drive stands on the canvas in the whole desk's view, as a fraction of its size.
const DDI1_DRIVE = { x: 0.82, y: 0.6 }

test("a disc chosen at a DDI-1's drive goes into drive A", async function ({ page }) {
  const laidOut = filesLaidOut(page),
    held = page.locator(".holder[data-view='drive'] output")

  await page.emulateMedia({ reducedMotion: "reduce" })
  await standAs(page, 'computer="cpc464" monitor="ctm644" drive="ddi1"')

  const drive = await pointAt(page, DDI1_DRIVE)

  laidOut.push(BLANK)
  await page.mouse.click(drive.x, drive.y)
  await expect(held).toHaveText("blank.dsk", SLOW_WAIT)
})
