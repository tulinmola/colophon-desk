import { expect, test } from "@playwright/test"
import { blank } from "./desk_scene.js"
import { resolve } from "node:path"

const FIRMWARE = "/js/emulator/firmware.js",
  PROBE = resolve(import.meta.dirname, "picture_probe.js"),
  MACHINE_PROBE = resolve(import.meta.dirname, "machine_probe.js"),
  TEXT_PROBE = resolve(import.meta.dirname, "text_probe.js")

const CPC6128_BYTES = 0x8000,
  PART_BYTES = 0x4000

// Each display's tube, by the type its screen names.
const CTM644_TUBE = "3701B22-TC20",
  GT65_TUBE = "310GNB31",
  KV1400_TUBE = "350LB22",
  CM8833_TUBE = "M34EAQ10X"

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
// https://archive.org/details/SOFT968TheAmstrad6128FirmwareManual. The
// firmware keeps its characters from &3800 [E], read on its image, and starts
// in mode 1, two samples a pixel.
const CPC_TEXT = { pens: [FIRMWARE_COLOURS[24]], matrices: 0x3800, pixel: 2 }

// A Spectrum writes in black ink, samples 0 and 8, bright or not, from its 48K
// ROM's characters, which start from 0x3D00 with the space [E], read on its
// image, a sample a pixel; the +2's 48K ROM is its chip's second half.
const SPECTRUM_TEXT = { pens: [0, 8], matrices: 0x3c00, pixel: 1 },
  PLUS2_TEXT = { ...SPECTRUM_TEXT, matrices: 0x4000 + 0x3c00 }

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

// The lines a machine shows once it stands at its prompt, read against the
// characters of the firmware image named.
function linesOf(page, computer, language, image, text) {
  return page.evaluate(
    async function ([machineUrl, textUrl, firmwareUrl, chosen, inLanguage, named, reading]) {
      const { default: machineAtPrompt } = await import(machineUrl),
        { default: readText } = await import(textUrl),
        { default: fetchFirmware } = await import(firmwareUrl),
        { machine } = await machineAtPrompt(chosen, inLanguage),
        firmware = await fetchFirmware(named),
        lines = await readText(machine.picture, firmware, reading)

      machine.dispose()

      return lines.map(line => line.trim()).filter(line => line != "")
    },
    [`/@fs${MACHINE_PROBE}`, `/@fs${TEXT_PROBE}`, FIRMWARE, computer, language, image, text]
  )
}

test("a 464 starts up the firmware its keys were lettered for", async function ({ page }) {
  await blank(page)

  const [english] = await linesOf(page, "cpc464", "en", "cpc464", CPC_TEXT),
    [spanish] = await linesOf(page, "cpc464", "es", "cpc464es", CPC_TEXT),
    [french] = await linesOf(page, "cpc464", "fr", "cpc464fr", CPC_TEXT)

  expect(english).toBe("Amstrad 64K Microcomputer  (v1)")
  expect(spanish).toBe("Amstrad 64K Microcomputer  (s1)")
  expect(french).toBe("Amstrad 64K Microcomputer  (f1)")
})

test("a 664 starts up its own firmware, under the name of the maker it was sold by", async function ({
  page
}) {
  await blank(page)

  const [english] = await linesOf(page, "cpc664", "en", "cpc664", CPC_TEXT),
    [german] = await linesOf(page, "cpc664", "de", "cpc664", CPC_TEXT)

  expect(english).toBe("Amstrad 64K Microcomputer  (v2)")
  expect(german).toBe("Schneider 64K Microcomputer  (v2)")
})

test("a 48K starts up its own firmware, Sinclair's", async function ({ page }) {
  await blank(page)

  const lines = await linesOf(page, "spectrum48", "en", "spectrum48", SPECTRUM_TEXT)

  expect(lines).toEqual(["1982 Sinclair Research Ltd"])
})

test("a +2 starts up at its menu, in Spanish where it was sold in Spain", async function ({
  page
}) {
  await blank(page)

  const english = await linesOf(page, "spectrumplus2", "en", "spectrumplus2", PLUS2_TEXT),
    spanish = await linesOf(page, "spectrumplus2", "es", "spectrumplus2es", PLUS2_TEXT)

  expect(english).toContain("Tape Loader")
  expect(spanish).toContain("Carg. cinta")
})

