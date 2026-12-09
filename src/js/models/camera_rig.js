import {
  Box3,
  MathUtils,
  PerspectiveCamera,
  Raycaster,
  Sphere,
  Spherical,
  Vector3
} from "three/webgpu"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import Pose from "./pose"
import REDUCED_MOTION from "./reduced_motion"

// Where the camera stands, how far it may turn and how it travels are presentation choices, not measurements of the machine. Each view looks at its subject from a heading and an elevation in degrees, keeping that share of the frame clear around it, and from no closer than its closest, in metres.
const DESK_VIEW = { heading: -32, elevation: 16, margin: 0.25 },
  SET_VIEW = { heading: 0, elevation: 14, margin: 0.03 },
  DISPLAY_VIEW = { heading: 0, elevation: 6, margin: 0.12 },
  DRIVE_VIEW = { heading: -22, elevation: 34, margin: 0.1, closest: 0.45 },
  DATACORDER_VIEW = { heading: -12, elevation: 48, margin: 0.12, closest: 0.3 },
  RECORDER_VIEW = { heading: -12, elevation: 52, margin: 0.22, closest: 0.3 },
  POWER_VIEW = { heading: -25, elevation: 55, margin: 0.35, closest: 0.2 },
  KEYS_VIEW = { heading: 0, elevation: 62, margin: 0.04 },
  WORKED_VIEWS = {
    power: POWER_VIEW,
    drive: DRIVE_VIEW,
    datacorder: DATACORDER_VIEW,
    recorder: RECORDER_VIEW,
    keys: KEYS_VIEW
  }

const WIDEST_HEADING = 75

// The camera backs away no further than this many times the distance the whole desk needs.
const FURTHEST_RETREAT = 1.5

const FLIGHT_MILLISECONDS = 900

// The share of its turn a released camera keeps each frame.
const GLIDE = 0.92

function cornersOf({ min, max }) {
  const corners = []

  for (const x of [min.x, max.x]) {
    for (const y of [min.y, max.y]) {
      for (const z of [min.z, max.z]) {
        const corner = new Vector3(x, y, z)

        corners.push(corner)
      }
    }
  }

  return corners
}

// Each corner, carried along the frame's edge to the plane through the
// subject's middle, marks how far the frame must span there.
function fit(corners, axis, forward, slope) {
  let spanStart = Infinity,
    spanEnd = -Infinity

  for (const corner of corners) {
    const along = corner.dot(axis),
      deep = corner.dot(forward)

    spanStart = Math.min(spanStart, along + slope * deep)
    spanEnd = Math.max(spanEnd, along - slope * deep)
  }

  return { along: (spanStart + spanEnd) / 2, distance: (spanEnd - spanStart) / (2 * slope) }
}

// The key a pointer is over, by the number the firmware reads it by, and by
// the shift it closes as well where that is a place of its own.
function keyOf(hit) {
  const keys = hit?.object.geometry.getAttribute("_KEY")

  if (!keys) {
    return null
  }

  const key = keys.getX(hit.instanceId),
    shifts = hit.object.geometry.getAttribute("_SHIFT"),
    shift = shifts ? shifts.getX(hit.instanceId) : key

  return shift == key ? key : { key, shift }
}

function sphericalOf({ eye, target }) {
  const offset = new Vector3().subVectors(eye, target)

  return new Spherical().setFromVector3(offset)
}

// The camera sees through the one lens every view on the canvas shares, and
// answers where it stands as a pose for the canvas to draw from.
export default class CameraRig {
  camera = new PerspectiveCamera(Pose.FIELD_OF_VIEW, 1)
  view = null
  #controls
  #fitted = false
  #flight = null
  #leadsTo = new Map()
  #models = []
  #pose = new Pose()
  #raycaster = new Raycaster()
  #turning = false
  #views = null

