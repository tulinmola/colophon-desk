import Element from "./element"
import html from "../html"

// Each key of a word is held for this many frames reaching the glass, and let
// go for as many, each holding a frame of the machine's at least. The CPC's
// firmware takes a key as let go after two clean reads, a read each fiftieth
// of a second [A], SOFT 968, section 3.1:
// https://archive.org/details/SOFT968TheAmstrad6128FirmwareManual, and the
// 48K's takes the same key again as new only five reads after it was last
// seen down, each read while it is down counting the five afresh [C], The
// Complete Spectrum ROM Disassembly, KEYBOARD and K_REPEAT:
// https://skoolkid.github.io/rom/asm/02BF.html
const STROKE = 5

// The pad shows alone on a phone turned, as the stylesheet lays it.
const TURNED = "(orientation: landscape) and (max-height: 32rem)"

// A thumb nearer the cross's middle than this share of its reach leans no way.
const STILL = 0.2

// The key lifted over the finger: wider and taller than the key by these
// shares, never narrower than a fingertip, standing this many of the key's
// heights above it and this far inside the keyboard's edges, in pixels.
const LIFTED = { wider: 1.6, narrowest: 56, taller: 1.4, above: 1.5, inside: 4 }

// The most letters a word given on a key's face takes at each size.
const SIZES = [
  { most: 4, length: "short" },
  { most: 6, length: "middling" },
  { most: Infinity, length: "long" }
]

// The eight ways a thumb leans, from the right turning down, as the cross's
// keys they press.
const LEANS = [
  ["right"],
  ["right", "down"],
  ["down"],
  ["down", "left"],
  ["left"],
  ["left", "up"],
  ["up"],
  ["up", "right"]
]