// The keys held once the browser's arrow key has gone down for a frame: a
// key by its place, and a key closing a shift with its own place after all of
// those, by that place.
function heldForArrow(page, computer) {
  return page.evaluate(
    async function ([url, chosen]) {
      const { default: machineAtPrompt } = await import(url),
        { machine, run } = await machineAtPrompt(chosen, "en"),
        places = machine.keys.length / 2,
        held = []

      for (const key of machine.keyMatrix.ArrowLeft) {
        machine.pressKey(key)
      }

      run(20)

      for (const [at, down] of machine.keys.entries()) {
        if (down) {
          held.push(at < places ? { place: at } : { added: at - places })
        }
      }

      machine.dispose()

      return held
    },
    [`/@fs${MACHINE_PROBE}`, computer]
  )
}

// Places in a Spectrum's matrix, as the emulator's SPECTRUM_KEY numbers them.
const CAPS_SHIFT = 0,
  FIVE = 28

test("a +2's own arrow key goes down alone, where a 48K's arrow is CAPS SHIFT and 5 held together", async function ({
  page
}) {
  await blank(page)

  const plus2 = await heldForArrow(page, "spectrumplus2"),
    spectrum48 = await heldForArrow(page, "spectrum48")

  expect(plus2).toEqual([{ added: FIVE }])
  expect(spectrum48).toEqual([{ place: CAPS_SHIFT }, { place: FIVE }])
})

// The menu's 128 BASIC, given a second to stand before it reads the keys.
const PLUS2_EDITOR = ["ArrowDown", "Enter", 1000]

// The line a +2's 128 BASIC shows once the strokes given are typed on it, and
// then those given with SHIFT held through them, its cursor carried past the
// line's end, where it hides nothing, before it is read.
function lineOnPlus2(page, typed, shifted) {
  return page.evaluate(
    async function ([machineUrl, textUrl, firmwareUrl, editor, before, held, reading]) {
      const { default: machineAtPrompt } = await import(machineUrl),
        { default: readText } = await import(textUrl),
        { default: fetchFirmware } = await import(firmwareUrl),
        { machine, type } = await machineAtPrompt("spectrumplus2", "en"),
        firmware = await fetchFirmware("spectrumplus2"),
        [shift] = machine.keyMatrix.ShiftLeft

      type([...editor, ...before])
      machine.pressKey(shift)
      type(held)
      machine.releaseKey(shift)
      type(["ArrowRight"])

      const lines = await readText(machine.picture, firmware, reading)

      machine.dispose()

      return lines.map(line => line.trim()).filter(line => line != "")
    },
    [
      `/@fs${MACHINE_PROBE}`,
      `/@fs${TEXT_PROBE}`,
      FIRMWARE,
      PLUS2_EDITOR,
      typed,
      shifted,
      PLUS2_TEXT
    ]
  )
}

test("a +2's arrow moves its cursor, and a SHIFT held through it stays held", async function ({
  page
}) {
  await blank(page)

  const moved = await lineOnPlus2(page, ["KeyA", "KeyB", "ArrowLeft", "KeyC"], []),
    shifted = await lineOnPlus2(page, ["KeyA"], ["ArrowLeft", "KeyB"])

  expect(moved).toEqual(["acb"])
  expect(shifted).toEqual(["Ba"])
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
    reads = await readPicture(page, frames, { tube: GT65_TUBE }),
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
    const [read] = await readPicture(page, frames, { tube: GT65_TUBE, settings }),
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
      [read] = await readPicture(page, frames, { tube: GT65_TUBE, settings }),
      paper = lightOf(read.top[1]),
      black = lightOf(read.bottom[1])

    parted.push({ black, apart: paper - black })
  }

  const [low, high] = parted

  expect(high.black).toBeGreaterThan(low.black)
  expect(high.apart).toBeGreaterThan(low.apart * 2)
})

// A +2's sample is the ULA's four bits, brightness over green, red and blue,
// and every one of them laid in turn.
const PLUS2_BRIGHT = 0b1000,
  PLUS2_GUNS = [0b0010, 0b0100, 0b0001],
  PLUS2_SAMPLES = Array.from({ length: 16 }, (_unused, sample) => [sample, sample]),
  BEFORE_CM8833 = { tube: CM8833_TUBE, computer: "spectrumplus2" }

