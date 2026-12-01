import Element from "./element"
import { Vector2 } from "three/webgpu"
import html from "../html"
import { mediaIn } from "../emulator"

// A pointer that travels further than this, in CSS pixels, between going down
// and coming up has turned the camera rather than clicked.
const CLICK_SLACK = 10

const DESK_ICON = html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"
    />
    <path d="M8.5 13V8a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5" />
    <path d="M8 13h8l1 4H7z" />
  </svg>`,
  SET_ICON = html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 14V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v10" />
    <rect x="9" y="6" width="6" height="4" rx="0.5" />
    <path d="M4.5 14h15l2.5 8H2z" />
    <path d="M8 18h8" />
  </svg>`,
  DISPLAY_ICON = html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="3" y="2" width="18" height="19" rx="2" />
    <rect x="7" y="6" width="10" height="7" rx="1" />
    <path d="M7 17h3M17 17h.01" />
  </svg>`,
  DRIVE_ICON = html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="6" width="20" height="12" rx="2" />
    <path d="M6 10h12M6 14h.01M15 14h3" />
  </svg>`,
  DATACORDER_ICON = html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="5" width="20" height="14" rx="2" />
    <circle cx="8" cy="11" r="2" />
    <circle cx="16" cy="11" r="2" />
    <path d="M10 11h4M6 19l2-4h8l2 4" />
  </svg>`,
  SOUND_ICON = html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 9h4l5-4v14l-5-4H3z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
  </svg>`

const CONTROLS = html`<div class="surface"></div>
  <menu aria-label="Views">
    <li>
      <button type="button" data-view="desk" title="The whole desk" aria-pressed="false">
        ${DESK_ICON}
      </button>
    </li>
    <li>
      <button type="button" data-view="set" aria-pressed="false">${SET_ICON}</button>
    </li>
    <li>
      <button type="button" data-view="display" aria-pressed="false">${DISPLAY_ICON}</button>
    </li>
    <li>
      <button type="button" data-view="drive" title="The disc drive" aria-pressed="false">
        ${DRIVE_ICON}
      </button>
    </li>
    <li>
      <button type="button" data-view="datacorder" title="The datacorder" aria-pressed="false">
        ${DATACORDER_ICON}
      </button>
    </li>
  </menu>
  <button type="button" name="sound" title="Sound" aria-pressed="true">${SOUND_ICON}</button>
  <div class="notices"></div>
  <dialog name="power">
    <form method="dialog">
      <p>Turn the computer off? Everything in its memory goes with it.</p>
      <button value="off">Turn it off</button>
      <button value="" autofocus>Leave it on</button>
    </form>
  </dialog>`

const NOTHING_PICKED = { name: null, view: null }

