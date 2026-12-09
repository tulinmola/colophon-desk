import { expect, test } from "@playwright/test"

// The most of its own time the machine runs in one frame, as src/js/emulator/machine.js caps it, and
// a boot long enough for every machine here to stand at its prompt.
const FRAME_MILLISECONDS = 80,
  BOOT_MILLISECONDS = 2400

const BOOTING = { width: 320, height: 200 },
  UPRIGHT = { width: 390, height: 844 },
  TURNED = { width: 844, height: 390 },
  UNDER_THE_FINGERS = { x: 0, y: 340, width: 390, height: 504 }

async function arrived(page) {
  await expect(page.locator("main")).toHaveAttribute("aria-busy", "false")
}

// The canvas is resized on the browser's own frames, which the page's clock
// does not drive, and resizing clears it: a frame stepped before then is lost.
async function sized(page) {
  await page.waitForFunction(function () {
    const canvas = document.querySelector("main > canvas"),
      { width } = canvas.getBoundingClientRect()

    return canvas.width == Math.floor(width * devicePixelRatio)
  })
}

// A fast-forward draws one frame however far it goes.
async function run(page, milliseconds) {
  for (let ran = 0; ran < milliseconds; ran += FRAME_MILLISECONDS) {
    await page.clock.fastForward(FRAME_MILLISECONDS)
  }
}

async function switchedOn(page, computer, choices = []) {
  await page.clock.install()
  await page.goto(`/?computer=${computer}`)
  await arrived(page)

  const now = await page.evaluate(() => Date.now())

  // The clock cannot be stopped in its past, so it stops a moment ahead.
  await page.clock.pauseAt(now + 1000)

  for (const choice of choices) {
    await page.getByRole("radio", { name: choice }).check()
  }

  await page.getByRole("button", { name: "Switch on" }).click()
  await expect(page.locator("colophon-desk-controls .bar")).toBeVisible()

  const viewport = page.viewportSize()

  await page.setViewportSize(BOOTING)
  await run(page, BOOT_MILLISECONDS)
  await page.setViewportSize(viewport)
  await sized(page)
}

test("the line-up", async function ({ page }) {
  await page.goto("/")
  await arrived(page)
  await expect(page).toHaveScreenshot("line-up.webp")
})

test("a CPC 464 being set up", async function ({ page }) {
  await page.goto("/?computer=cpc464")
  await arrived(page)
  await expect(page).toHaveScreenshot("set-up.webp")
})

test("a CPC 6128 switched on before its CTM644", async function ({ page }) {
  await switchedOn(page, "cpc6128")
  await run(page, FRAME_MILLISECONDS)
  await expect(page).toHaveScreenshot("switched-on.webp")
})

test("a CPC 464's keys from above, beside the names yours give them", async function ({ page }) {
  await switchedOn(page, "cpc464")
  await page.getByRole("button", { name: "Keys", exact: true }).click()
  await run(page, FRAME_MILLISECONDS)
  await expect(page).toHaveScreenshot("keys.webp")
})

test("Picture open beside the glass of a CPC 664's GT65", async function ({ page }) {
  await switchedOn(page, "cpc664", ["GT65"])
  await page.getByRole("button", { name: "Picture", exact: true }).click()
  await page.getByRole("button", { name: "Screen", exact: true }).click()
  await run(page, FRAME_MILLISECONDS)
  await expect(page).toHaveScreenshot(["figures", "picture.webp"])
})

test.describe("on a phone", function () {
  test.use({ hasTouch: true, isMobile: true })

  test("a ZX Spectrum 48K's keys under the fingers, upright and turned", async function ({ page }) {
    const typing = page.locator("colophon-desk-controls .bar button[name='typing']"),
      keyboard = page.locator("colophon-keyboard")

    await page.setViewportSize(UPRIGHT)
    await switchedOn(page, "spectrum48")
    await typing.tap()
    await expect(keyboard).toBeVisible()
    await run(page, FRAME_MILLISECONDS)
    await expect(page).toHaveScreenshot("phone-upright.webp", { clip: UNDER_THE_FINGERS })
    await page.setViewportSize(TURNED)
    await sized(page)
    await run(page, FRAME_MILLISECONDS)
    await expect(page).toHaveScreenshot("phone-turned.webp")
  })
})