async function lightBeforeCm8833(page, frames, settings = {}) {
  const reads = await readPicture(page, frames, { ...BEFORE_CM8833, settings })

  return reads.map(read => read.top.map(lightOf))
}

test("a +2 before the CM8833 lights each colour by its own guns, lower without BRIGHT, its black black either way and its white the tube's, bluer than red", async function ({
  page
}) {
  await blank(page)

  const light = await lightBeforeCm8833(page, PLUS2_SAMPLES),
    white = light[0b1111]

  expect(light[0]).toEqual([0, 0, 0])
  expect(light[PLUS2_BRIGHT]).toEqual([0, 0, 0])
  expect(white[2]).toBeGreaterThan(white[0])

  for (const [channel, gun] of PLUS2_GUNS.entries()) {
    const own = light[gun],
      brightest = Math.max(...own)

    expect(own[channel]).toBe(brightest)
  }

  for (let colour = 1; colour < PLUS2_BRIGHT; colour++) {
    const normal = light[colour],
      bright = light[colour | PLUS2_BRIGHT]

    for (const [channel, gun] of PLUS2_GUNS.entries()) {
      const lit = (colour & gun) != 0

      if (lit) {
        expect(bright[channel]).toBeGreaterThan(normal[channel])
      }
    }
  }
})

test("a +2's colours without BRIGHT come up to their bright ones on the CM8833 when their level is turned to full, or the tube is driven past its limit", async function ({
  page
}) {
  await blank(page)

  const colours = [0b0110, 0b1110].map(sample => [sample, sample])

  for (const settings of [{ normalLevel: 1 }, { contrast: 1.2 }]) {
    const [normal, bright] = await lightBeforeCm8833(page, colours, settings)

    expect(normal).toEqual(bright)
  }
})

test("turning the CM8833's brightness up lifts a +2's black off nothing", async function ({
  page
}) {
  await blank(page)

  const [black] = await lightBeforeCm8833(page, [[0, 0]], { brightness: 0.25 })

  for (const channel of black) {
    expect(channel).toBeGreaterThan(0)
  }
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
    televised = await readPicture(page, frames, { tube: KV1400_TUBE, across: 2048, down: 312 }),
    monitored = await readPicture(page, frames, { tube: CTM644_TUBE, across: 1024, down: 312 })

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
    reading = { tube: KV1400_TUBE, across: 2048, down: 312 },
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

  const televised = await readPicture(page, frames, { tube: KV1400_TUBE, across: 2048, down: 312 }),
    monitored = await readPicture(page, frames, { tube: CTM644_TUBE, across: 1024, down: 312 })

  expect(largestChange(televised)).toBeGreaterThan(2)
  expect(largestChange(monitored)).toBe(0)
})

// A Spectrum's black and white, as its ULA's samples: brightness off over no
// colour, and over green, red and blue.
const SPECTRUM_BLACK = 0,
  SPECTRUM_WHITE = 0b0111

// The light's departure from grey toward blue or yellow, and toward red or
// cyan, along a line well inside the picture, as eight-bit shares of B and R
// over the luminance.
function departuresOf({ topLine }) {
  const span = topLine.slice(500, 1500)

  let blueward = 0,
    redward = 0

  for (const [red, green, blue] of span) {
    const luma = 0.299 * red + 0.587 * green + 0.114 * blue

    blueward += Math.abs(blue - luma)
    redward += Math.abs(red - luma)
  }

  return { blueward: blueward / span.length, redward: redward / span.length }
}

test("a +2's colour on a television stands still from one frame to the next, its subcarrier being its own clock's", async function ({
  page
}) {
  await blank(page)

  const block = [...Array(16).fill(SPECTRUM_BLACK), ...Array(16).fill(SPECTRUM_WHITE)],
    [first, second] = await readPicture(
      page,
      [
        [block, block],
        [block, block]
      ],
      { tube: KV1400_TUBE, across: 2048, down: 312, computer: "spectrumplus2" }
    )

  expect(second.topLine).toEqual(first.topLine)
})

