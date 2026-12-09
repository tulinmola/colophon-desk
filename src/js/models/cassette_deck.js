import { MeshStandardNodeMaterial, Quaternion, RepeatWrapping, Vector3 } from "three/webgpu"
import { texture, uniform, uv, vec2 } from "three/tsl"
import REDUCED_MOTION from "./reduced_motion"

// How fast a key travels, a lid swings and a cassette is carried, in milliseconds, are presentation choices: no damper is among the 464's lid's parts, so its lid springs up quickly, and every other deck's is timed as the 464's.
const KEY_TRAVEL = 120,
  LID_OPENING = 180,
  LID_CLOSING = 420,
  LIFT = 360,
  CARRY = 520,
  SLIDE = 420

// A tab hidden for a while owes the deck no winding: it loses the time, as the machine does, which is run at most 80 ms at a time, src/js/emulator/machine.js.
const LONGEST_STEP = 80

// How high a cassette is lifted off the desk, in metres, is a presentation choice.
const LIFTED = 0.06

const DIGITS = 10

function poseOf(object) {
  const position = new Vector3(),
    quaternion = new Quaternion(),
    scale = new Vector3()

  object.updateWorldMatrix(true, false)
  object.matrixWorld.decompose(position, quaternion, scale)

  return { position, quaternion }
}

function smoothed(progress) {
  return progress * progress * (3 - 2 * progress)
}

// A counter's wheel turns on its own a figure at a time; each one past the first is carried on only as the wheel before it rolls from 9 to 0.
function wheelFigures(count, wheels) {
  const figures = []

  for (let wheel = 0; wheel < wheels; wheel++) {
    const unit = DIGITS ** wheel,
      whole = Math.floor(count / unit),
      below = count - whole * unit,
      carrying = Math.max(0, below - (unit - 1)),
      turned = whole + carrying

    figures.push(((turned % DIGITS) + DIGITS) % DIGITS)
  }

  return figures
}

// A wheel's print is its ten figures down a strip, and the window shows a figure's height of it, from as far down as the wheel has turned. That the figures roll up the window as they count up is a guess.
// three's converted standard material does not follow a texture's offset once it is drawn, so the turn is a uniform of the wheel's own material.
function rollingWheel(model, name) {
  const wheel = model.getObjectByName(name),
    { map, roughness, metalness } = wheel.material,
    turned = uniform(0),
    across = uv().x,
    down = uv().y.add(turned).div(DIGITS),
    figure = vec2(across, down),
    material = new MeshStandardNodeMaterial({ roughness, metalness })

  map.wrapT = RepeatWrapping
  map.needsUpdate = true
  material.colorNode = texture(map, figure)
  wheel.material.dispose()
  wheel.material = material

  return turned
}

// A counter's wheels, from the units up, counting the turns of the left spindle as they are made, so a cassette changed leaves it where it stood.
class Counter {
  #count = 0
  #countsPerTurn
  #wheelTurns

  constructor(model, { wheels, countsPerTurn }) {
    this.#countsPerTurn = countsPerTurn
    this.#wheelTurns = wheels.map(name => rollingWheel(model, name))
    this.#show()
  }

  turn(turns) {
    this.#count += turns * this.#countsPerTurn
    this.#show()
  }

  reset() {
    this.#count = 0
    this.#show()
  }

  #show() {
    const figures = wheelFigures(this.#count, this.#wheelTurns.length)

    for (const [wheel, turned] of this.#wheelTurns.entries()) {
      turned.value = figures[wheel]
    }
  }
}

// A cassette deck worked by hand: its lid, its keys, its counter where it has one, and the cassette it is given, played by the machine it is joined to. Each deck says where it takes the 464's keys for its own.
// What each of the 464's keys does is its user instructions' [A], ch. 2: https://archive.org/details/cpc464.en. PLAY, REW and F.F. latch, and STOP/EJECT releases them, "and reset all the cassette operation keys to the original state. If the key is released and then pressed again, the cassette lid will open." REC works only held with PLAY, which a single pointer cannot do, so it goes down and comes back. PAUSE stays down on its own, "check that the [PAUSE] key has not been accidentally pressed down", and is pressed on and pressed off.
// Pressing one of PLAY, REW and F.F. while another is down releases it, as the one locking plate behind them would, and PAUSE, which has a lock plate of its own, stays as it stands through STOP/EJECT [A], the 464's service manual's parts, "Locking Plate 170206" and "Pause Lock Plate 809168": https://archive.org/details/Amstrad_CPC464_Service_Manual_1985_Amstrad_Consumer_Electronics; how the plates behave is read from those parts, and is a guess.
// At the tape's end a trip in the mechanism lets PLAY up [A], the user instructions, ch. 2: "Both the [REC] and [PLAY] keys are reset by a mechanical trip in the mechanism when the cassette tape reaches its end." F.F. and REW stall there instead. PLAY is let up too where the machine stopped the tape at a stop its image marks, as an emulator stops one for its reader: a choice, as a real tape runs on there.
export default class CassetteDeck {
  // The room the machine gives a tape, which an image must stand inside, and the images it reads.
  capacity
  suffixes

