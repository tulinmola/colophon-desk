import { SLOW_WAIT, pointAt, scene, settled, stand, standAs } from "./desk_scene.js"
import { expect, test } from "@playwright/test"

test("the desk lays a canvas the size of itself", async function ({ page }) {
  await page.goto("/desk.html")

  const desk = page.locator("colophon-desk"),
    canvas = desk.locator("canvas")

  await expect(canvas).toBeVisible()

  const deskBox = await desk.boundingBox(),
    canvasBox = await canvas.boundingBox()

  expect(canvasBox.width).toBeCloseTo(deskBox.width, 0)
  expect(canvasBox.height).toBeCloseTo(deskBox.height, 0)
})

test("the desk stands once its machine has booted", async function ({ page }) {
  await page.goto("/desk.html")

  const options = page.locator("colophon-options")

  await expect(options).toBeVisible({ timeout: 30000 })
})

test("a desk fetches its models while its firmware is still coming", async function ({ page }) {
  const fetched = []

  page.on("request", function (request) {
    const url = request.url(),
      { pathname } = new URL(url),
      model = pathname.endsWith(".glb") && request.resourceType() == "fetch",
      name = pathname.split("/").at(-1)

    if (model) {
      fetched.push(name)
    }
  })
  await page.route("**/*.rom", function () {})
  await page.goto("/desk.html")

  await expect
    .poll(() => fetched.toSorted(), SLOW_WAIT)
    .toEqual(["cf2.glb", "cpc6128.glb", "ctm644.glb"])
})

test("a desk whose firmware could not be fetched says so, and trying again stands it afresh", async function ({
  page
}) {
  const loading = page.locator("colophon-loading")

  await page.route("**/*.rom", route => route.fulfill({ status: 404 }))
  await page.goto("/desk.html")

  await expect(loading.locator("output")).toHaveText("The firmware could not be loaded.", SLOW_WAIT)

  await page.unroute("**/*.rom")
  await loading.getByRole("button", { name: "Try again" }).click()

  await expect(page.locator("colophon-options")).toBeVisible(SLOW_WAIT)
  await expect(page.locator("colophon-desk")).toHaveCount(1)
  await expect(page.locator("colophon-desk canvas")).toHaveCount(1)
  await expect(page.locator("colophon-loading")).toBeHidden()
})

// Nothing on this machine moves on its own at the prompt, so a picture that
// changed has been typed on.
test("a keystroke let go of within the frame still reaches the machine", async function ({ page }) {
  const controls = page.locator("colophon-desk-controls")

  await stand(page)
  await controls.focus()

  const quiet = await settled(page)

  await page.keyboard.press("KeyA")

  await expect
    .poll(async function () {
      const typed = await scene(page)

      return typed.equals(quiet)
    }, SLOW_WAIT)
    .toBe(false)
})

test("the options keep their own arrow keys, which the machine also reads", async function ({
  page
}) {
  await page.goto("/desk.html")

  const options = page.locator("colophon-options"),
    travel = options.locator("input[name='keyTravel']")

  await expect(options).toBeVisible({ timeout: 30000 })
  await options.getByRole("button", { name: "Options" }).click()

  const before = await travel.inputValue()

  await travel.focus()
  await page.keyboard.press("ArrowRight")

  expect(await travel.inputValue()).not.toBe(before)
})

test("a desk laid again lays one canvas, not two", async function ({ page }) {
  await page.goto("/desk.html")

  const desk = page.locator("colophon-desk"),
    canvas = desk.locator("canvas")

  await expect(canvas).toBeVisible()

  await desk.evaluate(function (element) {
    element.remove()
    document.body.append(element)
  })

  await expect(canvas).toHaveCount(1)
})

// The monitor's glass once the machine has started up, on the desk's own page
// asking for the language given.
async function startUpIn(page, language) {
  await page.unrouteAll()
  await page.route("**/desk.html", async function (route) {
    const response = await route.fetch(),
      markup = await response.text(),
      body = markup.replace("<colophon-desk", `<colophon-desk language="${language}"`)

    return route.fulfill({ response, body })
  })
  await stand(page)
  await page.locator("colophon-desk").getByRole("button", { name: "The monitor" }).click()

  return settled(page)
}

test("each language starts a machine of its own", async function ({ page }) {
  test.setTimeout(120000)

  const pictures = []

  for (const language of ["en", "es", "fr", "de"]) {
    const picture = await startUpIn(page, language)

    pictures.push(picture)
  }

  for (const [index, picture] of pictures.entries()) {
    const later = pictures.slice(index + 1),
      alike = later.some(other => other.equals(picture))

    expect(alike).toBe(false)
  }
})

test("a display the desk does not run the computer with is refused", async function ({ page }) {
  const errors = []

  page.on("pageerror", error => errors.push(error.message))
  await page.route("**/desk.html", async function (route) {
    const response = await route.fetch(),
      markup = await response.text(),
      body = markup.replace('monitor="ctm644"', 'monitor="cm8833"')

    return route.fulfill({ response, body })
  })
  await page.goto("/desk.html")

  await expect
    .poll(() => errors, SLOW_WAIT)
    .toContain("The desk does not run the cpc6128 with the cm8833")
  await expect(page.locator("colophon-desk-controls")).toHaveCount(0)
})