  constructor() {
    const controls = new OrbitControls(this.camera),
      widest = MathUtils.degToRad(WIDEST_HEADING)

    controls.enablePan = false
    controls.dampingFactor = 1 - GLIDE
    controls.minAzimuthAngle = -widest
    controls.maxAzimuthAngle = widest
    controls.maxPolarAngle = Math.PI / 2
    controls.addEventListener("start", this.onTurnStarted.bind(this))
    controls.addEventListener("change", this.onTurned.bind(this))
    controls.addEventListener("end", this.onTurnEnded.bind(this))

    this.#controls = controls
  }

  // The whole desk is everything standing on it, the display among the
  // pieces; each place worked, where the desk has it, is the parts the reader
  // works there and the face framed to watch them.
  use({ computer, display, pieces, power, drive, datacorder, recorder, keys }) {
    const glass = display.getObjectByName("screen"),
      leadsTo = this.#leadsTo,
      worked = { power, drive, datacorder, recorder, keys }

    // A box takes its object's ancestors as they last stood, and nothing has
    // been drawn yet to carry the pieces to their places about the computer.
    for (const standing of [computer, ...pieces]) {
      standing.updateWorldMatrix(true, true)
    }

    const set = new Box3().setFromObject(computer).expandByObject(display),
      whole = set.clone(),
      screen = new Box3().setFromObject(glass),
      views = new Map([
        ["desk", { subject: whole, ...DESK_VIEW }],
        ["set", { subject: set, ...SET_VIEW }],
        ["display", { subject: screen, ...DISPLAY_VIEW }]
      ])

    for (const piece of pieces) {
      whole.expandByObject(piece)
    }

    display.traverse(part => leadsTo.set(part, "display"))

    for (const [view, place] of Object.entries(worked)) {
      if (!place) {
        continue
      }

      views.set(view, { subject: place.face, ...WORKED_VIEWS[view] })

      for (const part of place.parts) {
        part.traverse(piece => leadsTo.set(piece, view))
      }
    }

    this.#models = [computer, ...pieces]
    this.#views = views

    const pose = this.#standingFor("desk")

    this.view = "desk"
    this.#boundRetreat()
    this.#stand(pose)
  }

  // A drag on the element given turns the camera, and a wheel or a pinch
  // carries it nearer or further; the function given is told whenever the
  // controls move it, by hand or gliding on.
  turnFrom(element, moved) {
    this.#controls.addEventListener("change", moved)
    this.#controls.connect(element)
  }

