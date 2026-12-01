import { Box3, Scene, Vector3 } from "three/webgpu"
import { Cpc, Spectrum } from "../emulator"
import { Amplifier } from "../sound"
import COMPUTERS from "../computers"
import CameraRig from "./camera_rig"
import Disc from "./disc"
import GlassTop from "./glass_top"
import Lm1889 from "./lm1889"
import Model from "./model"
import Modulator from "./modulator"
import PIECES from "../pieces"
import Receiver from "./receiver"
import Tea2000 from "./tea2000"
import { arrange } from "./arrangement"
import boundsOf from "./bounds_of"
import { loadHandwriting } from "./handwriting"

// One chosen gap of 30 mm stands between the computer's cabinet and the disc's rear: an arrangement choice, not a measurement; the display stands behind as every desk is arranged.
const GAP = 0.03,
  CABINET_PARTS = ["cabinet-top", "cabinet-bottom"]

// No source here gives the colour of a lamp alight, and the lenses were sampled with the computer standing off, so a lamp glowing in its lens's own hue, and how brightly, are both guesses.
const LAMP_GLOW = 1

// The computers the desk runs, each by the machine that runs it, what puts its
// picture on a television's aerial, the disc that lies before its drive where
// it has one, the displays whose glass it draws the picture on, and those it
// is heard before where it is not heard before them all.
const RUNNING = {
  cpc664: {
    machine: Cpc,
    aerial: Modulator,
    disc: "cf2",
    displays: ["ctm644", "gt65", "kv1400"]
  },
  cpc6128: {
    machine: Cpc,
    aerial: Modulator,
    disc: "cf2",
    displays: ["ctm644", "gt65", "kv1400"]
  },
  spectrum48: { machine: Spectrum, aerial: Lm1889, displays: ["kv1400"] },
  // Before a monitor a +2 is heard at its SOUND socket: "If the monitor has an
  // audio input, then this should be connected to the SOUND socket at the back
  // of the +2" [A], user manual p. 199: https://archive.org/download/sinclair-zx-spectrum-plus-2-manual/page/n199.jpg,
  // and the French +2's lead carries the same mix to the monitor: its RGB
  // socket's pin 3, joined to that socket by LK8 [A], the +2's service manual
  // p. 5: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Repair/Service%20Manual%20%2B2.pdf,
  // goes to SCART 2 and 6 [D], traced by its owner: https://www.system-cfg.com/detailcollection.php?ident=84.
  // That socket mixes the sound chip, the MIC line and the tape's line in
  // proportions of its own, which the emulator gives nowhere, so before the
  // CM8833 the +2 is silent.
  spectrumplus2: {
    machine: Spectrum,
    aerial: Tea2000,
    displays: ["kv1400", "cm8833"],
    heardBefore: ["kv1400"]
  }
}

// The desk switched on: the computer running, its picture on the glass, its
// sound heard, and a disc lying before its drive where it has one, all seen by
// a camera the reader turns.
export default class Desk {
  scene = new Scene()
  disc = null
  machine = null
  settings

  // What the picture is shown on: a monitor or a television.
  displayKind
  #amplifier
  #aspect = null
  #computer
  #driveLens = null
  #glass
  #name
  #pieces = []
  #powerLens = null
  #rig = new CameraRig()

  // Between the machine and a television: the encoder that puts its picture
  // on the aerial and the set's receiver, or nothing before a monitor.
  #signalPath = []

  static runs(computer, display) {
    const displays = RUNNING[computer]?.displays ?? []

    return displays.includes(display)
  }