test("a desk before a television names its views for the set", async function ({ page }) {
  const desk = page.locator("colophon-desk")

  await page.route("**/desk.html", async function (route) {
    const response = await route.fetch(),
      markup = await response.text(),
      body = markup.replace('monitor="ctm644"', 'television="kv1400"')

    return route.fulfill({ response, body })
  })
  await page.goto("/desk.html")
  await expect(desk.getByRole("button", { name: "The television" })).toBeVisible(SLOW_WAIT)
  await expect(desk.getByRole("button", { name: "The computer and television" })).toBeVisible()
  await expect(desk.getByRole("button", { name: "The monitor" })).toHaveCount(0)
})

// Whether each delivery the desk hands its sound card moves at all, counted
// where it is handed over.
function overhear(page) {
  return page.addInitScript(function () {
    const Delivered = window.AudioWorkletNode

    window.overheard = []
    window.AudioWorkletNode = class extends Delivered {
      constructor(...given) {
        super(...given)

        const post = this.port.postMessage.bind(this.port)

        this.port.postMessage = function (message, transfer) {
          const delivery = message.kind == "samples"

          if (delivery) {
            const { samples, length } = message,
              [first] = samples,
              moved = samples.subarray(0, length).some(sample => sample != first)

            window.overheard.push(moved)
          }

          return post(message, transfer)
        }
      }
    }
  })
}

test("the machine is heard while its sound is on, and not once it is off", async function ({
  page
}) {
  const controls = page.locator("colophon-desk-controls"),
    sound = controls.getByRole("button", { name: "Sound" }),
    deliveries = () => page.evaluate(() => window.overheard.length)

  await overhear(page)
  await stand(page)
  await controls.focus()
  await settled(page)
  await page.keyboard.type("sound 1,142,300")
  await page.keyboard.press("Enter")

  await expect
    .poll(() => page.evaluate(() => window.overheard.includes(true)), SLOW_WAIT)
    .toBe(true)

  await sound.click()
  await expect(sound).toHaveAttribute("aria-pressed", "false")
  await expect(controls).toBeFocused()
  await settled(page)

  const silenced = await deliveries()

  await settled(page)
  expect(await deliveries()).toBe(silenced)
})

// What the sound card plays, heard beside the speakers it is played to.
function listenIn(page) {
  return page.addInitScript(function () {
    const { connect } = AudioNode.prototype

    window.listening = []
    AudioWorkletNode.prototype.connect = function (destination, ...rest) {
      const analyser = new AnalyserNode(this.context)

      window.listening.push(analyser)
      connect.call(this, analyser)

      return connect.call(this, destination, ...rest)
    }
  })
}

// Whether what the sound card last played is sound, neither silence nor a
// number lost on the way.
function playing(page) {
  return page.evaluate(function () {
    return window.listening.some(function (analyser) {
      const samples = new Float32Array(analyser.fftSize)

      analyser.getFloatTimeDomainData(samples)

      return samples.some(sample => sample != 0 && Number.isFinite(sample))
    })
  })
}

// The +2's firmware clicks at every key, its menu's included. The first press
// is what lets the page sound at all, so the keys go on being pressed until
// one is heard.
test("a +2 before a monitor is heard", async function ({ page }) {
  const controls = page.locator("colophon-desk-controls")

  await listenIn(page)
  await standAs(page, 'computer="spectrumplus2" monitor="cm8833"')
  await expect(controls.getByRole("button", { name: "Sound" })).toHaveAttribute(
    "aria-pressed",
    "true"
  )
  await controls.focus()

  await expect
    .poll(async function () {
      await page.keyboard.press("ArrowDown")

      return playing(page)
    }, SLOW_WAIT)
    .toBe(true)
})

// The 48K's supply in the whole desk's view, as a fraction of the canvas, and
// then in the power's own view, which the first press carries the eye to.
const SUPPLY = { x: 0.699, y: 0.715 },
  SUPPLY_CLOSE = { x: 0.574, y: 0.59 }

test("a 48K has no drive to look at, and its supply is pressed for its power, which comes back when pressed again", async function ({
  page
}) {
  const allowed = SLOW_WAIT.timeout * 4

  test.setTimeout(allowed)

  const desk = page.locator("colophon-desk"),
    whole = desk.getByRole("button", { name: "The whole desk" }),
    turnOff = page.locator("dialog[name='power'] button[value='off']")

  await page.route("**/desk.html", async function (route) {
    const response = await route.fetch(),
      markup = await response.text(),
      body = markup.replace(
        'computer="cpc6128" monitor="ctm644"',
        'computer="spectrum48" television="kv1400"'
      )

    return route.fulfill({ response, body })
  })
  await page.goto("/desk.html")
  await expect(desk.getByRole("button", { name: "The television" })).toBeVisible(SLOW_WAIT)
  await expect(desk.getByRole("button", { name: "The disc drive" })).toBeHidden()

  const supply = await pointAt(page, SUPPLY)

  await page.mouse.click(supply.x, supply.y)
  await turnOff.click()
  await expect(whole).toHaveAttribute("aria-pressed", "false")

  const close = await pointAt(page, SUPPLY_CLOSE)

  await page.mouse.click(close.x, close.y)
  await expect(whole).toHaveAttribute("aria-pressed", "true")
})
