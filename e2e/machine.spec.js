import { expect, test } from "@playwright/test"
import { blank } from "./desk_scene.js"
import { resolve } from "node:path"

const FIRMWARE = "/js/emulator/firmware.js",
  PROBE = resolve(import.meta.dirname, "picture_probe.js"),
  MACHINE_PROBE = resolve(import.meta.dirname, "machine_probe.js"),
  TEXT_PROBE = resolve(import.meta.dirname, "text_probe.js")

const CPC6128_BYTES = 0x8000,
  PART_BYTES = 0x4000

// Two hardware colour codes far enough apart that no filtering could confuse
// them, and what an eight-bit channel may lose crossing sRGB and back.
const TOP_CODE = 26,
  BOTTOM_CODE = 4,
  ROUNDING = 3

// The firmware's 27 colours by their numbers, as the INKR codes the Gate Array
// takes for them [C], "The Gate Array" (Grim), INKR color-codes:
// http://web.archive.org/web/20260710174425id_/https://www.grimware.org/doku.php/documentations/devices/gatearray
const FIRMWARE_COLOURS = [
    0x14, 0x04, 0x15, 0x1c, 0x18, 0x1d, 0x0c, 0x05, 0x0d, 0x16, 0x06, 0x17, 0x1e, 0x00, 0x1f, 0x0e,
    0x07, 0x0f, 0x12, 0x02, 0x13, 0x1a, 0x19, 0x1b, 0x0a, 0x03, 0x0b
  ],
  [BLACK, BLUE] = FIRMWARE_COLOURS

// A stream writes in ink 1 at start-up [A], SOFT 968 §4.3, and ink 1 starts as
// colour 24 [A], Appendix V:
// https://archive.org/details/SOFT968TheAmstrad6128FirmwareManual
const PEN = FIRMWARE_COLOURS[24]

function readPicture(page, frames, screen) {
  return page.evaluate(
    async function ([url, laid, reading]) {
      const { default: read } = await import(url)

      return read(laid, reading)
    },
    [`/@fs${PROBE}`, frames, screen]
  )
}

// The light an eight-bit sRGB channel stands for.
function lightOf(encoded) {
  const fraction = encoded / 255,
    toe = fraction <= 0.04045

  return toe ? fraction / 12.92 : ((fraction + 0.055) / 1.055) ** 2.4
}

function fetchImage(page, name) {
  return page.evaluate(
    async function ([url, image]) {
      const { default: fetchFirmware } = await import(url)

      try {
        const bytes = await fetchFirmware(image)

        return { length: bytes.length }
      } catch (problem) {
        return { refused: problem.message }
      }
    },
    [FIRMWARE, name]
  )
}

test("an image that is not what it is pinned to is refused", async function ({ page }) {
  await blank(page)
  await page.route("**/*.rom", function (route) {
    return route.fulfill({ body: Buffer.alloc(PART_BYTES) })
  })

  const answer = await fetchImage(page, "cpc6128es")

  expect(answer.refused).toContain("is pinned to")
})

test("an image once fetched is kept, and answers when its sources do not", async function ({
  page
}) {
  await blank(page)

  const fetched = await fetchImage(page, "cpc6128es")

  await page.route("**/*.rom", function (route) {
    return route.abort()
  })

  const kept = await fetchImage(page, "cpc6128es")

  expect(fetched.length).toBe(CPC6128_BYTES)
  expect(kept.length).toBe(CPC6128_BYTES)
})

// The first line a machine shows once it stands at its prompt, read against
// the characters of the firmware image named.
function firstLineOf(page, computer, language, image) {
  return page.evaluate(
    async function ([machineUrl, textUrl, firmwareUrl, chosen, inLanguage, named, pen]) {
      const { default: machineAtPrompt } = await import(machineUrl),
        { default: readText } = await import(textUrl),
        { default: fetchFirmware } = await import(firmwareUrl),
        { cpc } = await machineAtPrompt(chosen, inLanguage),
        firmware = await fetchFirmware(named),
        lines = await readText(cpc.picture, firmware, pen),
        first = lines.find(line => line != "")

      cpc.dispose()

      return first.trim()
    },
    [`/@fs${MACHINE_PROBE}`, `/@fs${TEXT_PROBE}`, FIRMWARE, computer, language, image, PEN]
  )
}

