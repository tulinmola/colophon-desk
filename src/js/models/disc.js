import Label from "./label"
import REDUCED_MOTION from "./reduced_motion"
import { Vector3 } from "three/webgpu"
import boundsOf from "./bounds_of"

// How long the disc takes on each leg of its journey, in milliseconds, is a presentation choice, not a measurement of the machine.
const LIFT = 360,
  PUSH = 520,
  POP = 200,
  PULL = 400,
  LOWER = 420

// Neither how far in a seated disc stands, nor how far an eject throws it back
// out, is measured anywhere: its label end is taken flush with the drive's face
// and the throw at 30 mm, enough of the disc to take hold of.
const THROWN_OUT = 0.03

// A disc, its label and its journey into a drive, read by the machine it is
// given to.
export default class Disc {
  model

  // The room the machine gives a disc, which an image must stand inside, and
  // the images it reads.
  capacity
  suffixes

  #arrived = null
  #bound
  #label
  #from = new Vector3()
  #machine
  #journey = []
  #over = new Vector3()
  #proud = new Vector3()
  #rest = new Vector3()
  #seated = new Vector3()
  #started = null

  constructor(model, slotMiddle, machine) {
    const lying = boundsOf(model),
      middle = (lying.min.y + lying.max.y) / 2 - model.position.y,
      labelEnd = lying.max.z - model.position.z,
      height = slotMiddle.y - middle

    const label = model.getObjectByName("label")

    this.model = model
    this.capacity = machine.discCapacity
    this.suffixes = machine.discSuffixes
    this.#machine = machine
    this.#label = new Label(label)
    this.#rest.copy(model.position)
    this.#over.copy(this.#rest).setY(height)
    this.#seated.set(slotMiddle.x, height, slotMiddle.z - labelEnd)
    this.#proud.copy(this.#seated).setZ(this.#seated.z + THROWN_OUT)
    this.#bound = this.#rest
    model.visible = false
  }

  // There is one disc here, so a disc offered while one is in takes its own
  // place. Answers once it is seated in the drive, or turned back before it.
  insert(filename) {
    const swapping = this.#bound == this.#seated,
      journey = swapping ? [...this.#outward(), ...this.#inward()] : this.#inward()

    this.#label.write(filename)
    this.model.visible = true
    this.#travel(journey)

    return new Promise(resolve => {
      this.#arrived = resolve
    })
  }

  // The image the disc carries, given to the machine once it is seated:
  // whether the machine takes it.
  put(bytes) {
    return this.#machine.insertDisc(bytes)
  }

  problem() {
    return this.#machine.discProblem()
  }

  // A file the machine would not read was never a disc, so the label it was
  // shown under is taken off again.
  erase() {
    this.#label.erase()
  }

  // The machine lets go of it at once, and a disc on its way in is turned
  // around before the machine is ever given it.
  eject() {
    const throwing = this.#bound == this.#seated

    this.#machine.ejectDisc()

    if (throwing) {
      const outward = this.#outward()

      this.#travel(outward)
    }
  }

  dispose() {
    this.#label.dispose()
    this.model.dispose()
  }

  advance(now) {
    const travelling = this.#journey.length > 0

    if (!travelling) {
      return
    }

    this.#started ??= now

    const [leg] = this.#journey,
      instant = leg.milliseconds == 0,
      run = instant ? 1 : (now - this.#started) / leg.milliseconds,
      progress = Math.min(run, 1),
      arrived = progress == 1

    if (arrived) {
      const seated = leg.to == this.#seated

      this.model.position.copy(leg.to)
      this.#from.copy(leg.to)
      this.#started = null
      this.#journey.shift()

      if (seated) {
        this.#answer(true)
      }

      return
    }

    const eased = progress * progress * (3 - 2 * progress)

    this.model.position.lerpVectors(this.#from, leg.to, eased)
  }

  // A drive may stand higher than the cabinet's front below it, so the disc
  // travels to and from it only at its slot's height.
  #inward() {
    return [
      { to: this.#over, milliseconds: LIFT },
      { to: this.#seated, milliseconds: PUSH }
    ]
  }

  // A disc turned back on its way in leaves from where it stands: one still
  // rising is lowered again, and one not yet in as far as the throw is pulled
  // straight out.
  #outward() {
    const at = this.model.position,
      rising = at.y < this.#over.y,
      pastThrow = at.z < this.#proud.z,
      pull = { to: this.#over, milliseconds: PULL },
      lower = { to: this.#rest, milliseconds: LOWER }

    if (rising) {
      return [lower]
    }

    if (pastThrow) {
      return [{ to: this.#proud, milliseconds: POP }, pull, lower]
    }

    return [pull, lower]
  }

  // A journey begun turns back whatever disc was still on its way in.
  #travel(journey) {
    const cut = REDUCED_MOTION.matches,
      legs = cut ? journey.map(leg => ({ ...leg, milliseconds: 0 })) : journey,
      [last] = legs.slice(-1)

    this.#answer(false)
    this.#bound = last.to
    this.#from.copy(this.model.position)
    this.#journey = legs
    this.#started = null
  }

  #answer(seated) {
    this.#arrived?.(seated)
    this.#arrived = null
  }
}