const PAD_ICON = html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="7" width="20" height="11" rx="5.5" />
    <path d="M7 10.5v4M5 12.5h4M15.5 11.5h.01M18 14h.01" />
  </svg>`,
  KEYBOARD_ICON = html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="6" width="20" height="12" rx="2" />
    <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
  </svg>`,
  AWAY_ICON = html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 9l6 6 6-6" />
  </svg>`

const KEYBOARD = html`<div class="handle">
    <div class="words" role="group"></div>
    <label class="pads" hidden>
      <span class="named">The keys the pad presses</span>
      <select name="pads"></select>
    </label>
    <button type="button" name="pad">
      ${PAD_ICON}<span class="named">A pad of keys, for games</span>
    </button>
    <button type="button" name="keys" hidden>
      ${KEYBOARD_ICON}<span class="named">The keys</span>
    </button>
    <button type="button" name="away">
      ${AWAY_ICON}<span class="named">Put the keys away</span>
    </button>
  </div>
  <div class="panels"></div>
  <div class="pad" hidden>
    <div class="cross" role="group" aria-label="The pad's four ways">
      <span data-lean="up"></span>
      <span data-lean="left"></span>
      <span data-lean="right"></span>
      <span data-lean="down"></span>
    </div>
    <div class="fire" role="group" aria-label="The pad's fire keys"></div>
  </div>
  <div class="lifted" aria-hidden="true" hidden></div>`

function codeOf(key) {
  return typeof key == "string" ? key : key[0]
}

function widthOf(key) {
  return typeof key == "string" ? 1 : key[1]
}

// The key's rectangle of its print, fitted whole into whatever holds it. The
// inner viewport clips the print to the rectangle, which the outer one, fitting
// it, would otherwise show beyond.
function printMarkup({ legend, print }) {
  const { url, width, height } = print,
    x = legend.x * width,
    y = legend.y * height,
    across = legend.width * width,
    down = legend.height * height

  return html`<svg
    viewBox="${x} ${y} ${across} ${down}"
    preserveAspectRatio="xMidYMid meet"
    aria-hidden="true"
  >
    <svg x="${x}" y="${y}" width="${across}" height="${down}" viewBox="${x} ${y} ${across} ${down}">
      <image href="${url}" width="${width}" height="${height}" />
    </svg>
  </svg>`
}

// What a key gives now, over its print where its print is too small to say it.
function showGiven(cap, word) {
  const laid = cap.querySelector(".given")

  if (!word) {
    laid?.remove()
    cap.removeAttribute("data-given")
    return
  }

  const given = laid ?? document.createElement("span"),
    { length } = SIZES.find(({ most }) => word.text.length <= most)

  given.className = "given"
  given.dataset.length = length
  given.textContent = word.text
  given.dataset.ink = word.ink
  cap.append(given)
  cap.setAttribute("data-given", "")
}

function nextFrame() {
  return new Promise(resolve => {
    requestAnimationFrame(resolve)
  })
}

// The machine's keys under a finger: each wears its own print, and presses the
// places its key closes.
class KeyboardElement extends Element {
  #cross
  #entries = new Map()
  #fire
  #held = new Map()
  #latched = new Map()
  #leaning = new Set()
  #lifted
  #machine = null
  #pad = null
  #pads = []
  #panels
  #printOf
  #seen = null
  #typedWords = []
  #typing = false
  #watching = false
  #words

  static observedAttributes = ["hidden"]

  init() {
    const { signal } = this

    this.innerHTML = KEYBOARD
    this.#panels = this.querySelector(".panels")
    this.#cross = this.querySelector(".cross")
    this.#fire = this.querySelector(".fire")
    this.#lifted = this.querySelector(".lifted")
    this.#words = this.querySelector(".words")

    this.addEventListener("pointerdown", this.onPointerDown.bind(this), { signal })
    this.addEventListener("pointerup", this.onPointerUp.bind(this), { signal })
    this.addEventListener("pointercancel", this.onPointerUp.bind(this), { signal })
    this.addEventListener("touchstart", this.onTouched.bind(this), { signal, passive: false })
    this.addEventListener("mousedown", this.onPressed.bind(this), { signal })
    this.addEventListener("contextmenu", event => event.preventDefault(), { signal })
    this.addEventListener("click", this.onClicked.bind(this), { signal })
    this.addEventListener("change", this.onPadChosen.bind(this), { signal })
    this.#cross.addEventListener("pointerdown", this.onLeaning.bind(this), { signal })
    this.#cross.addEventListener("pointermove", this.onLeaning.bind(this), { signal })
    this.#cross.addEventListener("pointerup", this.onLetGoOfCross.bind(this), { signal })
    this.#cross.addEventListener("pointercancel", this.onLetGoOfCross.bind(this), { signal })
    matchMedia(TURNED).addEventListener("change", () => this.releaseKeys(), { signal })
  }

  dispose() {
    this.releaseKeys()
    this.replaceChildren()
  }

  use({ machine, keyPrints, title }) {
    const { tapping } = machine,
      { languages, typed } = tapping.words,
      { language, wornBy } = keyPrints,
      lettered = languages.includes(language)

    this.#machine = machine
    this.#printOf = wornBy
    this.#pads = tapping.pads
    this.#words.setAttribute("aria-label", `Words the ${title} takes, typed key by key`)
    this.#layPanels(tapping)
    this.#layWords(lettered ? typed : [])
    this.#layPads(tapping.pads)
    this.#showPanel(tapping.panels[0].name)
  }

  // The machine is asked on every frame the keys are up what its keys give
  // now, and they are relabelled when that changes.
  attributeChangedCallback() {
    const standing = this.#machine != null,
      starting = standing && !this.hidden && !this.#watching

    if (starting) {
      this.#watching = true
      this.#watch()
    }
  }

  #watch() {
    const stopped = this.signal.aborted || this.hidden

    if (stopped) {
      this.#watching = false
      return
    }

    this.#follow()
    requestAnimationFrame(() => this.#watch())
  }

  #follow() {
    const machine = this.#machine,
      cursor = machine.cursor(),
      held = this.#shiftsHeld(),
      heldPlaces = [...held].join(" "),
      seen = `${cursor} ${heldPlaces}`,
      unchanged = seen == this.#seen

    if (unchanged) {
      return
    }

    const given = cursor == null ? new Map() : machine.givenNow(cursor, held)

    this.#seen = seen

    for (const [cap, { closes }] of this.#entries) {
      const [place] = closes,
        word = given.get(place)

      showGiven(cap, word)
    }

    for (const button of this.#words.children) {
      const wanted = button.dataset.cursor,
        waiting = wanted != "" && wanted != cursor

      button.hidden = waiting
    }
  }

  #shiftsHeld() {
    const holding = [...this.#held.values()].map(({ entry }) => entry),
      down = [...holding, ...this.#latched.values()],
      shifts = down.filter(entry => entry.latching),
      places = shifts.flatMap(entry => entry.closes)

    return new Set(places)
  }

  // Every key still down goes up, a shift waiting for its key with them.
  releaseKeys() {
    const held = [...this.#held.values()].map(({ entry }) => entry),
      latched = [...this.#latched.values()],
      leaning = [...this.#leaning].map(lean => this.#leanEntry(lean))

    for (const entry of [...held, ...latched, ...leaning]) {
      this.#release(entry)
    }

    this.#held.clear()
    this.#latched.clear()
    this.#leaning.clear()
    this.#lifted.hidden = true

    for (const lit of this.querySelectorAll("[data-down]")) {
      lit.removeAttribute("data-down")
    }
  }

  #layPanels({ panels }) {
    const shifts = Object.keys(this.#machine.keyGuide.shifts),
      panelNames = panels.map(panel => panel.name),
      labelled = panels.map(panel => [panel.name, panel.label]),
      labels = new Map(labelled)

    this.#entries.clear()
    this.#panels.replaceChildren()

    for (const { name, blocks } of panels) {
      const panel = document.createElement("div")

      panel.className = "panel"
      panel.dataset.panel = name

      for (const rows of blocks) {
        const block = document.createElement("div"),
          [first] = rows,
          across = first.reduce((sum, key) => sum + widthOf(key), 0)

        block.className = "block"
        block.style.setProperty("--across", across)

        for (const row of rows) {
          const line = document.createElement("div")

          line.className = "row"

          for (const key of row) {
            const code = codeOf(key),
              switching = panelNames.includes(code),
              latching = shifts.includes(code),
              cap = switching
                ? this.#switchMarkup(code, labels.get(code))
                : this.#capMarkup(code, latching),
              width = widthOf(key)

            cap.style.setProperty("--width", width)
            line.append(cap)
          }

          block.append(line)
        }

        panel.append(block)
      }

      this.#panels.append(panel)
    }
  }

  #switchMarkup(panel, label) {
    const button = document.createElement("button")

    button.type = "button"
    button.name = "panel"
    button.value = panel
    button.className = "switch"
    button.textContent = label

    return button
  }

  // A key the machine's table names by a browser's key, or the machine's own
  // where a browser has none.
  #closesOf(code) {
    const { keyMatrix, tapping } = this.#machine

    return keyMatrix[code] ?? tapping.places[code]
  }

  #capMarkup(code, latching) {
    const button = document.createElement("button"),
      closes = this.#closesOf(code),
      [first] = closes,
      worn = this.#printOf(first),
      name = this.#machine.tapping.named[code] ?? code.replace(/^(?:Key|Digit)/u, ""),
      entry = { code, closes, latching }

    button.type = "button"
    button.name = "key"
    button.className = "cap"
    button.dataset.key = code
    button.setAttribute("aria-label", name)
    button.innerHTML = printMarkup(worn)
    button.style.setProperty("--plastic", worn.plastic)
    this.#entries.set(button, entry)

    return button
  }

  #layWords(typed) {
    this.#words.replaceChildren()

    for (const { word, cursor } of typed) {
      const button = document.createElement("button")

      button.type = "button"
      button.name = "word"
      button.value = word
      button.textContent = word
      button.dataset.cursor = cursor ?? ""
      this.#words.append(button)
    }

    this.#typedWords = typed
  }

  #layPads(pads) {
    const select = this.querySelector("select[name='pads']")

    select.replaceChildren()

    for (const [index, { name }] of pads.entries()) {
      const value = String(index),
        option = new Option(name, value)

      select.append(option)
    }

    this.#choosePad(0)
  }

  #choosePad(index) {
    const pad = this.#pads[index]

    this.releaseKeys()
    this.#pad = pad

    for (const cap of this.#fire.children) {
      this.#entries.delete(cap)
    }

    this.#fire.replaceChildren()

    for (const lean of this.#cross.querySelectorAll("[data-lean]")) {
      const code = pad[lean.dataset.lean],
        closes = this.#closesOf(code),
        [first] = closes,
        worn = this.#printOf(first)

      lean.innerHTML = printMarkup(worn)
      lean.style.setProperty("--plastic", worn.plastic)
    }

    for (const code of pad.fire) {
      const cap = this.#capMarkup(code, false)

      this.#fire.append(cap)
    }
  }

  #showPanel(name) {
    for (const panel of this.#panels.children) {
      panel.hidden = panel.dataset.panel != name
    }
  }

  // A finger on a key takes no focus, starts no selection and turns no page.
  onTouched(event) {
    const onKeys = event.target.closest(".cap, .cross") != null

    if (onKeys) {
      event.preventDefault()
    }
  }

  // Focus moves on mousedown: cancelled here, a finger on the keyboard's own
  // buttons leaves the focus, and the machine's keys, where they were. The
  // pads' list alone takes the focus, to open.
  onPressed(event) {
    const choosing = event.target.closest("select") != null

    if (!choosing) {
      event.preventDefault()
    }
  }

  onClicked(event) {
    const button = event.target.closest("button")

    if (!button) {
      return
    }

    switch (button.name) {
      case "key":
        this.#tapped(button, event)
        break
      case "panel":
        this.#showPanel(button.value)
        break
      case "word":
        this.#typeWord(button.value)
        break
      case "pad":
        this.#showPad(true)
        break
      case "keys":
        this.#showPad(false)
        break
      case "away":
        this.#putAway()
        break
      default:
        break
    }
  }

  // A click no finger made, as a screen reader's or a key's, taps the key: a
  // finger's own touch is cancelled before it could click.
  #tapped(button, event) {
    const pointed = event.detail > 0

    if (pointed) {
      return
    }

    this.#down(button, "click")
    this.#up("click")
  }

  #putAway() {
    const away = new Event("away")

    this.dispatchEvent(away)
  }

  onPadChosen(event) {
    const index = Number(event.target.value)

    this.#choosePad(index)
  }

  #showPad(shown) {
    this.releaseKeys()
    this.querySelector(".pad").hidden = !shown
    this.querySelector(".pads").hidden = !shown
    this.querySelector("button[name='keys']").hidden = !shown
    this.querySelector("button[name='pad']").hidden = shown
    this.#panels.hidden = shown
    this.#words.hidden = shown
  }

  // A key goes down under the finger and stays down while it is held, wherever
  // the finger slides. SHIFT and the other shifts tapped alone stay down for
  // the next key; held while another is pressed, they go up with the finger.
  onPointerDown(event) {
    const button = event.target.closest(".cap"),
      known = this.#entries.has(button)

    if (!known) {
      return
    }

    event.preventDefault()
    button.setPointerCapture(event.pointerId)
    this.#down(button, event.pointerId)
  }

  onPointerUp(event) {
    this.#up(event.pointerId)
  }

  #down(button, pointer) {
    const entry = this.#entries.get(button)

    if (entry.latching) {
      this.#downOnShift(entry, pointer)
      return
    }

    this.#press(entry)
    this.#held.set(pointer, { entry, chorded: false })
    this.#light(entry, true)
    this.#lift(button, entry)

    for (const holding of this.#held.values()) {
      holding.chorded = true
    }
  }

  #downOnShift(entry, pointer) {
    const latched = this.#latched.has(entry.code)

    if (latched) {
      this.#latched.delete(entry.code)
      this.#release(entry)
      this.#light(entry, false)
      return
    }

    const holding = [...this.#held.values()],
      chorded = holding.some(held => !held.entry.latching)

    this.#press(entry)
    this.#held.set(pointer, { entry, chorded })
    this.#light(entry, true)
  }

  #up(pointer) {
    const holding = this.#held.get(pointer)

    if (!holding) {
      return
    }

    const { entry, chorded } = holding

    this.#held.delete(pointer)

    if (entry.latching) {
      this.#shiftLetGo(entry, chorded)
      return
    }

    const shifts = [...this.#latched.values()]

    this.#lifted.hidden = true
    this.#letGoTogether([entry, ...shifts])
  }

  // A key tapped and let go within a frame goes up only once a frame has shown
  // it down, so each key let go with it is pressed again first, and the
  // machine holds them all through the same frame.
  #letGoTogether(entries) {
    for (const entry of entries) {
      this.#press(entry)
    }

    for (const entry of entries) {
      this.#release(entry)
      this.#light(entry, false)
      this.#latched.delete(entry.code)
    }
  }

  #shiftLetGo(entry, chorded) {
    if (chorded) {
      this.#letGoTogether([entry])
      return
    }

    this.#latched.set(entry.code, entry)

    const { keyGuide, tapping } = this.#machine,
      shiftCount = Object.keys(keyGuide.shifts).length,
      together = tapping.shiftsTogether && this.#latched.size == shiftCount

    if (together) {
      const shifts = [...this.#latched.values()]

      this.#letGoTogether(shifts)
    }
  }

  // The thumb leans the cross's way from its middle, a corner pressing two of
  // its keys, and nothing in the middle.
  onLeaning(event) {
    const held = event.type == "pointerdown" || this.#cross.hasPointerCapture(event.pointerId),
      pressing = held && !this.hidden

    if (!pressing) {
      return
    }

    event.preventDefault()
    this.#cross.setPointerCapture(event.pointerId)

    const box = this.#cross.getBoundingClientRect(),
      across = event.clientX - (box.left + box.width / 2),
      down = event.clientY - (box.top + box.height / 2),
      reach = box.width / 2,
      still = Math.hypot(across, down) < reach * STILL,
      turn = Math.atan2(down, across),
      eighth = Math.round(turn / (Math.PI / 4)),
      leans = still ? [] : LEANS[(eighth + 8) % 8],
      leaning = new Set(leans)

    this.#leanTo(leaning)
  }

  onLetGoOfCross() {
    const none = new Set()

    this.#leanTo(none)
  }

  #leanTo(leans) {
    for (const lean of this.#leaning) {
      const kept = leans.has(lean)

      if (!kept) {
        const entry = this.#leanEntry(lean)

        this.#release(entry)
      }
    }

    for (const lean of leans) {
      const already = this.#leaning.has(lean)

      if (!already) {
        const entry = this.#leanEntry(lean)

        this.#press(entry)
      }
    }

    this.#leaning = leans

    for (const shown of this.#cross.querySelectorAll("[data-lean]")) {
      const down = leans.has(shown.dataset.lean)

      shown.toggleAttribute("data-down", down)
    }
  }

  #leanEntry(lean) {
    const code = this.#pad[lean],
      closes = this.#closesOf(code)

    return { code, closes, latching: false }
  }

  // A word is typed whole, a stroke after any shift waiting for a key is let
  // go. One tapped while another is typed, or while a finger holds a key whose
  // place the word may close and let go of under it, is not typed.
  async #typeWord(word) {
    const busy = this.#typing || this.#held.size > 0,
      { keys } = this.#typedWords.find(typed => typed.word == word),
      latched = [...this.#latched.values()]

    if (busy) {
      return
    }

    this.#typing = true
    this.#letGoTogether(latched)

    const cleared = await this.#stroke()

    if (cleared) {
      await this.#typeChords(word, keys)
    }

    this.#typing = false
  }

  async #typeChords(word, keys) {
    for (const chord of keys) {
      const codes = [chord].flat(),
        closes = codes.flatMap(code => this.#closesOf(code)),
        entry = { code: word, closes, latching: false }

      this.#press(entry)

      const held = await this.#stroke()

      this.#release(entry)

      const letGo = held && (await this.#stroke())

      if (!letGo) {
        return
      }
    }
  }

  // Waits out a stroke, and answers whether the keys still stand: a machine
  // switched off presents no frames, and one switched on again is another.
  async #stroke() {
    const machine = this.#machine,
      from = machine.presented

    while (machine.presented - from < STROKE) {
      await nextFrame()

      const gone = this.signal.aborted || !machine.running

      if (gone) {
        return false
      }
    }

    return true
  }

  #press({ closes }) {
    for (const place of closes) {
      this.#machine.pressKey(place)
    }
  }

  #release({ closes }) {
    for (const place of closes) {
      this.#machine.releaseKey(place)
    }
  }

  #light({ code }, down) {
    for (const cap of this.querySelectorAll(`.cap[data-key='${code}']`)) {
      cap.toggleAttribute("data-down", down)
    }
  }

  // The key lifted over the finger, as a phone's own keys are, so the print it
  // hides is seen.
  #lift(button, entry) {
    const box = button.getBoundingClientRect(),
      own = this.getBoundingClientRect(),
      worn = this.#printOf(entry.closes[0]),
      { wider, narrowest, taller, above, inside } = LIFTED,
      width = Math.max(box.width * wider, narrowest),
      middle = box.left - own.left + box.width / 2,
      fromLeft = Math.max(middle - width / 2, inside),
      left = Math.min(fromLeft, own.width - width - inside)

    this.#lifted.innerHTML = button.innerHTML
    this.#lifted.style.setProperty("--plastic", worn.plastic)
    this.#lifted.style.width = `${width}px`
    this.#lifted.style.height = `${box.height * taller}px`
    this.#lifted.style.left = `${left}px`
    this.#lifted.style.top = `${box.top - own.top - box.height * above}px`
    this.#lifted.hidden = false
  }
}

KeyboardElement.define("colophon-keyboard")