  // The pieces come by their kind, as monitor, television, recorder or
  // joystick, each named as its model is; a computer with no aerial output of its own stands
  // before a television with its modulator, and one with a power supply of its
  // own stands with it whatever else is chosen. The signal, where given, stops
  // the machine's firmware being fetched for a desk no longer wanted.
  async load({ computer, language, pieces }, { anisotropy, studio, signal }) {
    const { monitor, television } = pieces,
      both = monitor != null && television != null,
      displayKind = monitor == null ? "television" : "monitor",
      display = pieces[displayKind],
      runs = Desk.runs(computer, display),
      named = display == null ? "no display" : `the ${display}`

    if (both) {
      throw new Error("A desk stands before one display, a monitor or a television")
    }

    if (!runs) {
      throw new Error(`The desk does not run the ${computer} with ${named}`)
    }

    // The computer's keys go down as the machine holds them, so the models
    // wait on the machine, and a machine that never starts loads none.
    const running = RUNNING[computer],
      { heardBefore = running.displays } = running,
      heard = heardBefore.includes(display),
      machine = await running.machine.create(signal, { anisotropy, computer, language }),
      { modulator, alongside = [] } = COMPUTERS.find(each => each.name == computer),
      fed = television == null || modulator == null ? {} : { modulator },
      supplies = Object.fromEntries(alongside.map(each => [PIECES[each].kind, each])),
      standing = { ...pieces, ...fed, ...supplies },
      kinds = Object.keys(standing),
      loadingPieces = Object.values(standing).map(name =>
        Model.load(name, { anisotropy, language })
      ),
      loadingDisc =
        running.disc == null ? null : this.#loadDisc(running.disc, { anisotropy, language }),
      loading = [
        Model.load(computer, { anisotropy, keys: machine.keys, language }),
        Promise.all(loadingPieces),
        loadingDisc
      ],
      [model, models, disc] = await Promise.all(loading),
      byKind = {}

    for (const [index, kind] of kinds.entries()) {
      byKind[kind] = models[index]
    }

    const shown = this.#signalled(machine, running.aerial, displayKind, anisotropy),
      screen = byKind[displayKind].showPicture(shown)

    arrange(model, byKind)
    this.#computer = model
    this.machine = machine
    this.settings = { ...screen.settings, ...model.keyboard }
    this.displayKind = displayKind
    this.#name = computer
    this.#pieces = models
    this.#wireLamps(model)
    this.scene.add(model, ...models)

    if (disc) {
      this.#layDisc(model, disc)
    }

    this.#layGlass()
    studio.light(this.scene)
    this.#rig.use({
      computer: model,
      display: byKind[displayKind],
      pieces: models,
      power: this.#powerOf(model, byKind.supply)
    })
    this.#amplifier = heard ? new Amplifier(machine) : null
  }

  // Whether the machine is heard at this desk at all.
  get sounds() {
    return this.#amplifier != null
  }

  // Whether what the machine sounds is heard.
  get heard() {
    return this.#amplifier?.on ?? false
  }

  set heard(heard) {
    this.#amplifier.on = heard
  }

  get view() {
    return this.#rig.view
  }

  turnFrom(element, moved) {
    this.#rig.turnFrom(element, moved)
  }

  look(view) {
    this.#rig.look(view)
  }

  // The part the pointer is over, at a place given across and up the frame
  // from -1 to 1, and the view it leads to.
  pick(pointer) {
    return this.#rig.pick(pointer)
  }

  // The views the computer has parts for.
  get viewNames() {
    return this.#rig.viewNames
  }

  // The machine's own power, and the lamp that shows it where it has one.
  switchOn() {
    this.machine.switchOn()

    if (this.#powerLens) {
      this.#powerLens.emissiveIntensity = LAMP_GLOW
    }
  }

  switchOff() {
    this.machine.switchOff()

    if (this.#powerLens) {
      this.#powerLens.emissiveIntensity = 0
    }
  }

  // The machine runs whatever it is owed before its picture is drawn.
  advance(now) {
    const machine = this.machine

    machine.advance(now)
    this.#amplifier?.advance()
    this.#rig.advance(now)
    this.disc?.advance(now)

    if (this.#driveLens) {
      const inUse = machine.driveInUse()

      this.#driveLens.emissiveIntensity = inUse ? LAMP_GLOW : 0
    }

    return true
  }

  // The desk in the frame the page gives it, seen from wherever the camera
  // stands.
  views(frameOf) {
    const name = this.#name,
      frame = frameOf(name),
      aspect = frame.width / frame.height,
      reshaped = aspect != this.#aspect

    if (reshaped) {
      this.#aspect = aspect
      this.#rig.fit(aspect)
    }

    const pose = this.#rig.pose()

    return [{ name, pose, frame, scene: this.scene, clipped: false }]
  }

  dispose() {
    this.#amplifier?.close()
    this.#rig.dispose()
    this.machine.dispose()
    this.#computer.dispose()
    this.disc?.dispose()
    this.#glass.dispose()

    for (const piece of this.#pieces) {
      piece.dispose()
    }

    for (const stage of this.#signalPath) {
      stage.dispose()
    }
  }

  // A monitor is shown the machine's own picture; a television what its
  // receiver makes of the aerial it is given.
  #signalled(machine, Aerial, displayKind, anisotropy) {
    const monitored = displayKind == "monitor"

    if (monitored) {
      return machine.picture
    }

    const aerial = new Aerial(machine.picture),
      received = new Receiver(aerial, { anisotropy })

    this.#signalPath = [aerial, received]

    return received
  }

  // The lamps the computer has: a CPC's power and drive lamps, a +2's power
  // lamp, and none on a 48K. A CPC's two are cut from one material in the
  // model, so the drive's takes a copy of its own before either is lit.
  #wireLamps(model) {
    const power = model.getObjectByName("power-lamp"),
      drive = model.getObjectByName("drive-lamp")

    if (power) {
      power.material.emissive.copy(power.material.color)
      power.material.emissiveIntensity = LAMP_GLOW
      this.#powerLens = power.material
    }

    if (drive) {
      const lens = drive.material.clone()

      drive.material = lens
      lens.emissive.copy(lens.color)
      lens.emissiveIntensity = 0
      this.#driveLens = lens
    }
  }

  // What the reader presses to switch the machine off and on. A Spectrum has
  // no switch: a 48K, "to turn it on you just connect it to the power supply"
  // [A], ZX Spectrum Introduction, ch. 1: https://worldofspectrum.org/ZXSpectrumIntroduction/chapter_one.html,
  // and a +2 at its supply's socket, when "The ON indicator lamp … should
  // illuminate" [A], its user manual, ch. 2: https://archive.org/download/sinclair-zx-spectrum-plus-2-manual/Sinclair-ZX-Spectrum-Plus-2-Manual.pdf.
  // So its supply is pressed, for the plug it pulls. A CPC's POWER switch is
  // not wired, and the badge its power lamp shows through, and the lamp, are
  // pressed instead: a liberty and not the machine. The badge lies in the rear
  // strip's top; only that face is framed, and the lamp stands inside its
  // footprint.
  #powerOf(model, supply) {
    if (supply) {
      const face = boundsOf(supply)

      return { parts: [supply], face }
    }

    const badge = model.getObjectByName("badge"),
      lamp = model.getObjectByName("power-lamp"),
      face = boundsOf(badge)

    face.min.y = face.max.y

    return { parts: [badge, lamp], face }
  }

  // A disc's label is written in a hand whose font comes with it.
  async #loadDisc(name, { anisotropy, language }) {
    const loading = [Model.load(name, { anisotropy, language }), loadHandwriting()],
      [disc] = await Promise.all(loading)

    return disc
  }

  #layDisc(model, disc) {
    const slot = model.getObjectByName("drive-slot"),
      slotMiddle = new Vector3(),
      discBounds = boundsOf(disc),
      cabinet = new Box3()

    slot.getWorldPosition(slotMiddle)

    for (const name of CABINET_PARTS) {
      const part = model.getObjectByName(name),
        reach = boundsOf(part)

      cabinet.union(reach)
    }

    const rear = cabinet.max.z + GAP

    disc.position.set(slotMiddle.x, 0, rear - discBounds.min.z)
    this.disc = new Disc(disc, slotMiddle)
    this.scene.add(disc)
  }

  // The glass lies under the whole of what stands on the desk.
  #layGlass() {
    const whole = new Box3()

    for (const standing of [this.#computer, ...this.#pieces]) {
      const reach = boundsOf(standing)

      whole.union(reach)
    }

    const glass = new GlassTop(whole)

    glass.presence = 1
    this.#glass = glass
    this.scene.add(glass)
  }
}