test("a 664 starts up its own firmware, under the name of the maker it was sold by", async function ({
  page
}) {
  await blank(page)

  const english = await firstLineOf(page, "cpc664", "en", "cpc664"),
    german = await firstLineOf(page, "cpc664", "de", "cpc664")

  expect(english).toBe("Amstrad 64K Microcomputer  (v2)")
  expect(german).toBe("Schneider 64K Microcomputer  (v2)")
})

test("a colour code reaches the glass as the Gate Array's own colour, top at the top", async function ({
  page
}) {
  await blank(page)

  const [lit] = await readPicture(page, [[TOP_CODE, BOTTOM_CODE]])

  expect(lit.wantTop).not.toEqual(lit.wantBottom)

  for (let channel = 0; channel < 3; channel++) {
    expect(Math.abs(lit.top[channel] - lit.wantTop[channel])).toBeLessThanOrEqual(ROUNDING)
    expect(Math.abs(lit.bottom[channel] - lit.wantBottom[channel])).toBeLessThanOrEqual(ROUNDING)
  }
})

test("a green screen shows the firmware's colours as greens rising with their numbers, and no red", async function ({
  page
}) {
  await blank(page)

  const frames = FIRMWARE_COLOURS.map(code => [code, code]),
    reads = await readPicture(page, frames, { pins: "LUM" }),
    greens = reads.map(read => read.top[1])

  for (let number = 1; number < greens.length; number++) {
    expect(greens[number]).toBeGreaterThan(greens[number - 1])
  }

  for (const { top } of reads) {
    const [red] = top

    expect(red).toBe(0)
  }
})

test("a green screen driven past its full light keeps its phosphor's hue", async function ({
  page
}) {
  await blank(page)

  const white = FIRMWARE_COLOURS.at(-1),
    frames = [[white, white]],
    hues = []

  for (const settings of [{}, { brightness: 0.4, contrast: 1.2 }]) {
    const [read] = await readPicture(page, frames, { pins: "LUM", settings }),
      [, green, blue] = read.top.map(lightOf)

    hues.push(blue / green)
  }

  const [resting, overdriven] = hues

  expect(overdriven).toBeCloseTo(resting, 1)
})

test("turning a green screen's brightness up parts the paper from black, as a black point set before the tube's curve does", async function ({
  page
}) {
  await blank(page)

  const frames = [[BLUE, BLACK]],
    parted = []

  for (const brightness of [0, 0.25]) {
    const settings = { brightness },
      [read] = await readPicture(page, frames, { pins: "LUM", settings }),
      paper = lightOf(read.top[1]),
      black = lightOf(read.bottom[1])

    parted.push({ black, apart: paper - black })
  }

  const [low, high] = parted

  expect(high.black).toBeGreaterThan(low.black)
  expect(high.apart).toBeGreaterThan(low.apart * 2)
})

// How far a broad field's light, averaged along a span of its line, may stand
// from the monitor's: the set's colour differences keep a ripple at twice the
// subcarrier, a ninth of their swing, which is clipped wherever a channel is
// driven near its full.
const RECEIVED = 0.04

// A span of samples well inside the television's line, and the monitor's
// sample at its middle, the same moment after the line sync.
const SPAN = [960, 1088],
  SPAN_MIDDLE = 544

test("a television shows a broad field of each of the firmware's colours as a monitor does", async function ({
  page
}) {
  await blank(page)

  const frames = FIRMWARE_COLOURS.map(code => [code, code]),
    televised = await readPicture(page, frames, { pins: "RF", across: 2048, down: 312 }),
    monitored = await readPicture(page, frames, { pins: "RGB", across: 1024, down: 312 })

  for (const [number, { topLine }] of televised.entries()) {
    const span = topLine.slice(...SPAN),
      wanted = monitored[number].topLine[SPAN_MIDDLE]

    for (let channel = 0; channel < 3; channel++) {
      const total = span.reduce((sum, texel) => sum + lightOf(texel[channel]), 0),
        mean = total / span.length,
        monitor = lightOf(wanted[channel]),
        difference = Math.abs(mean - monitor)

      expect(difference).toBeLessThanOrEqual(RECEIVED)
    }
  }
})

