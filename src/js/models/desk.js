import { Box3, Scene, Vector3 } from "three/webgpu"
import { Cpc, Spectrum } from "../emulator"
import { Amplifier } from "../sound"
import COMPUTERS from "../computers"
import CameraRig from "./camera_rig"
import Cassette from "./cassette"
import Datacorder from "./datacorder"
import Disc from "./disc"
import GlassTop from "./glass_top"
import Knob from "../knob"
import Lm1889 from "./lm1889"
import Model from "./model"
import Modulator from "./modulator"
import PIECES from "../pieces"
import Receiver from "./receiver"
import Recorder from "./recorder"
import ScreenLight from "./screen_light"
import Tea2000 from "./tea2000"
import { arrange } from "./arrangement"
import boundsOf from "./bounds_of"
import { loadHandwriting } from "./handwriting"

// One chosen gap of 30 mm stands between the computer's cabinet and the rear of the disc and of the cassette lying before it: an arrangement choice, not a measurement; the display stands behind as every desk is arranged.
const GAP = 0.03

// The parts of a drive built into the computer, which lead the eye to it; a
// drive standing on its own leads it from all of itself.
const BUILT_IN_DRIVE_PARTS = ["drive", "drive-lamp", "drive-plate", "eject-button"]

// What a reader kept waiting is told is still coming: of the machine, only its
// firmware is fetched, and of a disc or a cassette, the hand its label is
// written in as well as its model.
const FIRMWARE = "the firmware",
  HANDWRITING = "the handwriting"

// No source here gives the colour of a lamp alight, and the lenses were sampled with the computer standing off, so a lamp glowing in its lens's own hue, and how brightly, are both guesses.
const LAMP_GLOW = 1

// No gloss was ever measured on these machines' plastic. Photographed, it shows a screen as a broad soft sheen head-on, on a 6128 before a GT65 [E]: https://commons.wikimedia.org/wiki/File:Schneider_CPC6128_with_green_monitor_GT65,_Wikipedia_logo.jpg, and nearly as a mirror at a grazing angle, on a CTM640's side [E]: https://commons.wikimedia.org/wiki/File:Amstrad_CPC_464_et_moniteur_couleur_CTM_640_(26527817432).jpg, a satin moulding; how rough it is drawn was chosen by eye, and is a guess.
const PLASTIC_ROUGHNESS = 0.49

// The plastics the desk stands, as matte as the builder leaves them, opaque
// and unprinted: the cases, the keycaps, the leads and the counter's wheels.
function plasticsOf(scene) {
  const plastics = new Set()

  scene.traverse(function (part) {
    const { material } = part,
      surface = part.isMesh && material.isMeshStandardMaterial,
      matte = surface && material.roughness == 1,
      plain = matte && !material.transparent && material.map == null

    if (plain) {
      plastics.add(material)
    }
  })

  return plastics
}

// A knob over how rough the plastics given are drawn, turned to the figure
// given.
function roughnessOf(plastics, figure) {
  const knob = new Knob(figure, function (value) {
    for (const plastic of plastics) {
      plastic.roughness = value
    }
  })

  knob.value = figure

  return knob
}

// A lamp's lens glows in its own hue, as brightly as given.
function lit(lens, glow) {
  lens.emissive.copy(lens.color)
  lens.emissiveIntensity = glow

  return lens
}

// The keys a machine holds down, once it stands. One that never stands is
// told of by the load that started it, so its keys fail unreported.
function keysOf(starting) {
  const holding = starting.then(machine => machine.keys)

  holding.catch(() => null)

  return holding
}

// The hand a disc's label and a cassette's are written in, counted once
// however many of them stand.
function handwritingFor(tally) {
  const writing = loadHandwriting()

  return tally.expect(writing, HANDWRITING)
}

// How far forward the computer's case reaches, by the parts it is made of.
function frontOf(model, caseParts) {
  const cabinet = new Box3()

  for (const name of caseParts) {
    const part = model.getObjectByName(name),
      reach = boundsOf(part)

    cabinet.union(reach)
  }

  return cabinet.max.z
}