  // The parts a reader works, and with them what the deck's view frames.
  worked
  framed

  #angles = new Map()
  #arrived = null
  #cassette
  #counter
  #engaged = false
  #figures
  #held = new Map()
  #journey = []
  #keys = new Map()
  #last = null
  #latched = new Set()
  #leftTurns = 0
  #lid
  #loaded = false
  #machine
  #position = 0
  #resets
  #rest
  #scene
  #seat
  #seated = false
  #started = null
  #travelling
  #winding

  constructor(model, cassette, machine, figures) {
    const { keys, lid, counter, framed } = figures,
      counted = counter != null,
      resets = counted ? [counter.reset] : [],
      worked = [lid, ...Object.values(keys), ...resets],
      partsOf = names => names.map(name => model.getObjectByName(name))

    this.capacity = machine.tapeCapacity
    this.suffixes = machine.tapeSuffixes
    this.worked = partsOf(worked)
    this.framed = partsOf([...worked, ...framed])
    this.#cassette = cassette
    this.#counter = counted ? new Counter(model, counter) : null
    this.#figures = figures
    this.#machine = machine
    this.#resets = resets
    this.#lid = model.getObjectByName(lid)
    this.#seat = model.getObjectByName("cassette-seat")
    this.#scene = cassette.model.parent
    this.#rest = poseOf(cassette.model)
    this.#travelling = [keys.play, keys.rewind, keys.fastForward]
    this.#winding = { [keys.rewind]: -1, [keys.fastForward]: 1 }

    for (const name of Object.values(keys)) {
      const key = model.getObjectByName(name)

      this.#keys.set(name, { key, rest: key.rotation.x })
      this.#angles.set(name, 0)
    }
  }

  // A cassette is carried by hand, so the deck takes no other while one is on its way.
  get carrying() {
    return this.#journey.length > 0
  }

  // What a click on one of the deck's parts asks of it: a key pressed or the counter reset.
  answers(name) {
    const { keys } = this.#figures,
      pressed = Object.values(keys).includes(name),
      resetting = this.#resets.includes(name)

    if (pressed) {
      return "press"
    }

    return resetting ? "reset" : null
  }

  // A cassette offered while one is in takes its own place, as the disc does, the lid standing open between them; STOP/EJECT first lets up whatever is down, as the reader would have to press it. Answers once the cassette is seated and the lid shut on it.
  insert(filename) {
    const carriedOut = this.#seated ? this.#carriedOut() : [],
      writing = { milliseconds: 0, end: () => this.#cassette.write(filename) },
      releasing = { milliseconds: KEY_TRAVEL, begin: () => this.#releaseAll() },
      down = this.#anyDown(),
      first = down ? [releasing] : [],
      opening = this.#opening(),
      inward = this.#inward()

    this.#travel([...first, ...opening, ...carriedOut, writing, ...inward])

    return new Promise(resolve => {
      this.#arrived = resolve
    })
  }

  // The tape the cassette carries, given to the machine once it is seated:
  // whether the machine takes it.
  put(bytes) {
    const machine = this.#machine,
      inserted = machine.insertTape(bytes)

    if (inserted) {
      const recorded = machine.tapeRecorded()

      this.#cassette.wind(recorded)
      this.#position = 0
      this.#leftTurns = this.#cassette.leftTurns(0)
      this.#loaded = true
      this.#engage()
      this.#turn()
    }

    return inserted
  }

  problem() {
    return this.#machine.tapeProblem()
  }

  // A cassette the machine would not read was never a tape, so the label it was shown under is taken off again.
  erase() {
    this.#cassette.erase()
  }

  eject() {
    const outward = this.#outward()

    this.#travel(outward)
  }

  // Returns whether the press took the tape out of the machine. A key pressed while a cassette is being carried is not pressed.
  press(name) {
    const carrying = this.carrying,
      { keys } = this.#figures

    if (carrying) {
      return false
    }

    switch (name) {
      case keys.play:
      case keys.rewind:
      case keys.fastForward:
        this.#latch(name)
        return false
      case keys.pause:
        this.#toggle(name)
        return false
      case keys.record:
        this.#dip(name)
        return false
      case keys.stop:
        return this.#stop()
      default:
        throw new Error(`The deck has no key named ${name}`)
    }
  }

  resetCounter() {
    this.#counter.reset()
  }

  advance(now) {
    const since = this.#last == null ? 0 : now - this.#last,
      elapsed = Math.min(since, LONGEST_STEP)

    this.#last = now
    this.#runTape(elapsed)
    this.#moveKeys(elapsed)
    this.#runJourney(now)
  }

  dispose() {
    this.#cassette.dispose()
  }

  #latch(name) {
    const released = this.#travelling.filter(other => other != name)

    for (const other of released) {
      this.#release(other)
    }

    this.#latched.add(name)
    this.#engage()
  }

  #toggle(name) {
    const down = this.#latched.has(name)

    if (down) {
      this.#latched.delete(name)
    } else {
      this.#latched.add(name)
    }

    this.#engage()
  }