test("a +2's fine black and white comes out blue and yellow on a television, the red and green cancelled line by line", async function ({
  page
}) {
  await blank(page)

  const fine = [SPECTRUM_BLACK, SPECTRUM_WHITE],
    [read] = await readPicture(page, [[fine, fine]], {
      tube: KV1400_TUBE,
      across: 2048,
      down: 312,
      computer: "spectrumplus2"
    }),
    { blueward, redward } = departuresOf(read)

  expect(blueward).toBeGreaterThan(5 * redward)
  expect(blueward).toBeGreaterThan(40)
})

test("a 48K's colour on a television crawls from one frame to the next, its LM1889's crystal its own", async function ({
  page
}) {
  await blank(page)

  const block = [...Array(16).fill(SPECTRUM_BLACK), ...Array(16).fill(SPECTRUM_WHITE)],
    [first, second] = await readPicture(
      page,
      [
        [block, block],
        [block, block]
      ],
      { tube: KV1400_TUBE, across: 2048, down: 312, computer: "spectrum48" }
    )

  expect(second.topLine).not.toEqual(first.topLine)
})

// A Spectrum's blue, red and green, as its ULA's samples.
const SPECTRUM_PRIMARIES = [
  { sample: 0b0001, strongest: 2 },
  { sample: 0b0010, strongest: 0 },
  { sample: 0b0100, strongest: 1 }
]

for (const [computer, named] of [
  ["spectrum48", "48K"],
  ["spectrumplus2", "+2"]
]) {
  test(`a ${named}'s broad blue, red and green come out blue, red and green on a television`, async function ({
    page
  }) {
    await blank(page)

    const frames = SPECTRUM_PRIMARIES.map(({ sample }) => [sample, sample]),
      reads = await readPicture(page, frames, {
        tube: KV1400_TUBE,
        across: 2048,
        down: 312,
        computer
      })

    for (const [index, { strongest }] of SPECTRUM_PRIMARIES.entries()) {
      const span = reads[index].topLine.slice(...SPAN),
        totals = [0, 1, 2].map(channel => span.reduce((sum, texel) => sum + texel[channel], 0)),
        largest = Math.max(...totals)

      expect(totals.indexOf(largest)).toBe(strongest)
    }
  })
}

test("turning a television's colour down leaves its picture grey", async function ({ page }) {
  await blank(page)

  const red = FIRMWARE_COLOURS[6],
    frames = [[red, red]],
    [read] = await readPicture(page, frames, { tube: KV1400_TUBE, settings: { colour: 0 } }),
    [redChannel, green, blue] = read.top

  expect(Math.abs(redChannel - green)).toBeLessThanOrEqual(ROUNDING)
  expect(Math.abs(green - blue)).toBeLessThanOrEqual(ROUNDING)
  expect(green).toBeGreaterThan(20)
})

// What a machine at its prompt before the kind of display given sounds for a
// second once the strokes given are typed, a list of samples a channel, heard
// at a rate chosen here.
const HEARD_RATE = 48000

function heardAfter(page, computer, displayKind, strokes) {
  return page.evaluate(
    async function ([url, chosen, before, typed, rate]) {
      const { default: machineAtPrompt } = await import(url),
        { machine, run, type } = await machineAtPrompt(chosen, "en", before),
        channels = Array.from({ length: machine.soundChannels }, () => [])

      type(typed)
      machine.listen(rate)

      for (let frame = 0; frame < 50; frame++) {
        run(20)

        const heard = machine.hear()

        for (let at = 0; at < heard.length; at++) {
          channels[at % channels.length].push(heard[at])
        }
      }

      machine.dispose()

      return channels
    },
    [`/@fs${MACHINE_PROBE}`, computer, displayKind, strokes, HEARD_RATE]
  )
}

// How often a run of samples rises through its middle, a second.
function pitchOf(samples) {
  const middle = (Math.min(...samples) + Math.max(...samples)) / 2

  let rises = 0

  for (let at = 1; at < samples.length; at++) {
    const rose = samples[at - 1] < middle && samples[at] >= middle

    if (rose) {
      rises++
    }
  }

  return rises / (samples.length / HEARD_RATE)
}

