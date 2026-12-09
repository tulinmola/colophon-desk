import { MathUtils, Vector3 } from "three/webgpu"
import CassetteDeck from "./cassette_deck"

// The six keys, named as their own legends name them, RECORD, PLAY, REWIND, ADVANCE, STOP/EJ. and PAUSE, and the counter's reset button: tools/models/crc1001.js.
const KEYS = {
  record: "record-key",
  play: "play-key",
  rewind: "rewind-key",
  fastForward: "advance-key",
  stop: "stop-eject-key",
  pause: "pause-key"
}

// A key turns nose down on a pivot no photograph shows, and the pivot drawn is a guess, tools/models/crc1001.js; 6° is where a key's nose meets the ledge below it there. It is taken to latch at 4.5°, three quarters of that, as the 464's PLAY latches at about three quarters of its travel: a guess.
const PRESSED = MathUtils.degToRad(6),
  LATCHED = MathUtils.degToRad(4.5)

// The lid stands open at 46° ±3 on the YOKO seen from its side, where it foreshortens to 0.70 of its length shut [E]: https://antique-autoradio-madness.org/Mini-k7/mini-k7-portables/(P)Yoko-CRC-1001/K7-(P)Yoko-CRC-1001_11aam.jpg. Whether that is as far as it opens is not shown.
const OPEN_LID = MathUtils.degToRad(46)

// A cassette is let down into the well from 0.01 above its seat and 0.003 toward the keys, in metres, which clears the open lid and the well's front wall on the way down in the model's figures. A hand tilts a cassette in back edge first; the page lets it down level, a presentation choice.
const APPROACH = new Vector3(0, 0.01, 0.003)

// What the counter counts for each turn of the left spindle, and how fast it winds, are measured on no CRC-1001: the 464's 0.8 and its guess of 8 turns a second, src/js/models/datacorder.js, are taken, guesses both.
const FIGURES = {
  keys: KEYS,
  lid: "cassette-lid",
  counter: {
    wheels: ["counter-units", "counter-tens", "counter-hundreds"],
    reset: "reset-button",
    countsPerTurn: 0.8
  },
  framed: [],
  pressed: PRESSED,
  latched: LATCHED,
  openLid: OPEN_LID,
  approach: APPROACH,
  windingTurnsPerMillisecond: 0.008
}

// The Computone CRC-1001, standing on the desk beside a computer with no deck of its own.
// How its keys behave is documented nowhere: that they latch, release and open the lid as the 464's do is a guess. At the tape's end it lets PLAY up, as AUTO STOP on its lid says [A], tools/models/crc1001.js.
// It runs on mains of its own, at its AC IN [A], the unit's own legend, tools/models/crc1001.js. Its REM socket's contact stands in its motor's circuit with the deck's own switch, "REM. JACK" and "DECK SW." [A], the Elta CRC 1001's schematic, the same chassis's: https://www.radiomuseum.org/images/schematic-medium/elta_gmbh_rodermark/crc_1001_1915037.png. So a computer whose lead reaches that socket starts and stops the motor whatever key is down, F.F. and REW as well as PLAY, as Amstrad warns of such a unit: "it will be necessary during these operations to either remove the REM (remote) plug from your cassette unit, or to type in |TAPE:CAT in order to activate the cassette motor" [A], CPC6128 User Instructions, ch. 4 p. 11: https://archive.org/details/amstrad-cpc-6128-user-manual
export default class Recorder extends CassetteDeck {
  view = "recorder"
  #machine

  constructor(model, cassette, machine) {
    super(model, cassette, machine, FIGURES)
    this.#machine = machine
  }

  motorRuns() {
    return this.#machine.motorAllowed()
  }
}
