import { MathUtils, Vector3 } from "three/webgpu"
import CassetteDeck from "./cassette_deck"

// The 464's six keys, named as its service manual names them [A], CPC464 Service Manual p. 2, Record, Play, Rewind, Fast Forward, Stop/Eject and Pause, 170015 to 170020: https://archive.org/details/Amstrad_CPC464_Service_Manual_1985_Amstrad_Consumer_Electronics; and the +2's, "Record Key 172008" to "Pause Key 172013" [A], its service manual p. 12: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Repair/Service%20Manual%20%2B2.pdf
const KEYS = {
  record: "record-key",
  play: "play-key",
  rewind: "rewind-key",
  fastForward: "fast-forward-key",
  stop: "stop-eject-key",
  pause: "pause-key"
}

// A 464's key turns nose down on its lever's rod: 19° held down and 15° latched, read on two photographs of PLAY, one held by a finger and one latched beside keys at rest [E]: https://i.ytimg.com/vi/aC0WpCXMPno/maxresdefault.jpg and https://i.ytimg.com/vi/Dv6iysaQK2I/maxresdefault.jpg. Only PLAY was read: REC, REW, F.F., STOP/EJECT and PAUSE are taken to travel as far.
const PRESSED = MathUtils.degToRad(19),
  LATCHED = MathUtils.degToRad(15)

// The 464's lid opens 28.5° to a stop, with or without a cassette in it, on the museum's photographs from one tripod, shut and open, through a camera calibrated on the prints [E]: https://commons.wikimedia.org/wiki/File:Collection_Charles_Cros._Micro-ordinateurs_(m%C3%A9dia_-_multim%C3%A9dias)._Micro-ordinateurs_Amstrad_-_CPC_464._Micro-ordinateur_Amstrad_CPC_464,_n%C2%B0_de_s%C3%A9rie_du_clavier_533-7834019_-_btv1b55013024n_(16).jpg
const OPEN_LID = MathUtils.degToRad(28.5)

// How far in front of the holder a cassette is brought before it slides in, in metres, is a presentation choice.
const MOUTH = new Vector3(0, 0, 0.075)

// How fast the 464's F.F. and REW wind is measured on no 464. A deck of the time winds a C60's side in about 90 seconds [A], "Approx. 90 sec. (with C-60)": https://www.manualslib.com/manual/3312455/Sony-Tc-U30.html?page=12, which turns the winding spindle about 8 times a second [E]; that speed is a guess here, held whatever the pack, so the tape runs faster as it piles up.
// A review of the +2 puts its minute to rewind a C15 "50% slower than the drive on the CPC 464" [B], CRASH 33: https://www.crashonline.org.uk/33/news.htm, which, as the +2's below is worked out, gives the 464 6.5 or 8.6 turns a second by how "slower" is read [E]; the guess stands between them.
const WINDING_TURNS_PER_MILLISECOND = 0.008

// The 464's counter counts 0.8 for each turn of the left spindle, the reel the tape plays off [E]: the counter numbers Loriciels' Pharaon gives for its own blocks, in its French and its Spanish release, fit the turns of that reel to within a count, and those of the other reel no closer than 8. The figure rests on the tape being a C60's usual 16 to 18 µm and on the standard's hub, 21.7 across, neither of which any source gives for those tapes: https://www.cpc-power.com/index.php?page=protection&lenom=COMPTEUR%20CASSETTE
const COUNTER = {
  wheels: ["counter-units", "counter-tens", "counter-hundreds"],
  reset: "reset-lever",
  countsPerTurn: 0.8
}

// The +2's deck is the 464's family, its heads the 464's by part number and its keys on a "Rod Cassette Key 172007" [A], the +2's service manual pp. 12 and 13: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Repair/Service%20Manual%20%2B2.pdf; and "Sadly, there's no tape counter", and "it takes about a minute to rewind a C15" [B], CRASH 33, above.
// So its keys are taken to turn and behave as the 464's, and its door, "Cassette Door with Inlay 172001" [A], the +2's service manual p. 12, to open as far, guesses both, as tools/models/spectrumplus2.js says of the door's hinge. A C15's side, 21.4 m of tape 18 µm thick wound on hubs 21.7 across, as the cassettes here are drawn and wound, turns the winding spindle about 259 times, so a minute is about 4.3 turns a second [E].
const DATACORDERS = {
  cpc464: {
    keys: KEYS,
    lid: "cassette-lid",
    counter: COUNTER,
    framed: ["counter"],
    pressed: PRESSED,
    latched: LATCHED,
    openLid: OPEN_LID,
    approach: MOUTH,
    windingTurnsPerMillisecond: WINDING_TURNS_PER_MILLISECOND
  },
  spectrumplus2: {
    keys: KEYS,
    lid: "cassette-door",
    counter: null,
    framed: [],
    pressed: PRESSED,
    latched: LATCHED,
    openLid: OPEN_LID,
    approach: MOUTH,
    windingTurnsPerMillisecond: 0.0043
  }
}

// The datacorder built into a 464 or a +2, beside its keyboard. Its motor runs off the computer's own supply, so nothing turns while it is switched off. A 464's F.F. and REW run whatever the firmware does, a leaf switch closing the motor's circuit around the relay in those two, "PLAY → OFF / FF REW → ON" [A], CPC464 Service Manual p. 8, the cassette deck's circuit diagram: https://archive.org/details/Amstrad_CPC464_Service_Manual_1985_Amstrad_Consumer_Electronics; and a +2 has no relay, its cabinet, mechanism and electrical lists naming none where the 464's amendment adds "Relay RY301" [E], read on the +2's service manual and the 464's, above.
export default class Datacorder extends CassetteDeck {
  view = "datacorder"
  #machine

  // Whether a computer has a datacorder built in.
  static builtInto(computer) {
    return Object.hasOwn(DATACORDERS, computer)
  }

  constructor(model, cassette, machine, computer) {
    const figures = DATACORDERS[computer]

    super(model, cassette, machine, figures)
    this.#machine = machine
  }

  motorRuns() {
    return this.#machine.running
  }
}
