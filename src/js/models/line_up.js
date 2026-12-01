import { Group, MathUtils, Scene, Vector3 } from "three/webgpu"
import Model from "./model"
import Pose from "./pose"
import REDUCED_MOTION from "./reduced_motion"
import boundsOf from "./bounds_of"

// Each computer is seen alone in a frame of its own, every frame at one scale: as high, in metres, with the same margin either side, room enough for a computer come nearer to turn in. Both are presentation choices.
const FRAME_HEIGHT = 0.34,
  MARGIN = 0.05

// At rest a computer is seen from above; shown, it comes nearer as the eye drops toward its front, and turns from that moment, gathering speed slowly, for as long as it is shown. The eye then aims below its middle, in metres, because the end turned toward it dips further than the far end rises. Presentation choices: elevations in degrees, how many times nearer, how long each takes in milliseconds, and the turn in radians a second.
const RESTING_ELEVATION = 40,
  SHOWN_ELEVATION = 22,
  NEARER = 1.08,
  AIM_DROP = 0.03,
  APPROACH_MILLISECONDS = 450,
  TURN_GATHERING = 4000,
  TURN_SPEED = 0.35,
  SETTLE_MILLISECONDS = 250

// Closer than this, in radians, a turn settling back has arrived.
const SETTLED = 0.001

const UP = new Vector3(0, 1, 0)

// An angle turned back toward square the shorter way, as far as the time
// elapsed brings it, or square once near enough, or at once where motion is
// reduced.
function turnedBack(angle, elapsed) {
  const back = Math.atan2(Math.sin(angle), Math.cos(angle)),
    settled = REDUCED_MOTION.matches || Math.abs(back) < SETTLED,
    closing = 1 - Math.exp(-elapsed / SETTLE_MILLISECONDS)

  return settled ? 0 : back - back * closing
}

export default class LineUp {
  #computers = new Map()
  #distance
  #lastFrameAt = null
  #shown = null

  constructor() {
    const halfField = MathUtils.degToRad(Pose.FIELD_OF_VIEW / 2)

    this.#distance = FRAME_HEIGHT / (2 * Math.tan(halfField))
  }

  async load(computers, { anisotropy, studio, tally }) {
    const loading = computers.map(({ name, language }) =>
        Model.load(name, { anisotropy, small: true, language, tally })
      ),
      models = await Promise.all(loading)

    for (const [index, model] of models.entries()) {
      this.stand(computers[index].name, model, studio)
    }
  }

  // Each computer stands alone in a scene of its own, turning about its middle.
  stand(name, model, studio) {
    const bounds = boundsOf(model),
      middle = new Vector3(),
      pivot = new Group(),
      scene = new Scene(),
      span = bounds.max.x - bounds.min.x + 2 * MARGIN,
      computer = {
        model,
        pivot,
        scene,
        middle,
        span,
        approach: 0,
        turn: 0,
        shownAt: null,
        byHand: 0,
        held: false
      }

    bounds.getCenter(middle)
    pivot.position.copy(middle)
    model.position.sub(middle)
    pivot.add(model)
    studio.light(scene)
    scene.add(pivot)
    this.#computers.set(name, computer)
  }

  // How wide a computer's frame is, in metres, and how wide for its height.
  frameOf(name) {
    const { span } = this.#computers.get(name)

    return { span, aspect: span / FRAME_HEIGHT }
  }

  show(name) {
    this.#shown = name
  }

  // A computer turned by hand, its front carried as far across as the hand
  // goes, and held there until let go.
  turnBy(name, across) {
    const computer = this.#computers.get(name)

    computer.byHand += across
    computer.held = true
  }

  // Let go, a computer still shown gathers its own turn anew.
  letGo(name) {
    const computer = this.#computers.get(name)

    computer.held = false
    computer.shownAt = null
  }

  advance(now) {
    const elapsed = this.#lastFrameAt == null ? 0 : now - this.#lastFrameAt

    let moving = false

    for (const [name, computer] of this.#computers) {
      const shown = name == this.#shown,
        approaching = this.#approach(computer, shown, elapsed),
        turning = this.#turn(computer, shown, now, elapsed),
        turningBack = this.#turnBack(computer, elapsed)

      computer.pivot.rotation.y = computer.turn + computer.byHand
      moving ||= approaching || turning || turningBack
    }

    this.#lastFrameAt = moving ? now : null

    return moving
  }

  // Each computer in the frame the page gives it.
  views(frameOf) {
    const views = []

    for (const [name, computer] of this.#computers) {
      const pose = this.#poseOf(computer),
        frame = frameOf(name)

      views.push({ name, pose, frame, scene: computer.scene, clipped: true })
    }

    return views
  }

  // The computer leaves the line-up as it stands, turned about its middle
  // under the same light, for whatever takes it to turn square.
  release(name) {
    const computer = this.#computers.get(name),
      { model, pivot, middle, turn, byHand } = computer,
      pose = this.#poseOf(computer),
      turned = middle.clone(),
      angle = turn + byHand

    turned.applyAxisAngle(UP, angle)
    pivot.remove(model)
    model.rotation.y = angle
    model.position.subVectors(middle, turned)
    this.#computers.delete(name)

    return { model, pose }
  }

  dispose() {
    for (const { model } of this.#computers.values()) {
      model.dispose()
    }
  }

  #approach(computer, shown, elapsed) {
    const target = shown ? 1 : 0,
      step = REDUCED_MOTION.matches ? 1 : elapsed / APPROACH_MILLISECONDS,
      remaining = target - computer.approach

    computer.approach += Math.sign(remaining) * Math.min(Math.abs(remaining), step)

    return computer.approach != target
  }

  // A computer shown turns, gathering speed slowly, but not while held by hand;
  // one no longer shown stands while held, and once let go turns back the
  // shorter way from all it was turned, its own turn and the hand's together.
  #turn(computer, shown, now, elapsed) {
    const still = REDUCED_MOTION.matches

    if (shown) {
      computer.shownAt ??= now

      const turningFor = now - computer.shownAt,
        gathered = MathUtils.clamp(turningFor / TURN_GATHERING, 0, 1),
        turning = !still && !computer.held,
        speed = turning ? TURN_SPEED * gathered ** 2 : 0

      computer.turn += (speed * elapsed) / 1000

      return turning
    }

    const { held } = computer

    computer.shownAt = null

    if (held) {
      return false
    }

    computer.turn += computer.byHand
    computer.byHand = 0
    computer.turn = turnedBack(computer.turn, elapsed)

    return computer.turn != 0
  }

  // A computer let go turns back from wherever the hand left it.
  #turnBack(computer, elapsed) {
    const { held } = computer

    if (held) {
      return false
    }

    computer.byHand = turnedBack(computer.byHand, elapsed)

    return computer.byHand != 0
  }

  #poseOf({ middle, approach }) {
    const pose = new Pose(),
      eased = MathUtils.smoothstep(approach, 0, 1),
      elevation = MathUtils.lerp(RESTING_ELEVATION, SHOWN_ELEVATION, eased)

    pose.aim.copy(middle)
    pose.aim.y -= AIM_DROP * eased
    pose.elevation = MathUtils.degToRad(elevation)
    pose.distance = this.#distance / MathUtils.lerp(1, NEARER, eased)

    return pose
  }
}