const CPC_CASE = ["cabinet-top", "cabinet-bottom"]

// The computers the desk runs, each by the machine that runs it, the parts its
// case is made of, what puts its picture on a television's aerial, the disc
// that lies before its drive where it reads discs, and the cassette before its
// datacorder where it has one, or before the recorder standing beside it where
// one does. Amsoft's CT-15 is Amstrad's own blank, tools/models/ct15.js, and
// lies before every Amstrad computer's deck, the +2's among them, a choice;
// tools/models/sound_on_sound_c15.js says why the Sound-on-Sound lies before
// the 48K's Computone.
const RUNNING = {
  cpc464: { machine: Cpc, caseParts: CPC_CASE, aerial: Modulator, disc: "cf2", cassette: "ct15" },
  cpc664: { machine: Cpc, caseParts: CPC_CASE, aerial: Modulator, disc: "cf2", cassette: "ct15" },
  cpc6128: { machine: Cpc, caseParts: CPC_CASE, aerial: Modulator, disc: "cf2", cassette: "ct15" },
  spectrum48: {
    machine: Spectrum,
    caseParts: ["upper-case", "lower-case"],
    aerial: Lm1889,
    cassette: "sound_on_sound_c15"
  },
  spectrumplus2: {
    machine: Spectrum,
    caseParts: ["top-case", "base"],
    aerial: Tea2000,
    cassette: "ct15"
  }
}

// The desk switched on: the computer running, its picture on the glass, its
// sound heard, and a disc lying before its drive and a cassette before its
// deck where it has them, all seen by a camera the reader turns.
export default class Desk {
  scene = new Scene()

  // The cassette deck: the datacorder built into the computer, or the
  // recorder standing beside it.
  deck = null
  disc = null
  machine = null
  settings

  // The computer's name as the reader knows it.
  title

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
  #screenLight

  // Between the machine and a television: the encoder that puts its picture
  // on the aerial and the set's receiver, or nothing before a monitor.
  #signalPath = []

  // The firmware a desk asked for would start with, fetched ahead of its
  // loading. One that cannot be had yet is fetched again as the desk loads,
  // which says so.
  static fetchFirmware({ computer, language, pieces }) {
    const Machine = RUNNING[computer].machine,
      { drive } = pieces,
      fetching = Machine.fetchFirmware({ computer, language, drive })

    fetching.catch(() => null)
  }