// The 6128's SOUND 1,142 turns channel A over every 1,136 microseconds, a whole
// wave at 440.14Hz, and A joins the socket's left side and not its right:
// colophon-emulator's docs/evidence.en.md and cpc_sound_socket.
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
  SOUND_HERTZ = 440.14

test("a note the firmware plays is heard on the socket's left side alone, at its pitch", async function ({
  page
}) {
  await blank(page)

  const [left, right] = await heardAfter(page, "cpc6128", "monitor", SOUND_1_142_300),
    [first] = right

  expect(right.every(sample => sample == first)).toBe(true)
  expect(pitchOf(left) / SOUND_HERTZ).toBeCloseTo(1, 2)
})

// BEEP is SYMBOL SHIFT and Z once CAPS SHIFT and SYMBOL SHIFT together have put
// the cursor in E mode, and the comma SYMBOL SHIFT and N, as the 48K's keys are
// lettered. BEEP 2,0 sounds middle C for two seconds, "The duration is given in
// seconds, and the pitch is given in semitones above middle C", tuned "exactly
// the same as on a piano" [A], ZX Spectrum BASIC Programming, ch. 19:
// https://worldofspectrum.org/ZXBasicManual/zxmanchap19.html: 261.63Hz, from the
// A above it at 440Hz [E].
const BEEP_2_0 = [
    ["ShiftLeft", "ControlLeft"],
    ["ControlLeft", "KeyZ"],
    "Digit2",
    ["ControlLeft", "KeyN"],
    "Digit0",
    "Enter"
  ],
  MIDDLE_C_HERTZ = 261.63

test("a 48K's BEEP is heard on its loudspeaker at its pitch", async function ({ page }) {
  await blank(page)

  const [speaker] = await heardAfter(page, "spectrum48", "television", BEEP_2_0)

  expect(pitchOf(speaker) / MIDDLE_C_HERTZ).toBeCloseTo(1, 2)
})

// PLAY "9a": "a" is the A above middle C, and 9 a semibreve, four crotchets
// at "The standard value" of 120 a minute [A], the +2's manual, pp. 118–121:
// https://archive.org/download/sinclair-zx-spectrum-plus-2-manual/Sinclair-ZX-Spectrum-Plus-2-Manual.pdf,
// two seconds of 440Hz played by the sound chip, whose sound reaches the
// television.
const PLAY_9A = [
    ...PLUS2_EDITOR,
    "KeyP",
    "KeyL",
    "KeyA",
    "KeyY",
    "Space",
    "Quote",
    "Digit9",
    "KeyA",
    "Quote",
    "Enter"
  ],
  A_HERTZ = 440

test("a +2's sound chip is heard on what it sends the television, at its pitch", async function ({
  page
}) {
  await blank(page)

  const [television] = await heardAfter(page, "spectrumplus2", "television", PLAY_9A)

  expect(pitchOf(television) / A_HERTZ).toBeCloseTo(1, 2)
})

// BEEP spelt out on the +2's 128 BASIC, whose sound comes from the ULA and not
// the sound chip.
const PLUS2_BEEP_2_0 = [
  ...PLUS2_EDITOR,
  "KeyB",
  "KeyE",
  "KeyE",
  "KeyP",
  "Space",
  "Digit2",
  "Comma",
  "Digit0",
  "Enter"
]

// How far a run of samples swings, from its lowest to its highest.
function swingOf(samples) {
  return Math.max(...samples) - Math.min(...samples)
}

test("a +2 before a monitor is heard at its SOUND socket, where the beeper stands louder and the sound chip quieter than on the television", async function ({
  page
}) {
  test.setTimeout(120000)
  await blank(page)

  const swings = {}

  for (const displayKind of ["television", "monitor"]) {
    const [beeper] = await heardAfter(page, "spectrumplus2", displayKind, PLUS2_BEEP_2_0),
      [chip] = await heardAfter(page, "spectrumplus2", displayKind, PLAY_9A)

    swings[displayKind] = { beeper: swingOf(beeper), chip: swingOf(chip) }
  }

  expect(swings.monitor.beeper).toBeGreaterThan(swings.television.beeper)
  expect(swings.monitor.chip).toBeLessThan(swings.television.chip)
})
