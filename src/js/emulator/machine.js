import Picture from "./picture"
import sentenceAt from "./sentence_at"

// A tab hidden for an hour owes an hour of emulation. The machine loses the
// time instead, as one switched off would.
const MAXIMUM_DEBT_MILLISECONDS = 80

const BITS_A_LINE = 8

const MILLISECONDS_A_SECOND = 1000

// A key, or a key closing a shift with its own place, as the +2's added keys
// do: by its place alone where it closes one, and by both where it closes two.
function placesOf(key) {
  const alone = typeof key == "number"

  return alone ? { key, shift: key } : key
}

// Whatever a machine on the desk is, the host answers it in the same terms: its
// picture, its keys, its clock and its sound.
export default class Machine {
  picture

  // Each key held down, 1, else 0: a key by its place in the matrix, and a key
  // closing a shift with its own place after all of those, by that place.
  keys

  // Whether the machine is switched on. One switched off is not a machine
  // standing idle: it is gone, and switching on makes another.
  running = true

  // How many channels it sounds on, interleaved in what is heard.
  soundChannels

  // The room a tape is given, which an image must stand inside.
  tapeCapacity

  #boot
  #debt = 0
  #held = new Map()
  #last
  #module
  #pendingReleases = new Set()
  #places
  #presentCount = 0
  #soundAt
  #tapeAt
  #ticksPerFrame
  #ticksPerMillisecond

  constructor(module, { boot, codes, signals, guesses, anisotropy }) {
    const framebufferAt = module._desk_framebuffer(),
      columns = module._desk_framebuffer_width(),
      rows = module._desk_framebuffer_height(),
      // The module's memory never grows — the host holds all of it in fixed
      // storage — so the view taken here stays good for the machine's life.
      framebuffer = module.HEAPU8.subarray(framebufferAt, framebufferAt + columns * rows),
      rgb = code => module._desk_rgb(code),
      lines = module._desk_keyboard_lines(),
      places = lines * BITS_A_LINE,
      ticksPerSecond = module._desk_ticks_per_second()

    this.picture = new Picture(framebuffer, {
      columns,
      rows,
      codes,
      rgb,
      signals,
      guesses,
      anisotropy
    })
    this.keys = new Array(places * 2).fill(0)
    this.soundChannels = module._desk_sound_channels()
    this.tapeCapacity = module._desk_tape_capacity()
    this.#places = places
    this.#soundAt = module._desk_sound() / Float32Array.BYTES_PER_ELEMENT
    this.#tapeAt = module._desk_tape()
    this.#boot = boot
    this.#module = module
    this.#ticksPerFrame = module._desk_ticks_per_frame()
    this.#ticksPerMillisecond = ticksPerSecond / MILLISECONDS_A_SECOND
    this.#last = performance.now()
  }

  pressKey(key) {
    const { key: place, shift } = placesOf(key),
      held = this.#heldAt(place, shift)

    this.#pendingReleases.delete(held)
    this.#held.set(held, { place, shift, pressedAt: this.#presentCount })
    this.#module._desk_press(place)
    this.#module._desk_press(shift)
  }

  // The firmware reads the matrix once a frame, so a key pressed and let go
  // between two reads was never pressed at all. A key no longer held, let go
  // of all at once or let go of already under another browser key, is left.
  releaseKey(key) {
    const { key: place, shift } = placesOf(key),
      held = this.#heldAt(place, shift),
      pressing = this.#held.get(held)

    if (!pressing) {
      return
    }

    const seen = this.#presentCount > pressing.pressedAt

    if (seen) {
      this.#letGo(held)
    } else {
      this.#pendingReleases.add(held)
    }
  }

  peek(address) {
    return this.#module._desk_peek(address)
  }

  // How many frames have reached the glass since the machine was made.
  get presented() {
    return this.#presentCount
  }

  // The letter of the cursor its BASIC shows, where the desk reads one.
  cursor() {
    return null
  }

  releaseAllKeys() {
    this.#held.clear()
    this.#pendingReleases.clear()
    this.#module._desk_release_all()
    this.#showKeys()
  }

  // What the machine sounds is heard from now on, at the rate given in samples
  // a second.
  listen(rate) {
    this.#module._desk_listen(rate)
  }

