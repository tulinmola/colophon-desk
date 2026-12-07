import { SLOW_WAIT, settled, stand, standAs } from "./desk_scene.js"
import { expect, test } from "@playwright/test"

test.use({ hasTouch: true, isMobile: true })

const UPRIGHT = { width: 390, height: 844 },
  TURNED = { width: 844, height: 390 }

// The desk named, on a phone held as given, its keys brought up by a finger,
// without waiting for its picture to stand still, which a Spectrum's never
// does: its television's moves, and its cursor flashes.
async function keysUp(page, { attributes, held }) {
  const typing = page.locator("colophon-desk-controls .bar button[name='typing']"),
    keyboard = page.locator("colophon-keyboard")

  if (attributes) {
    await standAs(page, attributes)
  } else {
    await stand(page)
  }

  await page.setViewportSize(held)
  await typing.tap()
  await expect(keyboard).toBeVisible()
}

function cap(page, code) {
  return page.locator(`colophon-keyboard .cap[data-key='${code}']:visible`).first()
}

// What a key typed leaves on the glass, before it is taken back.
async function typedAndTakenBack(page, typing, takingBack) {
  await typing()

  const typed = await settled(page)

  await takingBack()
  await settled(page)

  return typed
}

test("SHIFT tapped on the CPC's keys stays down for the next key, as SHIFT held does", async function ({
  page
}) {
  test.setTimeout(SLOW_WAIT.timeout * 4)

  await keysUp(page, { held: UPRIGHT })
  await settled(page)

  const tapped = await typedAndTakenBack(
    page,
    async function () {
      await cap(page, "ShiftLeft").tap()
      await cap(page, "Digit2").tap()
    },
    () => cap(page, "Backspace").tap()
  )

  await page.locator("colophon-desk-controls").focus()

  const held = await typedAndTakenBack(
    page,
    () => page.keyboard.press("Shift+Digit2"),
    () => page.keyboard.press("Backspace")
  )

  expect(tapped.equals(held)).toBe(true)
})

test("the 48K's keys say the keyword each gives where one is due, and stop once it is given", async function ({
  page
}) {
  test.setTimeout(SLOW_WAIT.timeout * 3)

  await keysUp(page, { attributes: 'computer="spectrum48" television="kv1400"', held: UPRIGHT })
  await cap(page, "Digit1").tap()

  const given = cap(page, "KeyP").locator(".given")

  await expect(given).toHaveText("PRINT")
  await cap(page, "KeyP").tap()
  await expect(given).toHaveCount(0)
})

test("a key clicked by no finger, as a screen reader clicks it, is typed", async function ({
  page
}) {
  test.setTimeout(SLOW_WAIT.timeout * 4)

  await keysUp(page, { held: UPRIGHT })
  await settled(page)

  const clicked = await typedAndTakenBack(
    page,
    () => cap(page, "KeyA").dispatchEvent("click"),
    () => cap(page, "Backspace").tap()
  )

  await page.locator("colophon-desk-controls").focus()

  const typed = await typedAndTakenBack(
    page,
    () => page.keyboard.press("KeyA"),
    () => page.keyboard.press("Backspace")
  )

  expect(clicked.equals(typed)).toBe(true)
})

test('RUN" tapped as a word is typed on the CPC key by key', async function ({ page }) {
  test.setTimeout(SLOW_WAIT.timeout * 4)

  await keysUp(page, { held: UPRIGHT })
  await page.locator("colophon-desk-controls").focus()

  const word = page.getByRole("button", { name: 'RUN"', exact: true }),
    takeBack = () => page.keyboard.press("Backspace"),
    before = await settled(page)

  const tapped = await typedAndTakenBack(
      page,
      async function () {
        await word.tap()
        await expect(page.locator("colophon-desk-controls")).toBeFocused()
      },
      async function () {
        for (let left = 4; left > 0; left--) {
          await takeBack()
        }
      }
    ),
    takenBack = await settled(page)

  const typed = await typedAndTakenBack(
    page,
    async function () {
      for (const key of ["KeyR", "KeyU", "KeyN", "Shift+Digit2"]) {
        await page.keyboard.press(key)
      }
    },
    async function () {
      for (let left = 4; left > 0; left--) {
        await takeBack()
      }
    }
  )

  expect(tapped.equals(before)).toBe(false)
  expect(takenBack.equals(before)).toBe(true)
  expect(tapped.equals(typed)).toBe(true)
})

test('LOAD "" is offered on the 48K only where a keyword is due', async function ({ page }) {
  test.setTimeout(SLOW_WAIT.timeout * 3)

  await keysUp(page, { attributes: 'computer="spectrum48" television="kv1400"', held: UPRIGHT })
  await cap(page, "Digit1").tap()

  const word = page.getByRole("button", { name: 'LOAD ""', exact: true })

  await expect(word).toBeVisible()
  await cap(page, "KeyP").tap()
  await expect(word).toBeHidden()
})

test("CAPS SHIFT and SYMBOL SHIFT tapped one after the other put the 48K in extended mode", async function ({
  page
}) {
  test.setTimeout(SLOW_WAIT.timeout * 3)

  await keysUp(page, { attributes: 'computer="spectrum48" television="kv1400"', held: UPRIGHT })
  await cap(page, "Digit1").tap()
  await cap(page, "KeyP").tap()
  await cap(page, "ShiftLeft").tap()
  await cap(page, "ControlLeft").tap()

  await expect(cap(page, "KeyP").locator(".given")).toHaveText("TAB")
})

test("a phone turned for a game presses the key its pad leans to", async function ({ page }) {
  test.setTimeout(SLOW_WAIT.timeout * 4)

  await keysUp(page, { held: TURNED })
  await page
    .locator("colophon-keyboard select[name='pads']")
    .selectOption({ label: "O P Q A and SPACE" })
  await page.locator("colophon-desk-controls").focus()

  const cross = page.locator("colophon-keyboard .cross"),
    box = await cross.boundingBox(),
    before = await settled(page)

  const leant = await typedAndTakenBack(
    page,
    () => page.touchscreen.tap(box.x + box.width / 2, box.y + box.height * 0.1),
    () => page.keyboard.press("Backspace")
  )

  const pressed = await typedAndTakenBack(
    page,
    () => page.keyboard.press("KeyQ"),
    () => page.keyboard.press("Backspace")
  )

  expect(leant.equals(before)).toBe(false)
  expect(leant.equals(pressed)).toBe(true)
})

test("the eye goes to the screen while the keys are up, and back once they are put away", async function ({
  page
}) {
  test.setTimeout(SLOW_WAIT.timeout * 2)

  await stand(page)
  await page.setViewportSize(UPRIGHT)

  const pressed = page.locator("button[name='look'][aria-pressed='true']"),
    viewBefore = await pressed.getAttribute("data-view"),
    before = page.locator(`button[name='look'][data-view='${viewBefore}']`),
    screen = page.locator("button[name='look'][data-view='display']")

  await page.locator("colophon-desk-controls .bar button[name='typing']").tap()
  await expect(screen).toHaveAttribute("aria-pressed", "true")
  await page.getByRole("button", { name: "Put the keys away" }).tap()
  await expect(before).toHaveAttribute("aria-pressed", "true")
  await expect(page.locator("colophon-keyboard")).toBeHidden()
})
