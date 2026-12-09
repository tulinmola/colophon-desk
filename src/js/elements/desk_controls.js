import Element from "./element"
import { Vector2 } from "three/webgpu"
import html from "../html"
import { mediaIn } from "../emulator"

// A pointer that travels further than this, in CSS pixels, between going down
// and coming up has turned the camera rather than clicked.
const CLICK_SLACK = 10

// How long Escape is held before the keys are the page's again, in
// milliseconds: a presentation choice.
const LETTING_GO = 1000

// A pointer this coarse, and unable to hover, is a finger with no keyboard of
// its own to give the machine.
const FINGER = "(hover: none) and (pointer: coarse)"

const KEYBOARD_ICON = html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="6" width="20" height="12" rx="2" />
    <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
  </svg>`,
  SOUND_ICON = html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 9h4l5-4v14l-5-4H3z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
  </svg>`,
  POWER_ICON = html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3v8" />
    <path d="M6.3 6.3a8 8 0 1 0 11.4 0" />
  </svg>`,
  EJECT_ICON = html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 14h14L12 6z" />
    <path d="M5 18h14" />
  </svg>`,
  CLOSE_ICON = html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>`

const CONTROLS = html`<div class="stage">
    <div class="surface"></div>
    <p class="help">
      <span class="keyboard"></span>
      Drag to turn the desk, and pick a part to go to it.
    </p>
    <div class="notices">
      <output name="desk"></output>
      <div class="lost">
        <output name="lost"></output>
        <button type="button" name="resume" hidden>Type on the computer</button>
      </div>
    </div>
    <div class="drop" role="status"></div>
    <div class="bar">
      <button type="button" name="typing">
        ${KEYBOARD_ICON}<span class="doing"></span><span class="stopping">Hold Esc to stop</span>
      </button>
      <menu aria-label="Views">
        <li>
          <button
            type="button"
            name="look"
            data-view="desk"
            title="The whole desk"
            aria-pressed="false"
          >
            Desk
          </button>
        </li>
        <li>
          <button type="button" name="look" data-view="set" aria-pressed="false">Front</button>
        </li>
        <li>
          <button type="button" name="look" data-view="display" aria-pressed="false">Screen</button>
        </li>
        <li>
          <button
            type="button"
            name="look"
            data-view="keys"
            title="The keys from above"
            aria-pressed="false"
          >
            Keys
          </button>
        </li>
      </menu>
      <button type="button" name="more" aria-expanded="false">More</button>
      <div class="more">
        <button type="button" name="sound" title="Sound" aria-pressed="true">
          ${SOUND_ICON}<span class="named">Sound</span>
        </button>
        <button type="button" name="picture" aria-expanded="false">Picture</button>
        <button type="button" name="power">${POWER_ICON}<span class="named"></span></button>
      </div>
    </div>
  </div>
  <colophon-keyboard hidden></colophon-keyboard>
  <aside class="guide" aria-label="Your keyboard and the computer's" hidden>
    <p class="matching"></p>
    <table>
      <thead>
        <tr>
          <th scope="col" class="theirs"></th>
          <th scope="col">Yours</th>
        </tr>
      </thead>
      <tbody></tbody>
    </table>
    <p class="pressing"></p>
  </aside>
  <aside class="picture" aria-label="Picture" hidden>
    <header>
      <h2>Picture</h2>
      <button type="button" name="picture" aria-label="Close the picture's figures">
        ${CLOSE_ICON}
      </button>
    </header>
    <colophon-options></colophon-options>
  </aside>
  <dialog name="power">
    <form method="dialog">
      <p></p>
      <button value="off">Switch it off</button>
      <button value="" autofocus>Leave it on</button>
    </form>
  </dialog>`

const NOTHING_PICKED = { name: null, view: null, key: null }

// An archive that cannot be read holds nothing a slot takes; the slot it falls
// to says why.
function holdsAny(filename, bytes, slot) {
  try {
    const entries = mediaIn(filename, bytes, slot)

    return entries.length > 0
  } catch {
    return false
  }
}

// Where the machine takes what it reads, by the view that looks at it: drive A
// its discs, and a datacorder or a recorder its tapes, each image alone or in
// an archive, of the kinds the medium there reads.
const SLOTS = {
    drive: { noun: "disc", plural: "discs", place: "in drive A", holder: "Drive A" },
    datacorder: {
      noun: "tape",
      plural: "tapes",
      place: "in the datacorder",
      holder: "Datacorder"
    },
    recorder: { noun: "tape", plural: "tapes", place: "in the recorder", holder: "Recorder" }
  },
  ARCHIVE = ".zip"

function slotMarkup({ noun, plural, suffixes }) {
  const accepted = [...suffixes, ARCHIVE],
    accept = accepted.join(",")

  return html`<input type="file" name="${plural}" accept="${accept}" hidden />
    <dialog name="${plural}">
      <form method="dialog">
        <p>Which ${noun}?</p>
        <menu aria-label="The ${plural} in the archive"></menu>
        <button value="">Cancel</button>
      </form>
    </dialog>`
}

function holderMarkup(view, { noun, holder }) {
  return html`<div class="holder" data-view="${view}">
    <button type="button" name="look">${holder}</button>
    <output>empty</output>
    <button type="button" name="insert">Insert a ${noun}…</button>
    <button type="button" name="eject" title="Eject the ${noun}" hidden>${EJECT_ICON}</button>
  </div>`
}

// The reader's hands on a running desk, laid once the desk it is given stands.
class DeskControlsElement extends Element {
  #bar
  #capsLock = false
  #desk = null
  #deskNotice
  #dragging = 0
  #drop
  #dropViewBefore = null
  #guide
  #heldByCode = new Map()
  #heldByPointer = new Map()
  #help
  #hovering = false
  #keyboard
  #latched = new Set()
  #lettingGo = null
  #lost
  #menu
  #notices
  #observer
  #picture
  #pointer = new Vector2()
  #powerButton
  #powerDialog
  #pressedAt = new Vector2()
  #resume
  #shifts = new Set()
  #shown = { view: null, lead: null, answers: false }
  #slots = new Map()
  #soundButton
  #stage
  #surface
  #typingButton
  #viewBeforeSwitching
  #viewBeforeTapping = null

  init() {
    const { signal } = this,
      resized = this.onResized.bind(this)

    this.tabIndex = 0
    this.innerHTML = CONTROLS
    this.#bar = this.querySelector(".bar")
    this.#drop = this.querySelector(".drop")
    this.#guide = this.querySelector(".guide")
    this.#help = this.querySelector(".help")
    this.#keyboard = this.querySelector("colophon-keyboard")
    this.#deskNotice = this.querySelector("output[name='desk']")
    this.#lost = this.querySelector("output[name='lost']")
    this.#menu = this.querySelector("menu")
    this.#notices = this.querySelector(".notices")
    this.#picture = this.querySelector("aside.picture")
    this.#powerButton = this.querySelector("button[name='power']")
    this.#powerDialog = this.querySelector("dialog[name='power']")
    this.#resume = this.querySelector("button[name='resume']")
    this.#soundButton = this.querySelector("button[name='sound']")
    this.#stage = this.querySelector(".stage")
    this.#surface = this.querySelector(".surface")
    this.#typingButton = this.querySelector("button[name='typing']")
    this.#observer = new ResizeObserver(resized)
    this.#observer.observe(this.#stage)

    this.addEventListener("keydown", this.onKeyDown.bind(this), { signal })
    this.addEventListener("keyup", this.onKeyUp.bind(this), { signal })
    this.addEventListener("focus", this.onFocus.bind(this), { signal })
    this.addEventListener("blur", this.onBlur.bind(this), { signal })
    this.addEventListener("dragenter", this.onDragEnter.bind(this), { signal })
    this.addEventListener("dragover", this.onDragOver.bind(this), { signal })
    this.addEventListener("dragleave", this.onDragLeave.bind(this), { signal })
    this.addEventListener("drop", this.onDropped.bind(this), { signal })
    this.#surface.addEventListener("pointerdown", this.onPointerDown.bind(this), { signal })
    this.#surface.addEventListener("pointermove", this.onPointerMove.bind(this), { signal })
    this.#surface.addEventListener("pointerup", this.onPointerUp.bind(this), { signal })
    this.#surface.addEventListener("pointercancel", this.onPointerUp.bind(this), { signal })
    this.#surface.addEventListener("pointerleave", this.onPointerLeave.bind(this), { signal })
    this.#surface.addEventListener("click", this.onSurfaceClicked.bind(this), { signal })
    this.#bar.addEventListener("mousedown", this.onBarPressed.bind(this), { signal })
    this.#bar.addEventListener("click", this.onBarClicked.bind(this), { signal })
    this.#picture.addEventListener("click", this.onPictureClicked.bind(this), { signal })
    this.#keyboard.addEventListener("away", () => this.#switchKeyboard(), { signal })
    this.#resume.addEventListener("click", () => this.focus(), { signal })
    this.#powerDialog.addEventListener("close", this.onPowerAnswered.bind(this), { signal })
    document.addEventListener("keydown", this.onPageKeyDown.bind(this), { signal })
  }

  dispose() {
    clearTimeout(this.#lettingGo)
    this.#observer.disconnect()
    this.#desk = null
    this.replaceChildren()
  }

  // Where the desk is drawn: the controls, less whatever stands beside it.
  get stage() {
    return this.#stage
  }

  use(desk) {
    const { displayKind, title, machine } = desk,
      set = this.#menu.querySelector("[data-view='set']"),
      display = this.#menu.querySelector("[data-view='display']"),
      options = this.querySelector("colophon-options"),
      { keyMatrix, keyGuide } = machine,
      shiftCodes = Object.keys(keyGuide.shifts),
      shiftKeys = shiftCodes.flatMap(code => keyMatrix[code])

    set.title = `The computer and ${displayKind}`
    display.title = `The ${displayKind}'s screen`
    this.#resume.textContent = `Type on the ${title}`
    this.#powerDialog.querySelector("p").textContent =
      `Switch the ${title} off? Everything in its memory goes with it.`
    this.#help.querySelector(".keyboard").textContent = `Type, and the ${title} reads it.`
    this.#shifts = new Set(shiftKeys)
    this.#desk = desk
    this.#fitSlots(desk)
    this.#writeGuide(desk)
    options.use(desk)
    this.#keyboard.use(desk)
    desk.turnFrom(this.#surface, () => this.#showViews())
    this.#soundButton.setAttribute("aria-pressed", String(desk.heard))
    this.#showTyping()
    this.#showPower()
    this.#showViews()
  }

  #writeGuide({ title, machine }) {
    const { keys, shifts } = machine.keyGuide,
      shiftNames = Object.values(shifts),
      held = shiftNames.join(" and "),
      rows = this.#guide.querySelector("tbody")

    this.#guide.querySelector(".theirs").textContent = `The ${title}'s`
    this.#guide.querySelector(".matching").textContent =
      `Each of your keys presses the ${title}'s key in the same place, whatever is printed on it.`
    this.#guide.querySelector(".pressing").textContent =
      `Press any key on the ${title} itself, here. ${held} stay down for the next key you press.`

    for (const [theirs, yours] of keys) {
      const row = rows.insertRow(),
        their = document.createElement("th"),
        your = document.createElement("td")

      their.scope = "row"
      their.textContent = theirs
      your.textContent = yours
      row.append(their, your)
    }
  }

  #fitSlots(desk) {
    const { signal } = this,
      { disc, deck } = desk,
      media = [
        ["drive", disc],
        [deck?.view, deck]
      ]

    for (const [view, medium] of media) {
      if (!medium) {
        continue
      }

      const kind = { ...SLOTS[view], suffixes: medium.suffixes },
        notice = document.createElement("output"),
        markup = slotMarkup(kind),
        shownInBar = holderMarkup(view, kind)

      notice.name = view
      this.#notices.prepend(notice)
      this.insertAdjacentHTML("beforeend", markup)
      this.#soundButton.insertAdjacentHTML("beforebegin", shownInBar)

      const holder = this.#bar.querySelector(`.holder[data-view='${view}']`),
        slot = {
          ...kind,
          view,
          medium,
          notice,
          holder,
          chooser: this.querySelector(`input[name='${kind.plural}']`),
          dialog: this.querySelector(`dialog[name='${kind.plural}']`),
          entries: [],
          viewBefore: null,
          taking: false
        }

      slot.chooser.addEventListener("change", this.onFileChosen.bind(this, slot), { signal })
      slot.chooser.addEventListener("cancel", this.onChoiceCancelled.bind(this, slot), { signal })
      slot.dialog.addEventListener("close", this.onEntryPicked.bind(this, slot), { signal })
      this.#slots.set(view, slot)
    }
  }

  // This listener stands before the camera's, which use() connects later, so a
  // press stopped here on a key never turns the camera.
  onPointerDown(event) {
    this.#pressedAt.set(event.clientX, event.clientY)
    this.#help.hidden = true

    const desk = this.#desk,
      fromAbove = desk.view == "keys"

    if (!fromAbove) {
      return
    }

    this.#aim(event)

    const { key } = desk.pick(this.#pointer),
      onAKey = key != null

    if (onAKey) {
      event.stopImmediatePropagation()
      this.#surface.setPointerCapture(event.pointerId)
      this.#pressByHand(key, event.pointerId)
    }
  }

  onPointerUp(event) {
    const key = this.#heldByPointer.get(event.pointerId),
      held = key != null

    if (!held) {
      return
    }

    const { machine } = this.#desk

    this.#heldByPointer.delete(event.pointerId)
    machine.releaseKey(key)

    for (const shift of this.#latched) {
      machine.releaseKey(shift)
    }

    this.#latched.clear()
  }

  #pressByHand(key, pointer) {
    const { machine } = this.#desk,
      shifting = this.#shifts.has(key),
      latched = this.#latched.has(key),
      capsLock = machine.keyMatrix.CapsLock ?? [],
      locking = capsLock.includes(key)

    if (locking) {
      this.#capsLock = !this.#capsLock
    }

    if (!shifting) {
      machine.pressKey(key)
      this.#heldByPointer.set(pointer, key)
      return
    }

    if (latched) {
      this.#latched.delete(key)
      machine.releaseKey(key)
      return
    }

    this.#latched.add(key)
    machine.pressKey(key)
  }

  onPointerMove(event) {
    const touching = event.pointerType == "touch",
      pressing = event.buttons != 0

    this.#hovering = !touching && !pressing
    this.#aim(event)
    this.#showViews()
  }

  onPointerLeave() {
    this.#hovering = false
    this.#showViews()
  }

  onSurfaceClicked(event) {
    const travelled = this.#pressedAt.distanceTo({ x: event.clientX, y: event.clientY }),
      turned = travelled > CLICK_SLACK

    if (turned) {
      return
    }

    this.#aim(event)

    const desk = this.#desk,
      picked = desk.pick(this.#pointer),
      intent = this.#intentOf(picked)

    switch (intent) {
      case "eject":
        this.#ejectDisc()
        break
      case "press":
        this.#pressDeckKey(picked.name)
        break
      case "reset":
        desk.look(desk.deck.view)
        desk.deck.resetCounter()
        break
      case "choose":
        this.#choose(picked.view)
        break
      case "power":
        this.#switchPower()
        break
      case "look":
        desk.look(picked.view)
        break
      default:
        break
    }

    this.#showViews()
  }

  // Focus moves on mousedown, not pointerdown: cancelled here, a pointer on the
  // bar leaves the keys with the machine.
  onBarPressed(event) {
    event.preventDefault()
  }

  onBarClicked(event) {
    const button = event.target.closest("button")

    if (!button) {
      return
    }

    const { view } = button.closest("[data-view]")?.dataset ?? {},
      inMore = button.closest(".more") != null

    switch (button.name) {
      case "typing":
        this.#switchTyping()
        break
      case "more":
        this.#switchMore(button)
        break
      case "sound":
        this.#switchSound()
        break
      case "picture":
        this.#switchPicture()
        break
      case "power":
        this.#switchPower()
        break
      case "look":
        this.#desk.look(view)
        break
      case "insert":
        this.#insertInto(view)
        break
      case "eject":
        this.#ejectDisc()
        break
      default:
        break
    }

    if (inMore) {
      this.#closeMore()
    }

    this.#help.hidden = true
    this.#showViews()
  }

  onResized() {
    this.#fitBar()
  }

  // Measured untucked, for the width every button would take. The observer
  // watches the stage, so whatever changes the bar's words calls this too.
  #fitBar() {
    const bar = this.#bar

    bar.removeAttribute("data-tucked")

    const whole = bar.scrollWidth <= bar.clientWidth

    bar.toggleAttribute("data-tucked", !whole)

    if (whole) {
      this.#closeMore()
    }
  }

  #closeMore() {
    const more = this.#bar.querySelector("button[name='more']")

    this.#bar.removeAttribute("data-more")
    more.setAttribute("aria-expanded", "false")
  }

  onPictureClicked(event) {
    const closing = event.target.closest("button[name='picture']")

    if (closing) {
      this.#switchPicture()
    }
  }

  #switchTyping() {
    const typing = document.activeElement == this,
      tapping = matchMedia(FINGER).matches

    if (tapping) {
      this.#switchKeyboard()
      return
    }

    if (typing) {
      this.#typingButton.focus()
      return
    }

    this.focus()
  }

  #switchMore(button) {
    const opening = !this.#bar.hasAttribute("data-more")

    this.#bar.toggleAttribute("data-more", opening)
    button.setAttribute("aria-expanded", String(opening))
  }

  #switchSound() {
    const desk = this.#desk,
      heard = !desk.heard

    desk.heard = heard
    this.#soundButton.setAttribute("aria-pressed", String(heard))
  }

  #switchPicture() {
    const opening = this.#picture.hidden,
      button = this.#bar.querySelector("button[name='picture']")

    this.#picture.hidden = !opening
    this.toggleAttribute("data-picture", opening)
    button.setAttribute("aria-expanded", String(opening))
  }

  // The keys stand under the screen they type on, which the eye goes to while
  // they are up and comes back from once they are put away.
  #switchKeyboard() {
    const desk = this.#desk,
      keyboard = this.#keyboard,
      opening = keyboard.hidden,
      pictured = !this.#picture.hidden

    keyboard.hidden = !opening
    this.toggleAttribute("data-tapping", opening)
    this.#typingButton.setAttribute("aria-expanded", String(opening))

    if (!opening) {
      keyboard.releaseKeys()
      this.#fitBar()
      this.#lookBack(this.#viewBeforeTapping)
      return
    }

    if (pictured) {
      this.#switchPicture()
    }

    this.#viewBeforeTapping = desk.view
    desk.look("display")
    this.#showViews()
  }

  // The chooser is emptied before the read, or the same file chosen again
  // would count as no choice at all.
  onFileChosen(slot) {
    const { chooser } = slot,
      [file] = chooser.files

    chooser.value = ""
    this.#takeFile(slot, file)
  }

  async #takeFile(slot, file) {
    const { signal } = this,
      contents = await this.#taking(slot, () => file.arrayBuffer()),
      laidAway = signal.aborted

    if (laidAway) {
      return
    }

    const bytes = new Uint8Array(contents)

    this.#open(slot, file.name, bytes)
  }

  // A browser names a dragged file only once it is dropped, so until then the
  // eye goes to the first slot.
  onDragEnter(event) {
    const carried = event.dataTransfer.types.includes("Files")

    if (!carried) {
      return
    }

    this.#dragging += 1

    const arriving = this.#dragging == 1,
      slots = Array.from(this.#slots.values()),
      [first] = slots,
      nouns = slots.map(slot => slot.noun).join(" or "),
      places = slots.map(slot => slot.place).join(" or ")

    if (!arriving) {
      return
    }

    this.#drop.textContent = first
      ? `Drop a ${nouns} image, or an archive holding one, to put it ${places}`
      : "Nothing on this desk reads files"
    this.toggleAttribute("data-dropping", true)

    if (first) {
      this.#dropViewBefore = this.#desk.view
      this.#desk.look(first.view)
    }
  }

  // A file let go anywhere on the desk is the desk's, never the browser's to
  // open in its place.
  onDragOver(event) {
    const carried = event.dataTransfer.types.includes("Files")

    if (carried) {
      event.preventDefault()
    }
  }

  onDragLeave() {
    const inside = this.#dragging > 0

    if (!inside) {
      return
    }

    this.#dragging -= 1

    const left = this.#dragging == 0

    if (left) {
      this.#endDrag()
      this.#lookBack(this.#dropViewBefore)
    }
  }

  onDropped(event) {
    const [file] = event.dataTransfer.files,
      viewBefore = this.#dropViewBefore

    event.preventDefault()
    this.#dragging = 0
    this.#endDrag()

    if (!file) {
      return
    }

    this.#takeDropped(file, viewBefore)
  }

  // An archive is opened before the slot it goes to is known, as it is the
  // images inside that say.
  async #takeDropped(file, viewBefore) {
    const { signal } = this,
      contents = await file.arrayBuffer(),
      laidAway = signal.aborted

    if (laidAway) {
      return
    }

    const bytes = new Uint8Array(contents),
      slot = this.#slotFor(file.name, bytes)

    if (!slot) {
      this.#lookBack(viewBefore)
      this.#tell(this.#deskNotice, `${file.name} was refused: nothing on this desk reads it`)
      return
    }

    const taken = this.#takes(slot.view)

    if (!taken) {
      this.#lookBack(viewBefore)
      this.#tell(
        slot.notice,
        `${file.name} was refused: the last ${slot.noun} is not yet ${slot.place}`
      )
      return
    }

    slot.viewBefore = viewBefore
    this.#desk.look(slot.view)
    this.#open(slot, file.name, bytes)
  }

  #endDrag() {
    this.#drop.textContent = ""
    this.removeAttribute("data-dropping")
  }

  // An image goes where its kind is read, and an archive where it holds that
  // kind, or else to the first slot, which says why it was refused.
  #slotFor(filename, bytes) {
    const lowered = filename.toLowerCase(),
      archived = lowered.endsWith(ARCHIVE),
      slots = Array.from(this.#slots.values()),
      [first = null] = slots

    for (const slot of slots) {
      const reads = archived
        ? holdsAny(filename, bytes, slot)
        : slot.suffixes.some(suffix => lowered.endsWith(suffix))

      if (reads) {
        return slot
      }
    }

    return archived ? first : null
  }

  // A file holding one disc or tape goes straight in; one holding several is
  // asked about, because which of a set of them it starts from is the
  // reader's to say.
  async #open(slot, filename, bytes) {
    const entries = this.#entriesIn(slot, filename, bytes)

    if (!entries) {
      return
    }

    const alone = entries.length == 1,
      empty = entries.length == 0

    if (empty) {
      this.#tell(slot.notice, `${filename} was refused: it holds no ${slot.noun}`)
      return
    }

    if (alone) {
      const [only] = entries

      await this.#take(slot, only)
      return
    }

    slot.entries = entries
    this.#listEntries(slot)
    slot.dialog.returnValue = ""
    slot.dialog.showModal()
  }

  #entriesIn(slot, filename, bytes) {
    try {
      return mediaIn(filename, bytes, slot)
    } catch (problem) {
      this.#tell(slot.notice, `${filename} was refused: ${problem.message}`)
      return null
    }
  }

  // A name out of an archive is whatever bytes it was written with, so it is
  // set as text and never as markup.
  #listEntries({ dialog, entries }) {
    const menu = dialog.querySelector("menu")

    menu.replaceChildren()

    for (const [place, entry] of entries.entries()) {
      const item = document.createElement("li"),
        button = document.createElement("button")

      button.value = String(place)
      button.textContent = entry.name
      item.append(button)
      menu.append(item)
    }
  }

  onEntryPicked(slot) {
    const picked = slot.dialog.returnValue,
      { entries } = slot

    slot.entries = []
    this.focus()

    const cancelled = picked == ""

    if (cancelled) {
      this.#lookBack(slot.viewBefore)
      return
    }

    const place = Number(picked),
      entry = entries[place]

    this.#take(slot, entry)
  }

  // The image is unpacked only once it is chosen, so an archive of several
  // costs the reader one of them and not all; and the machine is given it
  // only once the drive or the deck has it, never if the reader pressed
  // EJECT first.
  #take(slot, entry) {
    return this.#taking(slot, () => this.#bring(slot, entry))
  }

  // A slot is taking a file from the moment it is read until its disc or tape
  // is in, or refused.
  async #taking(slot, work) {
    slot.taking = true

    try {
      return await work()
    } finally {
      slot.taking = false
    }
  }

  async #bring(slot, entry) {
    const { signal } = this,
      { medium, noun } = slot,
      roomy = entry.length <= medium.capacity

    // The archive says how large an image stands before it is unpacked, so one
    // the machine has no room for is never unpacked at all.
    if (!roomy) {
      this.#tell(
        slot.notice,
        `${entry.name} was refused: the image is larger than the room a ${noun} is given here`
      )
      return
    }

    const bytes = await this.#read(slot, entry)

    if (!bytes) {
      return
    }

    const laidAway = signal.aborted

    if (laidAway) {
      return
    }

    const seated = await medium.insert(entry.name),
      gone = signal.aborted || !seated

    if (gone) {
      return
    }

    this.#put(slot, entry.name, bytes)
  }

  async #read(slot, entry) {
    try {
      return await entry.read()
    } catch (problem) {
      this.#tell(slot.notice, `${entry.name} was refused: ${problem.message}`)
      return null
    }
  }

  #put(slot, name, bytes) {
    const { medium } = slot,
      inserted = medium.put(bytes)

    if (inserted) {
      this.#tell(slot.notice, "")
      this.#hold(slot, name)
      this.#lookBack(slot.viewBefore)
      return
    }

    const problem = medium.problem()

    this.#tell(slot.notice, `${name} was refused: ${problem}`)
    this.#hold(slot, null)
    medium.erase()
    medium.eject()
  }

  // A tape comes out only by its deck's own STOP/EJECT.
  #hold({ holder, view }, name) {
    const held = name != null,
      ejects = held && view == "drive",
      output = holder.querySelector("output")

    output.value = held ? name : "empty"
    output.title = held ? name : ""
    holder.querySelector("button[name='eject']").hidden = !ejects
    holder.toggleAttribute("data-held", held)
    this.#fitBar()
  }

  onChoiceCancelled(slot) {
    this.#lookBack(slot.viewBefore)
  }

  // Where the reader stood before a part carried the eye away. One turned
  // freely there left no view to come back to, and stays where it is.
  #lookBack(left) {
    const returning = left != null

    if (returning) {
      this.#desk.look(left)
      this.#showViews()
    }
  }

  #intentOf({ name, view }) {
    const { deck } = this.#desk,
      ejects = name == "eject-button",
      worked = deck?.answers(name) ?? null,
      takes = this.#takes(view),
      switches = view == "power",
      leads = view != null && view != this.#desk.view

    if (ejects) {
      return "eject"
    }

    if (worked) {
      return worked
    }

    if (takes) {
      return "choose"
    }

    if (switches) {
      return "power"
    }

    return leads ? "look" : null
  }

  // A deck takes no other cassette while one is carried, or while the file it
  // is to carry is still being read: unlike a disc, a cassette on its way is
  // not turned back.
  #takes(view) {
    const slot = this.#slots.get(view),
      slotted = slot != null,
      decked = slotted && slot.medium == this.#desk.deck,
      busy = decked && (slot.medium.carrying || slot.taking)

    return slotted && !busy
  }

  #insertInto(view) {
    const takes = this.#takes(view)

    if (takes) {
      this.#choose(view)
    }
  }

  // A browser opens the chooser only within the click that asked for it, so
  // nothing may be awaited before it opens. Each slot keeps the view the reader
  // chose from, as a disc may still be travelling in when a deck's lid is
  // clicked.
  #choose(view) {
    const desk = this.#desk,
      slot = this.#slots.get(view)

    slot.viewBefore = desk.view
    desk.look(view)
    slot.chooser.click()
  }

  // A machine switched on is made afresh and asks nothing; one switched off is
  // gone, with whatever it held, so that is the answer worth asking for.
  #switchPower() {
    const desk = this.#desk,
      off = !desk.machine.running

    // A machine made again carries the eye back to where the badge took it
    // from; one about to be destroyed keeps it here to watch.
    if (off) {
      desk.switchOn()
      this.#keyboard.releaseKeys()
      this.#capsLock = false
      this.#showPower()
      this.#lookBack(this.#viewBeforeSwitching)
      return
    }

    this.#viewBeforeSwitching = desk.view
    desk.look("power")
    this.#powerDialog.returnValue = ""
    this.#powerDialog.showModal()
  }

  onPowerAnswered() {
    const answered = this.#powerDialog.returnValue,
      off = answered == "off"

    this.focus()

    // What the slots hold stands: a disc in the drive or a tape in its deck is
    // in it whether the machine is running or not, and is there again when the
    // power comes back.
    if (off) {
      this.#desk.switchOff()
      this.#keyboard.releaseKeys()
      this.#showPower()
      return
    }

    this.#lookBack(this.#viewBeforeSwitching)
  }

  #showPower() {
    const { machine, title } = this.#desk,
      label = machine.running ? `Switch the ${title} off` : `Switch the ${title} on`,
      named = this.#powerButton.querySelector(".named")

    this.#powerButton.title = label
    named.textContent = label
  }

  // A disc still on its way in is turned around, and the machine is never
  // given it: the reader pressed EJECT before the drive had it.
  #ejectDisc() {
    const desk = this.#desk,
      slot = this.#slots.get("drive")

    desk.look("drive")
    desk.disc.eject()
    this.#tell(slot.notice, "")
    this.#hold(slot, null)
  }

  #pressDeckKey(name) {
    const { deck } = this.#desk,
      slot = this.#slots.get(deck.view)

    this.#desk.look(deck.view)

    const ejected = deck.press(name)

    if (ejected) {
      this.#tell(slot.notice, "")
      this.#hold(slot, null)
    }
  }

  // A notice stays in the page, empty or not, so that a screen reader is
  // already listening when it speaks.
  #tell(notice, news) {
    notice.value = news
  }

  #aim({ offsetX, offsetY, target }) {
    const across = (offsetX / target.clientWidth) * 2 - 1,
      down = (offsetY / target.clientHeight) * 2 - 1

    this.#pointer.set(across, -down)
  }

  #showViews() {
    const desk = this.#desk,
      { view } = desk,
      picked = this.#hovering ? desk.pick(this.#pointer) : NOTHING_PICKED,
      answers = this.#answers(picked),
      lead = picked.view == view ? null : picked.view,
      shown = this.#shown,
      unchanged = view == shown.view && lead == shown.lead && answers == shown.answers

    if (unchanged) {
      return
    }

    const chosen = view != null,
      fromAbove = view == "keys"

    this.#shown = { view, lead, answers }
    this.#surface.toggleAttribute("data-answers", answers)

    // A camera turned freely leaves the guide where it was, or the desk would
    // be framed afresh in the middle of the turn.
    if (chosen) {
      this.#guide.hidden = !fromAbove
      this.toggleAttribute("data-keys", fromAbove)
    }

    for (const button of this.#menu.querySelectorAll("button")) {
      const pressed = button.dataset.view == view

      button.setAttribute("aria-pressed", String(pressed))
    }

    for (const marked of this.#bar.querySelectorAll("[data-view]")) {
      const pointedAt = marked.dataset.view == lead

      marked.toggleAttribute("data-pointed", pointedAt)
    }
  }

  #answers(picked) {
    const pressable = picked.key != null && this.#desk.view == "keys",
      intended = this.#intentOf(picked) != null

    return pressable || intended
  }

  onFocus() {
    this.#lost.value = ""
    this.#resume.hidden = true
    this.#showTyping()
  }

  onBlur() {
    clearTimeout(this.#lettingGo)
    this.#lettingGo = null
    this.#heldByCode.clear()
    this.#heldByPointer.clear()
    this.#latched.clear()
    this.#keyboard.releaseKeys()
    this.#desk.machine.releaseAllKeys()
    this.#showTyping()
  }

  #showTyping() {
    const typing = document.activeElement == this,
      tapping = matchMedia(FINGER).matches,
      { title } = this.#desk,
      doing = this.#typingButton.querySelector(".doing")

    doing.textContent = this.#typingWords({ title, typing, tapping })
    this.toggleAttribute("data-typing", typing)
    this.#fitBar()
  }

  #typingWords({ title, typing, tapping }) {
    if (tapping) {
      return `The ${title}'s keys`
    }

    return typing ? `Typing on the ${title}` : `Click to type on the ${title}`
  }

  // Keys pressed on a button or in a dialog among the controls bubble here
  // too, and are the page's.
  onKeyDown(event) {
    const typing = event.target == this,
      escaping = event.code == "Escape",
      capsLock = event.code == "CapsLock"

    if (!typing) {
      return
    }

    const locked = this.#followCapsLock(event)

    if (escaping) {
      this.#waitToLetGo(event)
      return
    }

    if (capsLock) {
      return
    }

    const keys = this.#takeKeys(event)

    if (!keys) {
      return
    }

    this.#help.hidden = true
    this.#heldByCode.set(event.code, keys)

    // A key down in the same frame as CAPS LOCK is read before it, so it waits
    // for the next.
    if (locked) {
      requestAnimationFrame(() => this.#pressLate(event.code, keys))
      return
    }

    this.#press(keys)
  }

  #press(keys) {
    for (const key of keys) {
      this.#desk.machine.pressKey(key)
    }
  }

  // A key let go of while it waited is still typed.
  #pressLate(code, keys) {
    const laidAway = this.signal.aborted,
      released = this.#heldByCode.get(code) != keys

    if (laidAway) {
      return
    }

    this.#press(keys)

    if (released) {
      this.#letGo(keys)
    }
  }

  // A release is never withheld. A key let go of while a modifier happens to
  // be down is still let go of, and a press left standing repeats for ever.
  onKeyUp(event) {
    const keys = this.#desk.machine.keyMatrix[event.code],
      wasHeld = this.#heldByCode.delete(event.code),
      typing = event.target == this,
      escaping = event.code == "Escape" && this.#lettingGo != null

    if (typing) {
      this.#followCapsLock(event)
    }

    if (escaping) {
      clearTimeout(this.#lettingGo)
      this.#lettingGo = null
      this.#tap(keys)
      return
    }

    // A left Alt let go of alone would open a browser's menu.
    if (wasHeld) {
      event.preventDefault()
      this.#letGo(keys)
    }
  }

  // Escape is the machine's when let go of within the time, and held that long
  // gives the keyboard back without the machine seeing it.
  #waitToLetGo(event) {
    const repeating = event.repeat

    event.preventDefault()

    if (repeating) {
      return
    }

    this.#lettingGo = setTimeout(() => this.#giveKeysBack(), LETTING_GO)
  }

  // While the keys are up the bar hides the typing button, and the focus is
  // simply let go.
  #giveKeysBack() {
    this.#lettingGo = null
    this.#typingButton.focus()

    const kept = document.activeElement == this

    if (kept) {
      this.blur()
    }
  }

  // Caps Lock comes with every key as a state, and its own key as a keydown, a
  // keyup or both, by system: the machine's CAPS LOCK is pressed whenever the
  // state reported differs from the machine's.
  #followCapsLock(event) {
    const on = event.getModifierState("CapsLock"),
      keys = this.#desk.machine.keyMatrix.CapsLock,
      differs = on != this.#capsLock && keys != null

    if (differs) {
      this.#capsLock = on
      this.#tap(keys)
    }

    return differs
  }

  #tap(keys) {
    const { machine } = this.#desk

    for (const key of keys) {
      machine.pressKey(key)
      machine.releaseKey(key)
    }
  }

  // Only a key lost on the page itself or among the controls is said to be:
  // a page the desk stands in has keys of its own.
  onPageKeyDown(event) {
    const { target } = event,
      astray = target == document.body || (this.contains(target) && target != this),
      typed = event.key.length == 1 && event.key != " ",
      chord = event.ctrlKey || event.metaKey || event.altKey,
      answered = event.defaultPrevented || target.closest("dialog") != null,
      lost = astray && typed && !chord && !answered

    if (lost) {
      this.#lost.value = `That key went to the page, not to the ${this.#desk.title}.`
      this.#resume.hidden = false
    }
  }

  // A key two browser keys press is still held while either is down: SHIFT
  // and CONTROL are each one key under two.
  #letGo(keys) {
    const stillHeld = new Set([...this.#latched, ...this.#heldByPointer.values()])

    for (const held of this.#heldByCode.values()) {
      for (const key of held) {
        stillHeld.add(key)
      }
    }

    for (const key of keys) {
      if (!stillHeld.has(key)) {
        this.#desk.machine.releaseKey(key)
      }
    }
  }

  // A chord holding the Command or Windows key is the system's.
  #takeKeys(event) {
    const { machine } = this.#desk,
      keys = machine.keyMatrix[event.code],
      reaches = Boolean(keys) && !event.metaKey

    if (!reaches) {
      return null
    }

    // A chord holding CONTROL is the page's as well, unless CONTROL is one of
    // the machine's shifts.
    const sharedWithPage = event.ctrlKey && !machine.shiftsWithControl

    if (!sharedWithPage) {
      event.preventDefault()
    }

    return keys
  }
}

DeskControlsElement.define("colophon-desk-controls")