  stopListening() {
    this.#module._desk_stop_listening()
  }

  setListeningRate(rate) {
    this.#module._desk_set_listening_rate(rate)
  }

  // What the machine sounded since it was last heard, its channels
  // interleaved, good until the machine next runs.
  hear() {
    const samples = this.#module._desk_hear(),
      start = this.#soundAt

    return this.#module.HEAPF32.subarray(start, start + samples)
  }

  // A tape goes in wound to its start, as a disc goes in: an image with no
  // room for it is never written.
  insertTape(bytes) {
    const module = this.#module,
      fits = bytes.length <= this.tapeCapacity

    if (fits) {
      module.HEAPU8.set(bytes, this.#tapeAt)
    }

    const inserted = module._desk_insert_tape(bytes.length)

    return inserted != 0
  }

  ejectTape() {
    this.#module._desk_eject_tape()
  }

  // Whether the head is on the tape: PLAY down and PAUSE up.
  engageTape(engaged) {
    this.#module._desk_engage_tape(engaged)
  }

  tapeProblem() {
    const module = this.#module,
      at = module._desk_tape_problem()

    return sentenceAt(module.HEAPU8, at)
  }

  // How far the tape has passed the head, and how long what is recorded on it
  // plays, in milliseconds.
  tapePosition() {
    return this.#module._desk_tape_position()
  }

  tapeRecorded() {
    return this.#module._desk_tape_recorded()
  }

  windTape(milliseconds) {
    this.#module._desk_wind_tape(milliseconds)
  }

  // Whether the tape stopped where its image marks a stop, its head still on
  // it, as a multiload's tape stops between its parts.
  tapeHalted() {
    const halted = this.#module._desk_tape_halted()

    return halted != 0
  }

  // Whether a recorder joined to it may run its motor. A machine with no motor
  // line never stops one.
  motorAllowed() {
    return true
  }

  switchOff() {
    this.running = false
    this.releaseAllKeys()
    this.#module._desk_blank_picture()
    this.picture.refresh()
  }

  // A machine made again holds none of the keys a hand may still hold.
  switchOn() {
    this.running = true
    this.#debt = 0
    this.#last = performance.now()
    this.#boot()
    this.releaseAllKeys()
    this.picture.refresh()
  }

  advance(now) {
    const off = !this.running

    if (off) {
      return
    }

    const owed = (now - this.#last) * this.#ticksPerMillisecond,
      maximum = MAXIMUM_DEBT_MILLISECONDS * this.#ticksPerMillisecond

    this.#debt = Math.min(this.#debt + owed, maximum)
    this.#last = now

    let drew = false
    while (this.#debt > 0) {
      // A frame's worth of slack past the debt lets the frame standing finish,
      // and is what tells a retrace from a limit that simply ran out.
      const limit = Math.ceil(this.#debt) + this.#ticksPerFrame,
        ticks = this.#module._desk_run_until_retrace(limit)

      this.#debt -= ticks
      drew = true
    }

    if (drew) {
      this.#present()
    }
  }

  dispose() {
    this.picture.dispose()
  }

  // Where a key stands among the keys: an added key after every place.
  #heldAt(place, shift) {
    const added = place != shift

    return added ? this.#places + place : place
  }

  // A place two keys close stays closed while either is held: SHIFT under its
  // own key and under an arrow of the +2's.
  #letGo(held) {
    const { place, shift } = this.#held.get(held)

    this.#held.delete(held)

    for (const closed of new Set([place, shift])) {
      const stillClosed = Array.from(this.#held.values()).some(
        other => other.place == closed || other.shift == closed
      )

      if (!stillClosed) {
        this.#module._desk_release(closed)
      }
    }
  }

  #present() {
    this.#presentCount++
    // Shown before the waiting releases are let go, so the caps stand on what
    // the machine held through the frame now reaching the glass: a key tapped
    // inside one frame is down for exactly that frame.
    this.#showKeys()

    for (const held of this.#pendingReleases) {
      this.#letGo(held)
    }

    this.#pendingReleases.clear()
    this.picture.refresh()
  }

  #showKeys() {
    this.keys.fill(0)

    for (const held of this.#held.keys()) {
      this.keys[held] = 1
    }
  }
}
