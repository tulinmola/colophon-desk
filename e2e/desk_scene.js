import { expect } from "@playwright/test"

// The controls hold the focus, which an element hidden would lose, so only
// what they show is hidden.
const SCENE_ONLY = {
  fullPage: true,
  style: `colophon-desk-controls { outline: none !important; }
    colophon-desk-controls > * { visibility: hidden; }`
}

// Where frames are slow the desk takes seconds to stand and a picture seconds
// to take, so a wait on either allows this long.
const SLOW_WAIT = { timeout: 30000 }

// Where the drive's face stands on the canvas in the whole desk's view, as a fraction of its size.
const DRIVE = { x: 0.822, y: 0.7 }

async function stand(page) {
  const bar = page.locator("colophon-desk-controls .bar")

  await page.setViewportSize({ width: 480, height: 360 })
  await page.goto("/desk.html")
  await expect(bar).toBeVisible(SLOW_WAIT)
}

// The desk named by the attributes given, standing in place of the page's own.
async function standAs(page, attributes) {
  await page.route("**/desk.html", async function (route) {
    const response = await route.fetch(),
      markup = await response.text(),
      body = markup.replace('computer="cpc6128" monitor="ctm644"', attributes)

    return route.fulfill({ response, body })
  })
  await stand(page)
}

// Playwright asks the browser to hand it the chooser without waiting for the
// answer, so a click sent straight after listening can reach the browser first,
// which opens its own dialog and cancels it. A page listens once, before the
// desk stands, and goes on listening: a file is laid out for the chooser to
// take, and a chooser that finds none laid out is left standing open.
function filesLaidOut(page) {
  const laidOut = []

  page.on("filechooser", function (chooser) {
    const file = laidOut.shift(),
      offered = file != null

    if (offered) {
      chooser.setFiles(file)
    }
  })

  return laidOut
}

function scene(page, capture = SCENE_ONLY) {
  return page.screenshot(capture)
}

// The machine goes on drawing its prompt after the desk stands, for longer
// where frames are slow: each runs at most 80 ms of the machine's time.
async function settled(page, capture = SCENE_ONLY) {
  let previous = null

  await expect
    .poll(async function () {
      const current = await scene(page, capture),
        still = previous != null && current.equals(previous)

      previous = current

      return still
    }, SLOW_WAIT)
    .toBe(true)

  return previous
}

// A page with nothing on it: the desk fetches a firmware of its own as it
// loads, which would race the routes and the machines a test sets up itself.
async function blank(page) {
  await page.route("**/machine-test", function (route) {
    return route.fulfill({ contentType: "text/html", body: "<!doctype html><html></html>" })
  })

  await page.goto("/machine-test")
}

// A narrow desk keeps the bar's rarer buttons under More.
async function pressInBar(page, name) {
  const button = page.getByRole("button", { name, exact: true }),
    tucked = !(await button.isVisible())

  if (tucked) {
    await page.getByRole("button", { name: "More" }).click()
  }

  await button.click()
}

async function pointAt(page, { x, y }) {
  const box = await page.locator("colophon-desk canvas").boundingBox()

  return { x: box.x + box.width * x, y: box.y + box.height * y }
}

export {
  DRIVE,
  SLOW_WAIT,
  blank,
  filesLaidOut,
  pointAt,
  pressInBar,
  scene,
  settled,
  stand,
  standAs
}
