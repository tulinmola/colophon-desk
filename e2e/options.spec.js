import { SLOW_WAIT, scene, settled, stand } from "./desk_scene.js"
import { expect, test } from "@playwright/test"

test("the options turn the tube and put it back", async function ({ page }) {
  const errors = []

  page.on("pageerror", error => errors.push(error.message))
  page.on("console", function (message) {
    const failed = message.type() == "error"

    if (failed) {
      const text = message.text()

      errors.push(text)
    }
  })

  await page.setViewportSize({ width: 480, height: 360 })
  await page.goto("/desk.html")

  const controls = page.locator("colophon-options"),
    capture = { style: "colophon-options { visibility: hidden; }" }

  await expect(controls).toBeVisible()
  await controls.getByRole("button", { name: "Options" }).click()

  const original = await page.screenshot(capture)

  await controls.locator('[name="pictureWidth"]').fill("0.8")

  await expect
    .poll(async function () {
      const adjusted = await page.screenshot(capture)

      return adjusted.equals(original)
    })
    .toBe(false)

  await controls.getByRole("button", { name: "Reset" }).click()

  await expect
    .poll(async function () {
      const restored = await page.screenshot(capture)

      return restored.equals(original)
    })
    .toBe(true)

  await controls.locator('[name="enabled"]').uncheck()

  await expect
    .poll(async function () {
      const plain = await page.screenshot(capture)

      return plain.equals(original)
    })
    .toBe(false)

  const excitation = controls.locator('[name="excitationWidth"]'),
    glow = controls.locator('[name="glow"]'),
    enabled = controls.locator('[name="enabled"]'),
    initialExcitation = await excitation.inputValue(),
    initialGlow = await glow.inputValue()

  await controls.getByRole("button", { name: "Direct phosphor light" }).click()
  await expect(excitation).toHaveValue("0")
  await expect(glow).toHaveValue("0")
  await expect(enabled).toBeChecked()
  await controls.getByRole("button", { name: "Reset", exact: true }).click()
  await expect(excitation).toHaveValue(initialExcitation)
  await expect(glow).toHaveValue(initialGlow)

  expect(errors).toEqual([])
})

test("a colour screen offers a mask and no brightness to turn, and a green one the reverse, whose brightness turns its glass", async function ({
  page
}) {
  const controls = page.locator("colophon-options"),
    mask = controls.locator('[name="phosphorPitch"], [name="slotPitch"]'),
    knobs = controls.locator('[name="brightness"], [name="contrast"]')

  await stand(page)
  await expect(mask).toHaveCount(2)
  await expect(knobs).toHaveCount(0)

  await page.route("**/desk.html", async function (route) {
    const response = await route.fetch(),
      markup = await response.text(),
      body = markup.replace('monitor="ctm644"', 'monitor="gt65"')

    return route.fulfill({ response, body })
  })
  await stand(page)
  await expect(mask).toHaveCount(0)
  await expect(knobs).toHaveCount(2)

  const quiet = await settled(page)

  await controls.getByRole("button", { name: "Options" }).click()
  await controls.locator('[name="brightness"]').fill("0.3")

  await expect
    .poll(async function () {
      const turned = await scene(page)

      return turned.equals(quiet)
    }, SLOW_WAIT)
    .toBe(false)
})

test("the CM8833 offers its own controls and a mask, no colour, and the +2's level without BRIGHT, a guess", async function ({
  page
}) {
  const controls = page.locator("colophon-options"),
    own = controls.locator('[name="brightness"], [name="contrast"], [name="normalLevel"]'),
    mask = controls.locator('[name="phosphorPitch"], [name="slotPitch"]'),
    others = controls.locator('[name="picture"], [name="colour"], [name="grillePitch"]')

  await page.route("**/desk.html", async function (route) {
    const response = await route.fetch(),
      markup = await response.text(),
      body = markup.replace(
        'computer="cpc6128" monitor="ctm644"',
        'computer="spectrumplus2" monitor="cm8833"'
      )

    return route.fulfill({ response, body })
  })
  await stand(page)
  await expect(own).toHaveCount(3)
  await expect(mask).toHaveCount(2)
  await expect(others).toHaveCount(0)
})

test("a television offers its owner's controls and a grille to turn, and no slots", async function ({
  page
}) {
  const controls = page.locator("colophon-options"),
    own = controls.locator('[name="picture"], [name="colour"], [name="brightness"]'),
    grille = controls.locator('[name="grillePitch"]'),
    others = controls.locator('[name="phosphorPitch"], [name="slotPitch"], [name="contrast"]')

  await page.route("**/desk.html", async function (route) {
    const response = await route.fetch(),
      markup = await response.text(),
      body = markup.replace('monitor="ctm644"', 'television="kv1400"')

    return route.fulfill({ response, body })
  })
  await stand(page)
  await expect(own).toHaveCount(3)
  await expect(grille).toHaveCount(1)
  await expect(others).toHaveCount(0)
})