  look(view) {
    const still = REDUCED_MOTION.matches

    this.#stopGliding()
    this.view = view

    if (still) {
      const pose = this.#standingFor(view)

      this.#flight = null
      this.#stand(pose)
      return
    }

    const from = { eye: this.camera.position.clone(), target: this.#controls.target.clone() }

    this.#flight = { from, started: null }
  }

  advance(now) {
    const flight = this.#flight

    if (!flight) {
      this.#controls.update()
      return
    }

    flight.started ??= now

    const progress = Math.min((now - flight.started) / FLIGHT_MILLISECONDS, 1),
      to = this.#standingFor(this.view),
      arrived = progress == 1

    if (arrived) {
      this.#flight = null
      this.#stand(to)
      return
    }

    const eased = MathUtils.smootherstep(progress, 0, 1),
      start = sphericalOf(flight.from),
      end = sphericalOf(to),
      radius = start.radius * (end.radius / start.radius) ** eased,
      phi = MathUtils.lerp(start.phi, end.phi, eased),
      theta = MathUtils.lerp(start.theta, end.theta, eased),
      offset = new Vector3().setFromSphericalCoords(radius, phi, theta),
      target = new Vector3().lerpVectors(flight.from.target, to.target, eased)

    this.#controls.target.copy(target)
    this.camera.position.copy(target).add(offset)
    this.camera.lookAt(target)
  }

  // Where the camera stands, as the canvas draws it.
  pose() {
    const pose = this.#pose,
      target = this.#controls.target,
      offset = new Vector3().subVectors(this.camera.position, target),
      distance = offset.length()

    pose.aim.copy(target)
    pose.distance = distance
    pose.elevation = Math.asin(offset.y / distance)
    pose.heading = Math.atan2(offset.x, offset.z)

    return pose
  }

  // The views are fitted to a frame this wide for its height. A frame taller
  // than wide opens on the computer and its display, which the whole desk
  // would leave small.
  fit(aspect) {
    const camera = this.camera,
      opening = !this.#fitted,
      upright = aspect < 1,
      standing = this.view != null && this.#flight == null

    if (opening) {
      this.view = upright ? "set" : "desk"
      this.#fitted = true
    }

    camera.aspect = aspect
    camera.updateProjectionMatrix()
    this.#boundRetreat()

    if (standing) {
      const pose = this.#standingFor(this.view)

      this.#stand(pose)
    }
  }

  pick(pointer) {
    const raycaster = this.#raycaster

    raycaster.setFromCamera(pointer, this.camera)

    const [nearest] = raycaster.intersectObjects(this.#models),
      part = nearest?.object,
      key = keyOf(nearest)

    return { name: part?.name, view: this.#leadsTo.get(part), key }
  }

  dispose() {
    this.#controls.dispose()
  }

  onTurnStarted() {
    this.#turning = true
    this.#letGlide()
  }

  onTurned() {
    const turning = this.#turning

    if (turning) {
      this.#flight = null
      this.view = null
    }
  }

  onTurnEnded() {
    this.#turning = false
  }

  #letGlide() {
    this.#controls.enableDamping = !REDUCED_MOTION.matches
  }

  // OrbitControls offers no way to stop a glide but to spend it: one update
  // without damping spends what is left, and the camera is put back where it was.
  // That update fires a change, which a pointer still held reads as a turn.
  #stopGliding() {
    const controls = this.#controls,
      eye = this.camera.position.clone(),
      facing = this.camera.quaternion.clone(),
      target = controls.target.clone()

    controls.enableDamping = false
    controls.update()
    this.camera.position.copy(eye)
    this.camera.quaternion.copy(facing)
    controls.target.copy(target)
    this.#letGlide()
  }

  #boundRetreat() {
    const whole = this.#standingFor("desk")

    this.#controls.maxDistance = whole.eye.distanceTo(whole.target) * FURTHEST_RETREAT
  }

  #stand({ eye, target, radius }) {
    const controls = this.#controls

    this.camera.position.copy(eye)
    controls.target.copy(target)
    controls.minDistance = radius
    controls.update()
  }

  #standingFor(view) {
    const { subject, heading, elevation, margin, closest = 0 } = this.#views.get(view),
      camera = this.camera,
      polar = MathUtils.degToRad(90 - elevation),
      azimuth = MathUtils.degToRad(heading),
      halfField = MathUtils.degToRad(camera.fov / 2),
      backward = new Vector3().setFromSphericalCoords(1, polar, azimuth),
      forward = backward.clone().negate(),
      across = new Vector3().crossVectors(forward, camera.up).normalize(),
      upward = new Vector3().crossVectors(across, forward),
      vertical = Math.tan(halfField) * (1 - margin),
      horizontal = vertical * camera.aspect,
      centre = new Vector3(),
      holding = new Sphere()

    subject.getCenter(centre)
    subject.getBoundingSphere(holding)

    const corners = cornersOf(subject).map(corner => corner.sub(centre)),
      sideways = fit(corners, across, forward, horizontal),
      upwards = fit(corners, upward, forward, vertical),
      distance = Math.max(sideways.distance, upwards.distance, closest),
      target = centre
        .clone()
        .addScaledVector(across, sideways.along)
        .addScaledVector(upward, upwards.along),
      eye = target.clone().addScaledVector(backward, distance)

    return { eye, target, radius: holding.radius }
  }
}