// Where the machine takes what it reads, by the view that looks at it: drive A
// its discs and a 464's datacorder its tapes, each image alone or in an
// archive.
const SLOTS = {
    drive: { noun: "disc", plural: "discs", suffixes: [".dsk"], place: "in drive A" },
    datacorder: {
      noun: "tape",
      plural: "tapes",
      suffixes: [".cdt", ".tzx"],
      place: "in the datacorder"
    }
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

// The reader's hands on a running desk: the machine's keys while it holds the
// focus, the camera turned and parts pressed on its surface, the views, the
// sound, the disc drive, the datacorder and the power. It is laid once the
// desk it is given stands.
class DeskControlsElement extends Element {
  #desk = null
  #heldByCode = new Map()
  #hovering = false
  #menu
  #notices
  #pointer = new Vector2()
  #powerDialog
  #pressedAt = new Vector2()
  #shown = { view: null, lead: null, answers: false }
  #slots = new Map()
  #soundButton
  #surface
  #viewBeforeSwitching

  init() {
    const { signal } = this

    this.tabIndex = 0
    this.innerHTML = CONTROLS
    this.#menu = this.querySelector("menu")
    this.#notices = this.querySelector(".notices")
    this.#powerDialog = this.querySelector("dialog[name='power']")
    this.#soundButton = this.querySelector("button[name='sound']")
    this.#surface = this.querySelector(".surface")

    this.addEventListener("keydown", this.onKeyDown.bind(this), { signal })
    this.addEventListener("keyup", this.onKeyUp.bind(this), { signal })
    this.addEventListener("blur", this.onBlur.bind(this), { signal })
    this.#surface.addEventListener("pointerdown", this.onPointerDown.bind(this), { signal })
    this.#surface.addEventListener("pointermove", this.onPointerMove.bind(this), { signal })
    this.#surface.addEventListener("pointerleave", this.onPointerLeave.bind(this), { signal })
    this.#surface.addEventListener("click", this.onSurfaceClicked.bind(this), { signal })
    this.#menu.addEventListener("click", this.onViewChosen.bind(this), { signal })
    this.#soundButton.addEventListener("click", this.onSoundSwitched.bind(this), { signal })
    this.#powerDialog.addEventListener("close", this.onPowerAnswered.bind(this), { signal })
  }

  dispose() {
    this.#desk = null
    this.replaceChildren()
  }

  // The views shown follow the eye wherever the hand takes it, and wherever
  // the controls send it; a view the computer has no parts for is not offered.
  use(desk) {
    const { displayKind, viewNames } = desk,
      set = this.#menu.querySelector("[data-view='set']"),
      display = this.#menu.querySelector("[data-view='display']")

    set.title = `The computer and ${displayKind}`
    display.title = `The ${displayKind}`

    for (const button of this.#menu.querySelectorAll("button")) {
      const offered = viewNames.includes(button.dataset.view)

      button.parentElement.hidden = !offered
    }

    this.#desk = desk
    this.#fitSlots(desk)
    desk.turnFrom(this.#surface, () => this.#showViews())
    this.#soundButton.setAttribute("aria-pressed", String(desk.heard))
    this.#showViews()
  }

  // Each medium the desk has brings the chooser of what it reads, its notice
  // and the dialog that picks one out of an archive.
  #fitSlots(desk) {
    const { signal } = this,
      media = { drive: desk.disc, datacorder: desk.datacorder }

    for (const [view, medium] of Object.entries(media)) {
      if (!medium) {
        continue
      }

      const kind = SLOTS[view],
        notice = document.createElement("output"),
        markup = slotMarkup(kind)

      notice.name = view
      this.#notices.append(notice)
      this.insertAdjacentHTML("beforeend", markup)

      const slot = {
        ...kind,
        view,
        medium,
        notice,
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

  onPointerDown(event) {
    this.#pressedAt.set(event.clientX, event.clientY)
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
        this.#pressDatacorderKey(picked.name)
        break
      case "reset":
        desk.look("datacorder")
        desk.datacorder.resetCounter()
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

  // The machine's keys reach it only while the controls hold the focus, so a
  // view chosen from the menu hands the focus back.
  onViewChosen(event) {
    const button = event.target.closest("button")

    if (!button) {
      return
    }

    this.#desk.look(button.dataset.view)
    this.focus()
    this.#showViews()
  }

  // The sound switched hands the focus back too.
  onSoundSwitched() {
    const desk = this.#desk,
      heard = !desk.heard

    desk.heard = heard
    this.#soundButton.setAttribute("aria-pressed", String(heard))
    this.focus()
  }

  // The chooser is emptied before the read, or the same file chosen again
  // would count as no choice at all.
  async onFileChosen(slot) {
    const { chooser } = slot,
      [file] = chooser.files,
      { signal } = this

    chooser.value = ""

    const contents = await this.#taking(slot, () => file.arrayBuffer()),
      laidAway = signal.aborted

    if (laidAway) {
      return
    }

    const bytes = new Uint8Array(contents)

    this.#open(slot, file.name, bytes)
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
      this.#tell(slot, `${filename} was refused: it holds no ${slot.noun}`)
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
      this.#tell(slot, `${filename} was refused: ${problem.message}`)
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
  // only once the drive or the datacorder has it, never if the reader pressed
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
        slot,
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
      this.#tell(slot, `${entry.name} was refused: ${problem.message}`)
      return null
    }
  }

  #put(slot, name, bytes) {
    const { medium } = slot,
      inserted = medium.put(bytes)

    if (inserted) {
      this.#tell(slot, `${name} is ${slot.place}`)
      this.#lookBack(slot.viewBefore)
      return
    }

    const problem = medium.problem()

    this.#tell(slot, `${name} was refused: ${problem}`)
    medium.erase()
    medium.eject()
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

  // A datacorder takes no other cassette while one is carried, or while the
  // file it is to carry is still being read: unlike a disc, a cassette on its
  // way is not turned back.
  #intentOf({ name, view }) {
    const { datacorder } = this.#desk,
      slot = this.#slots.get(view),
      ejects = name == "eject-button",
      worked = datacorder?.answers(name) ?? null,
      busy = view == "datacorder" && (datacorder.carrying || slot.taking),
      takes = slot != null && !busy,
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

  // A browser opens the chooser only within the click that asked for it, so
  // nothing may be awaited before it opens. Each slot keeps the view the reader
  // chose from, as a disc may still be travelling in when the datacorder's lid
  // is clicked.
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

    // The notices stand: a disc in the drive or a tape in the datacorder is in
    // it whether the machine is running or not, and is there again when the
    // power comes back.
    if (off) {
      this.#desk.switchOff()
      return
    }

    this.#lookBack(this.#viewBeforeSwitching)
  }

  // A disc still on its way in is turned around, and the machine is never
  // given it: the reader pressed EJECT before the drive had it.
  #ejectDisc() {
    const desk = this.#desk,
      slot = this.#slots.get("drive")

    desk.look("drive")
    desk.disc.eject()
    this.#tell(slot, "")
  }

  #pressDatacorderKey(name) {
    const desk = this.#desk,
      slot = this.#slots.get("datacorder")

    desk.look("datacorder")

    const ejected = desk.datacorder.press(name)

    if (ejected) {
      this.#tell(slot, "")
    }
  }

  // A notice stays in the page, empty or not, so that a screen reader is
  // already listening when it speaks.
  #tell({ notice }, news) {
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
      answers = this.#intentOf(picked) != null,
      lead = picked.view == view ? null : picked.view,
      shown = this.#shown,
      unchanged = view == shown.view && lead == shown.lead && answers == shown.answers

    if (unchanged) {
      return
    }

    this.#shown = { view, lead, answers }
    this.#surface.toggleAttribute("data-answers", answers)

    for (const button of this.#menu.querySelectorAll("button")) {
      const chosen = button.dataset.view == view,
        pointedAt = button.dataset.view == lead

      button.setAttribute("aria-pressed", String(chosen))
      button.toggleAttribute("data-pointed", pointedAt)
    }
  }

  onKeyDown(event) {
    const keys = this.#takeKeys(event)

    if (!keys) {
      return
    }

    this.#heldByCode.set(event.code, keys)

    for (const key of keys) {
      this.#desk.machine.pressKey(key)
    }
  }

  // A release is never withheld. A key let go of while a modifier happens to
  // be down is still let go of, and a press left standing repeats for ever.
  onKeyUp(event) {
    const keys = this.#desk.machine.keyMatrix[event.code],
      wasHeld = this.#heldByCode.delete(event.code)

    if (wasHeld) {
      this.#letGo(keys)
    }
  }

  onBlur() {
    this.#heldByCode.clear()
    this.#desk.machine.releaseAllKeys()
  }

  // A key two browser keys press is still held while either is down: SHIFT
  // and CONTROL are each one key under two.
  #letGo(keys) {
    const stillHeld = new Set()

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

  // Only a key pressed on the controls themselves reaches the machine: one
  // pressed on a button among them, or in a dialog, is the page's.
  #takeKeys(event) {
    const { machine } = this.#desk,
      keys = machine.keyMatrix[event.code],
      systemChord = event.metaKey || event.altKey,
      onTheDesk = event.target == this,
      reaches = onTheDesk && Boolean(keys) && !systemChord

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