test("a television loses the detail of eighty columns that it keeps in broad stripes", async function ({
  page
}) {
  await blank(page)

  const white = FIRMWARE_COLOURS.at(-1),
    fine = [BLACK, white],
    broad = [...Array(32).fill(BLACK), ...Array(32).fill(white)],
    reading = { pins: "RF", across: 2048, down: 312 },
    [fineRead, broadRead] = await readPicture(
      page,
      [
        [fine, fine],
        [broad, broad]
      ],
      reading
    )

  // A span of the line well inside the picture.
  function swing({ topLine }) {
    const greens = topLine.slice(600, 1600).map(([, green]) => green)

    return Math.max(...greens) - Math.min(...greens)
  }

  expect(swing(fineRead)).toBeLessThan(swing(broadRead) / 5)
  expect(swing(broadRead)).toBeGreaterThan(150)
})

test("a television's colour crawls about colour edges from one frame to the next, and a monitor's stays", async function ({
  page
}) {
  await blank(page)

  const red = FIRMWARE_COLOURS[6],
    blue = FIRMWARE_COLOURS[2],
    stripes = [...Array(16).fill(red), ...Array(16).fill(blue)],
    frames = [
      [stripes, stripes],
      [stripes, stripes]
    ]

  function largestChange([first, second]) {
    let largest = 0

    for (const [texel, channels] of first.topLine.entries()) {
      for (let channel = 0; channel < 3; channel++) {
        const change = Math.abs(channels[channel] - second.topLine[texel][channel])

        largest = Math.max(largest, change)
      }
    }

    return largest
  }

  const televised = await readPicture(page, frames, { pins: "RF", across: 2048, down: 312 }),
    monitored = await readPicture(page, frames, { pins: "RGB", across: 1024, down: 312 })

  expect(largestChange(televised)).toBeGreaterThan(2)
  expect(largestChange(monitored)).toBe(0)
})

test("turning a television's colour down leaves its picture grey", async function ({ page }) {
  await blank(page)

  const red = FIRMWARE_COLOURS[6],
    frames = [[red, red]],
    [read] = await readPicture(page, frames, { pins: "RF", settings: { colour: 0 } }),
    [redChannel, green, blue] = read.top

  expect(Math.abs(redChannel - green)).toBeLessThanOrEqual(ROUNDING)
  expect(Math.abs(green - blue)).toBeLessThanOrEqual(ROUNDING)
  expect(green).toBeGreaterThan(20)
})

// The 6128's SOUND 1,142 turns channel A over every 1,136 microseconds, a whole
// wave at 440.14Hz, and A joins the socket's left side and not its right:
// colophon-emulator's docs/evidence.en.md and cpc_sound_socket. The machine is
// heard at a rate chosen here.
const SOUND_1_142_300 = [
    "KeyS",
    "KeyO",
    "KeyU",
    "KeyN",
    "KeyD",
    "Space",
    "Digit1",
    "Comma",
    "Digit1",
    "Digit4",
    "Digit2",
    "Comma",
    "Digit3",
    "Digit0",
    "Digit0",
    "Enter"
  ],
  NOTE_HERTZ = 440.14,
  HEARD_RATE = 48000

test("a note the firmware plays is heard on the socket's left side alone, at its pitch", async function ({
  page
}) {
  await blank(page)

  const { left, right } = await page.evaluate(
    async function ([url, codes, rate]) {
      const { default: machineAtPrompt } = await import(url),
        { cpc, run, type } = await machineAtPrompt("cpc6128", "en"),
        sides = [[], []]

      type(codes)
      cpc.listen(rate)

      for (let frame = 0; frame < 50; frame++) {
        run(20)

        const heard = cpc.hear()

        for (let at = 0; at < heard.length; at += 2) {
          sides[0].push(heard[at])
          sides[1].push(heard[at + 1])
        }
      }

      cpc.dispose()

      return { left: sides[0], right: sides[1] }
    },
    [`/@fs${MACHINE_PROBE}`, SOUND_1_142_300, HEARD_RATE]
  )

  const [first] = right,
    middle = (Math.min(...left) + Math.max(...left)) / 2

  let rises = 0

  for (let at = 1; at < left.length; at++) {
    const rose = left[at - 1] < middle && left[at] >= middle

    if (rose) {
      rises++
    }
  }

  const seconds = left.length / HEARD_RATE

  expect(right.every(sample => sample == first)).toBe(true)
  expect(rises / seconds / NOTE_HERTZ).toBeCloseTo(1, 2)
})