  // The pieces come by their kind, as monitor, television, drive, recorder or
  // joystick, each named as its model is; a computer with no aerial output of its own stands
  // before a television with its modulator, and one with a power supply of its
  // own stands with it whatever else is chosen. The machine, every model and
  // the hand its media are labelled in are the things the tally given counts,
  // and the light its display throws. It runs a computer before a display it
  // is offered with, at night.
  async load({ computer, language, pieces }, { anisotropy, studio, tally }) {
    const { monitor, television, drive, recorder } = pieces,
      both = monitor != null && television != null,
      displayKind = monitor == null ? "television" : "monitor",
      display = pieces[displayKind],
      known = COMPUTERS.find(each => each.name == computer),
      runs = Object.hasOwn(RUNNING, computer) && known.displays.includes(display),
      named = display == null ? "no display" : `the ${display}`

    if (both) {
      throw new Error("A desk stands before one display, a monitor or a television")
    }

    if (!runs) {
      throw new Error(`The desk does not run the ${computer} with ${named}`)
    }

    // The computer's keys go down as the machine holds them, so its caps are
    // lettered once the machine stands; everything else comes while it starts.
    const running = RUNNING[computer],
      Machine = running.machine,
      creating = Machine.create({ anisotropy, computer, language, displayKind, drive }),
      starting = tally.expect(creating, FIRMWARE),
      holding = keysOf(starting),
      { modulator, alongside = [] } = known,
      fed = television == null || modulator == null ? {} : { modulator },
      supplies = Object.fromEntries(alongside.map(each => [PIECES[each].kind, each])),
      standing = { ...pieces, ...fed, ...supplies },
      kinds = Object.keys(standing),
      loadingPieces = Object.values(standing).map(name =>
        Model.load(name, { anisotropy, language, tally })
      ),
      readsDiscs = running.disc != null && Machine.readsDiscs({ computer, drive }),
      builtIn = Datacorder.builtInto(computer),
      decked = builtIn || recorder != null,
      media = [readsDiscs ? running.disc : null, decked ? running.cassette : null],
      written = { anisotropy, language, tally },
      [loadingDisc, loadingCassette] = this.#loadMedia(media, written),
      loading = [
        starting,
        Model.load(computer, { anisotropy, keys: holding, language, tally }),
        Promise.all(loadingPieces),
        loadingDisc,
        loadingCassette,
        ScreenLight.load(display, { tally })
      ],
      [machine, model, models, disc, cassette, carried] = await Promise.all(loading),
      byKind = {}

    for (const [index, kind] of kinds.entries()) {
      byKind[kind] = models[index]
    }

    const shown = this.#signalled(machine, {
        computer,
        Aerial: running.aerial,
        displayKind,
        anisotropy
      }),
      displayed = byKind[displayKind],
      screen = displayed.showPicture(shown),
      holder = byKind.drive ?? model

    arrange(model, byKind)
    this.#computer = model
    this.machine = machine
    this.title = known.title
    this.displayKind = displayKind
    this.#name = computer
    this.#pieces = models
    this.#wireLamps(model, byKind.drive)
    this.scene.add(model, ...models)

    const front = frontOf(model, running.caseParts)

    if (disc) {
      this.#layDisc(front, holder, disc)
    }

    if (cassette) {
      this.deck = this.#standDeck({ model, front, computer, builtIn }, byKind.recorder, cassette)
    }

    this.#layGlass()
    displayed.updateMatrixWorld(true)
    this.#screenLight = new ScreenLight(carried, displayed, shown, screen)
    studio.lightAtNight(this.scene, this.#screenLight)

    const plastics = plasticsOf(this.scene),
      plasticRoughness = roughnessOf(plastics, PLASTIC_ROUGHNESS)

    this.settings = { ...screen.settings, ...model.keyboard, plasticRoughness }

    const worked = {
      power: this.#powerOf(model, byKind.supply),
      drive: disc ? this.#driveOf(model, byKind.drive) : null,
      keys: this.#keyboardOf(model)
    }

    if (this.deck) {
      worked[this.deck.view] = this.#deckOf(this.deck)
    }

    this.#rig.use({ computer: model, display: byKind[displayKind], pieces: models, ...worked })
    this.#amplifier = new Amplifier(machine)
  }

  get keyPrints() {
    return this.#computer.keyPrints()
  }

  // Whether what the machine sounds is heard.
  get heard() {
    return this.#amplifier.on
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
    this.#amplifier.advance()
    this.#rig.advance(now)
    this.disc?.advance(now)
    this.deck?.advance(now)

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
    this.#amplifier.close()
    this.#rig.dispose()
    this.machine.dispose()
    this.#computer.dispose()
    this.disc?.dispose()
    this.deck?.dispose()
    this.#glass.dispose()
    this.#screenLight.dispose()

    for (const piece of this.#pieces) {
      piece.dispose()
    }

    for (const stage of this.#signalPath) {
      stage.dispose()
    }
  }

  // A monitor is shown the machine's own picture; a television what its
  // receiver makes of the aerial it is given, of the computer named.
  #signalled(machine, { computer, Aerial, displayKind, anisotropy }) {
    const monitored = displayKind == "monitor"

    if (monitored) {
      return machine.picture
    }

    const aerial = new Aerial(machine.picture, computer),
      received = new Receiver(aerial, { anisotropy })

    this.#signalPath = [aerial, received]

    return received
  }

  // The lamps the computer has: a CPC's power and drive lamps, a +2's power
  // lamp, and none on a 48K; and a DDI-1's two, where one stands beside it. A
  // CPC's two are cut from one material in the model, so the drive's takes a
  // copy of its own before either is lit.
  #wireLamps(model, drive) {
    const power = model.getObjectByName("power-lamp"),
      inUse = model.getObjectByName("drive-lamp")

    if (power) {
      this.#powerLens = lit(power.material, LAMP_GLOW)
    }

    if (inUse) {
      const lens = inUse.material.clone()

      inUse.material = lens
      this.#driveLens = lit(lens, 0)
    }

    // The drive is switched on before the computer, as its manual asks, so its
    // power lamp is alight from the start: tools/models/ddi1.js says so.
    if (drive) {
      const working = drive.getObjectByName("drive-lamp"),
        powered = drive.getObjectByName("power-lamp")

      this.#driveLens = lit(working.material, 0)
      lit(powered.material, LAMP_GLOW)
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

  // A disc's label and a cassette's are written in one hand, whose font comes
  // with them; a medium not standing is named by null.
  #loadMedia(names, options) {
    const labelled = names.some(name => name != null),
      writing = labelled ? handwritingFor(options.tally) : null

    return names.map(name => (name == null ? null : this.#loadWritten(name, writing, options)))
  }

  async #loadWritten(name, writing, options) {
    const loading = [Model.load(name, options), writing],
      [written] = await Promise.all(loading)

    return written
  }

  // Before the drive's slot, which a DDI-1 stands level with the computer.
  #layDisc(front, holder, disc) {
    const slot = holder.getObjectByName("drive-slot"),
      slotMiddle = new Vector3(),
      discBounds = boundsOf(disc),
      rear = front + GAP

    slot.getWorldPosition(slotMiddle)
    disc.position.set(slotMiddle.x, 0, rear - discBounds.min.z)
    this.disc = new Disc(disc, slotMiddle, this.machine)
    this.scene.add(disc)
  }

  // The datacorder built into the computer, or else the recorder standing
  // beside it, with its cassette lying before it.
  #standDeck({ model, front, computer, builtIn }, recorder, cassetteModel) {
    const holder = builtIn ? model : recorder,
      cassette = this.#layCassette(front, holder, cassetteModel),
      machine = this.machine

    if (builtIn) {
      return new Datacorder(model, cassette, machine, computer)
    }

    return new Recorder(recorder, cassette, machine)
  }

  // Before the computer, flat on the desk, in line with the seat it goes into
  // in the deck that holds it.
  #layCassette(front, holder, cassetteModel) {
    const seat = holder.getObjectByName("cassette-seat"),
      seatMiddle = new Vector3(),
      cassetteBounds = boundsOf(cassetteModel),
      rear = front + GAP

    seat.getWorldPosition(seatMiddle)
    cassetteModel.position.set(seatMiddle.x, -cassetteBounds.min.y, rear - cassetteBounds.min.z)
    this.scene.add(cassetteModel)

    return new Cassette(cassetteModel)
  }

  // A drive runs deep into whatever holds it; only its face, at the front, is
  // framed. One built into the computer leads the eye from its own parts, and
  // a drive standing beside it from all of itself.
  #driveOf(model, beside) {
    const holder = beside ?? model,
      drive = holder.getObjectByName("drive"),
      face = boundsOf(drive),
      parts = beside
        ? [beside.getObjectByName("disc-drive")]
        : BUILT_IN_DRIVE_PARTS.map(name => model.getObjectByName(name))

    face.min.z = face.max.z

    return { face, parts }
  }

  // A deck frames the parts a reader works and whatever else it names to be
  // watched.
  #deckOf({ worked, framed }) {
    const face = new Box3()

    for (const part of framed) {
      const reach = boundsOf(part)

      face.union(reach)
    }

    return { face, parts: worked }
  }

  #keyboardOf({ keycaps }) {
    const face = new Box3()

    for (const keycap of keycaps) {
      const reach = boundsOf(keycap)

      face.union(reach)
    }

    return { face, parts: keycaps }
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