  #release(name) {
    const winding = name in this.#winding && this.#latched.has(name) && this.#loaded

    this.#latched.delete(name)

    // The reader plays only forward, so a wound tape is told where it stands once the winding stops.
    if (winding) {
      this.#machine.windTape(this.#position)
    }
  }

  // A key that does not latch is held down for as long as it takes to reach the bottom, and comes back up.
  #dip(name) {
    this.#held.set(name, KEY_TRAVEL)
  }

  #anyDown() {
    return this.#travelling.some(name => this.#latched.has(name))
  }

  #releaseAll() {
    for (const name of this.#travelling) {
      this.#release(name)
    }

    this.#engage()
    this.#dip(this.#figures.keys.stop)
  }

  // STOP/EJECT releases what is down; with nothing down it opens the lid, and a cassette in comes out.
  #stop() {
    const down = this.#anyDown()

    if (down) {
      this.#releaseAll()
      return false
    }

    const ejecting = this.#seated

    this.eject()

    return ejecting
  }

  // The head is on the tape while PLAY is down and PAUSE is not, and there is a tape to be on.
  #engage() {
    const { keys } = this.#figures,
      playing = this.#latched.has(keys.play) && !this.#latched.has(keys.pause),
      engaged = playing && this.#loaded,
      changed = engaged != this.#engaged

    if (changed) {
      this.#engaged = engaged
      this.#machine.engageTape(engaged)
    }
  }

  // While the head is on the tape the machine says where it stands; F.F. and REW wind it only while the deck's motor runs.
  #runTape(elapsed) {
    const machine = this.#machine,
      loaded = this.#loaded

    if (!loaded) {
      return
    }

    const length = this.#cassette.playingTime,
      direction = this.#windingDirection(),
      winding = direction != 0 && this.motorRuns()

    if (this.#engaged) {
      this.#position = machine.tapePosition()
    } else if (winding) {
      const turns = direction * this.#figures.windingTurnsPerMillisecond * elapsed

      this.#position = this.#cassette.positionAfter(this.#position, turns)
    }

    const ended = this.#position >= length,
      halted = machine.tapeHalted(),
      tripped = this.#engaged && (ended || halted)

    if (tripped) {
      this.#latched.delete(this.#figures.keys.play)
      this.#engage()
    }

    this.#turn()
  }

  #windingDirection() {
    for (const [name, direction] of Object.entries(this.#winding)) {
      const down = this.#latched.has(name)

      if (down) {
        return direction
      }
    }

    return 0
  }

  #turn() {
    const turns = this.#cassette.leftTurns(this.#position)

    this.#counter?.turn(turns - this.#leftTurns)
    this.#leftTurns = turns
    this.#cassette.turn(this.#position)
  }

  #moveKeys(elapsed) {
    const { pressed, latched } = this.#figures,
      still = REDUCED_MOTION.matches,
      step = (pressed / KEY_TRAVEL) * elapsed

    for (const [name, left] of this.#held) {
      const released = left <= elapsed

      if (released) {
        this.#held.delete(name)
      } else {
        this.#held.set(name, left - elapsed)
      }
    }

    for (const [name, { key, rest }] of this.#keys) {
      const held = this.#held.has(name),
        down = this.#latched.has(name),
        resting = down ? latched : 0,
        target = held ? pressed : resting,
        angle = this.#angles.get(name),
        gap = target - angle,
        distance = Math.abs(gap),
        stepped = Math.min(step, distance),
        turned = still ? target : angle + Math.sign(gap) * stepped

      this.#angles.set(name, turned)
      key.rotation.x = rest + turned
    }
  }

  #travel(steps) {
    const cut = REDUCED_MOTION.matches,
      legs = cut ? steps.map(step => ({ ...step, milliseconds: 0 })) : steps

    this.#journey.push(...legs)
  }

  #runJourney(now) {
    while (this.#journey.length > 0) {
      const [step] = this.#journey,
        beginning = this.#started == null

      if (beginning) {
        this.#started = now
        step.begin?.()
      }

      const instant = step.milliseconds == 0,
        progress = instant ? 1 : Math.min((now - this.#started) / step.milliseconds, 1)

      const eased = smoothed(progress)

      step.update?.(eased)

      const unfinished = progress < 1

      if (unfinished) {
        return
      }

      step.end?.()
      this.#journey.shift()
      this.#started = null
    }
  }

  // STOP/EJECT pressed, and the lid springs up; a tape in it leaves the spindles as it goes.
  #opening() {
    const { keys, openLid } = this.#figures

    return [
      { milliseconds: KEY_TRAVEL, begin: () => this.#dip(keys.stop) },
      {
        milliseconds: LID_OPENING,
        begin: () => this.#takeOut(),
        update: progress => this.#swing(progress * openLid)
      }
    ]
  }

  #closing() {
    const { openLid } = this.#figures

    return [
      {
        milliseconds: LID_CLOSING,
        update: progress => this.#swing((1 - progress) * openLid)
      }
    ]
  }

  // The lid opened, a cassette in it carried out, and the lid shut behind it.
  #outward() {
    const opening = this.#opening(),
      carriedOut = this.#seated ? this.#carriedOut() : [],
      closing = this.#closing()

    return [...opening, ...carriedOut, ...closing]
  }

  // Out of the open deck and down to the desk.
  #carriedOut() {
    return [
      this.#carry(() => this.#mouth(), SLIDE),
      this.#carry(() => this.#lifted(), CARRY),
      this.#carry(() => this.#rest, LIFT)
    ]
  }

  // Up off the desk, into the open deck, and the lid shut on it.
  #inward() {
    return [
      this.#carry(() => this.#lifted(), LIFT),
      this.#carry(() => this.#mouth(), CARRY),
      this.#carry(() => this.#seatPose(), SLIDE),
      { milliseconds: 0, end: () => this.#seatCassette() },
      ...this.#closing(),
      { milliseconds: 0, end: () => this.#answer() }
    ]
  }

  #answer() {
    this.#arrived?.(true)
    this.#arrived = null
  }

  #seatCassette() {
    const model = this.#cassette.model

    this.#seat.add(model)
    model.position.set(0, 0, 0)
    model.quaternion.identity()
    this.#seated = true
  }

  #takeOut() {
    const loaded = this.#loaded

    if (loaded) {
      this.#loaded = false
      this.#engage()
      this.#machine.ejectTape()
    }
  }

  #swing(angle) {
    this.#lid.rotation.x = -angle
  }

  #carry(destination, milliseconds) {
    const leg = { destination, from: null, to: null }

    return {
      milliseconds,
      begin: () => this.#takeUp(leg),
      update: progress => this.#carryAlong(leg, progress)
    }
  }

  // A cassette is carried in the room's own terms, whatever it hung from before.
  #takeUp(leg) {
    const model = this.#cassette.model

    this.#scene.attach(model)
    this.#seated = false
    leg.from = { position: model.position.clone(), quaternion: model.quaternion.clone() }
    leg.to = leg.destination()
  }

  #carryAlong({ from, to }, progress) {
    const model = this.#cassette.model

    model.position.lerpVectors(from.position, to.position, progress)
    model.quaternion.slerpQuaternions(from.quaternion, to.quaternion, progress)
  }

  #seatPose() {
    return poseOf(this.#seat)
  }

  // Where a cassette is brought before it goes into the seat, given in the seat's own terms.
  #mouth() {
    const seat = this.#seatPose(),
      approach = this.#figures.approach.clone().applyQuaternion(seat.quaternion)

    return { position: seat.position.add(approach), quaternion: seat.quaternion }
  }

  #lifted() {
    const position = this.#rest.position.clone()

    position.y += LIFTED

    return { position, quaternion: this.#rest.quaternion }
  }
}
