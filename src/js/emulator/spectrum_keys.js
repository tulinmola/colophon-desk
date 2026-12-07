// Where a browser's physical keys sit on the Spectrum's matrix, by position
// rather than by letter. Eight half-rows of five, numbered by the address line
// that selects each, as spectrum.h numbers them; positions from "Sinclair ZX
// Specifications" (Martin Korth), https://www.problemkaputt.de/zxdocs.htm,
// Spectrum Keyboard Assignment — the same table the emulator's own legends
// come from.
//
// The table is the player's, in its src/js/emulator/spectrum_keys.js, and is
// kept as the player keeps it.
//
// The arrows and delete are CAPS SHIFT and a digit, which is what their
// legends say on the case, so those keys close two switches.
//
// Caps Lock is absent, and Tab is left to the page for moving between
// elements.

const keyAt = (halfRow, bit) => halfRow * 8 + bit

const CAPS_SHIFT = keyAt(0, 0),
  SYMBOL_SHIFT = keyAt(7, 1)

const KEY_MATRIX = {
  ShiftLeft: [CAPS_SHIFT],
  ShiftRight: [CAPS_SHIFT],
  KeyZ: [keyAt(0, 1)],
  KeyX: [keyAt(0, 2)],
  KeyC: [keyAt(0, 3)],
  KeyV: [keyAt(0, 4)],

  KeyA: [keyAt(1, 0)],
  KeyS: [keyAt(1, 1)],
  KeyD: [keyAt(1, 2)],
  KeyF: [keyAt(1, 3)],
  KeyG: [keyAt(1, 4)],

  KeyQ: [keyAt(2, 0)],
  KeyW: [keyAt(2, 1)],
  KeyE: [keyAt(2, 2)],
  KeyR: [keyAt(2, 3)],
  KeyT: [keyAt(2, 4)],

  Digit1: [keyAt(3, 0)],
  Digit2: [keyAt(3, 1)],
  Digit3: [keyAt(3, 2)],
  Digit4: [keyAt(3, 3)],
  Digit5: [keyAt(3, 4)],

  Digit0: [keyAt(4, 0)],
  Digit9: [keyAt(4, 1)],
  Digit8: [keyAt(4, 2)],
  Digit7: [keyAt(4, 3)],
  Digit6: [keyAt(4, 4)],

  KeyP: [keyAt(5, 0)],
  KeyO: [keyAt(5, 1)],
  KeyI: [keyAt(5, 2)],
  KeyU: [keyAt(5, 3)],
  KeyY: [keyAt(5, 4)],

  Enter: [keyAt(6, 0)],
  KeyL: [keyAt(6, 1)],
  KeyK: [keyAt(6, 2)],
  KeyJ: [keyAt(6, 3)],
  KeyH: [keyAt(6, 4)],

  Space: [keyAt(7, 0)],
  ControlLeft: [SYMBOL_SHIFT],
  ControlRight: [SYMBOL_SHIFT],
  KeyM: [keyAt(7, 2)],
  KeyN: [keyAt(7, 3)],
  KeyB: [keyAt(7, 4)],

  Backspace: [CAPS_SHIFT, keyAt(4, 0)],
  ArrowLeft: [CAPS_SHIFT, keyAt(3, 4)],
  ArrowDown: [CAPS_SHIFT, keyAt(4, 4)],
  ArrowUp: [CAPS_SHIFT, keyAt(4, 3)],
  ArrowRight: [CAPS_SHIFT, keyAt(4, 2)]
}

// The +2's own keys for what a 48K reaches by a shift and another key, each
// closing both places at once, as one key [A], ZX Spectrum 128 service manual
// §5.4: https://archive.org/download/zx-spectrum-128-service-manual/EN%20-%20ZX%20Spectrum%20128%20Service%20Manual.pdf,
// laid on the browser's keys of the same names.
const PLUS2_KEY_MATRIX = {
  ...KEY_MATRIX,
  Backspace: [{ key: keyAt(4, 0), shift: CAPS_SHIFT }],
  ArrowLeft: [{ key: keyAt(3, 4), shift: CAPS_SHIFT }],
  ArrowDown: [{ key: keyAt(4, 4), shift: CAPS_SHIFT }],
  ArrowUp: [{ key: keyAt(4, 3), shift: CAPS_SHIFT }],
  ArrowRight: [{ key: keyAt(4, 2), shift: CAPS_SHIFT }],
  Semicolon: [{ key: keyAt(5, 1), shift: SYMBOL_SHIFT }],
  Quote: [{ key: keyAt(5, 0), shift: SYMBOL_SHIFT }],
  Comma: [{ key: keyAt(7, 3), shift: SYMBOL_SHIFT }],
  Period: [{ key: keyAt(7, 2), shift: SYMBOL_SHIFT }]
}

// Where a reader finds the keys whose place on their own keyboard does not
// say: the Spectrum's key, and theirs.
const KEY_GUIDE = {
  keys: [
    ["CAPS SHIFT", "Shift"],
    ["SYMBOL SHIFT", "Control"],
    ["DELETE", "Backspace"],
    ["The cursor keys", "The arrows"],
    ["BREAK", "Shift and Space"]
  ],
  shifts: { ShiftLeft: "CAPS SHIFT", ControlLeft: "SYMBOL SHIFT" }
}

// Where a finger finds the 48K's keys on a phone held upright, by the names
// above: all forty, in their own four rows of ten. The pads are keys a game
// commonly reads, the arrows being printed over 5 to 8; the word is typed key
// by key where a keyword comes next. Extended mode "occurs after both shift
// keys are pressed together" [A], ZX Spectrum BASIC Programming, chapter 1:
// https://worldofspectrum.org/ZXBasicManual/zxmanchap1.html, so the two shifts
// tapped one after the other go up together, as Spectacol lets them go [C]:
// https://github.com/bog-dan-ro/spectacol/blob/6e3d7dfec6/src/qml/OnScreen48Keyboard.qml
const TAPPING = {
  shiftsTogether: true,
  panels: [
    {
      name: "keys",
      blocks: [
        [
          [
            "Digit1",
            "Digit2",
            "Digit3",
            "Digit4",
            "Digit5",
            "Digit6",
            "Digit7",
            "Digit8",
            "Digit9",
            "Digit0"
          ],
          ["KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI", "KeyO", "KeyP"],
          ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Enter"],
          [
            "ShiftLeft",
            "KeyZ",
            "KeyX",
            "KeyC",
            "KeyV",
            "KeyB",
            "KeyN",
            "KeyM",
            "ControlLeft",
            "Space"
          ]
        ]
      ]
    }
  ],
  pads: [
    {
      name: "O P Q A and SPACE",
      up: "KeyQ",
      down: "KeyA",
      left: "KeyO",
      right: "KeyP",
      fire: ["Space"]
    },
    {
      name: "5 6 7 8 and 0",
      up: "Digit7",
      down: "Digit6",
      left: "Digit5",
      right: "Digit8",
      fire: ["Digit0"]
    }
  ],
  places: {},
  words: {
    languages: ["en"],
    typed: [
      {
        word: 'LOAD ""',
        cursor: "K",
        keys: ["KeyJ", ["ControlLeft", "KeyP"], ["ControlLeft", "KeyP"]]
      }
    ]
  },
  named: {
    ShiftLeft: "CAPS SHIFT",
    ControlLeft: "SYMBOL SHIFT",
    Enter: "ENTER",
    Space: "BREAK SPACE"
  }
}

// The +2's own keys a browser has no name for, by the places they close, as
// its other added keys above [A].
const PLUS2_OWN_KEYS = {
  Edit: [{ key: keyAt(3, 0), shift: CAPS_SHIFT }],
  CapsLock: [{ key: keyAt(3, 1), shift: CAPS_SHIFT }],
  TrueVideo: [{ key: keyAt(3, 2), shift: CAPS_SHIFT }],
  InvVideo: [{ key: keyAt(3, 3), shift: CAPS_SHIFT }],
  Graph: [{ key: keyAt(4, 1), shift: CAPS_SHIFT }],
  ExtendMode: [{ key: SYMBOL_SHIFT, shift: CAPS_SHIFT }],
  Break: [{ key: keyAt(7, 0), shift: CAPS_SHIFT }]
}

// The +2's forty, and its own keys beside them. Its manual says games use its
// JOYSTICK 1 socket, wired "to work exactly like the Interface Two", chapter
// 10, page 197: https://archive.org/details/sinclair-zx-spectrum-plus-2-manual,
// whose joystick 1 is 6 to 0, in turn left, right, down, up and fire:
// https://spectrumcomputing.co.uk/pub/sinclair/hardware-info/z/ZXInterface2_Manual.html
const PLUS2_TAPPING = {
  shiftsTogether: true,
  panels: [
    {
      name: "keys",
      label: "Q W E",
      blocks: [
        [
          ...TAPPING.panels[0].blocks[0].slice(0, 3),
          [
            ["ShiftLeft", 1.5],
            "KeyZ",
            "KeyX",
            "KeyC",
            "KeyV",
            "KeyB",
            "KeyN",
            "KeyM",
            ["ControlLeft", 1.5]
          ],
          [["own", 2], "Comma", ["Space", 4], "Period", ["Backspace", 2]]
        ]
      ]
    },
    {
      name: "own",
      label: "EDIT\n← →",
      blocks: [
        [
          [
            ["TrueVideo", 2],
            ["InvVideo", 2],
            ["Edit", 2],
            ["CapsLock", 2],
            ["Graph", 2]
          ],
          [
            ["ExtendMode", 2],
            ["Break", 2],
            ["Semicolon", 2],
            ["Quote", 2],
            ["Backspace", 2]
          ],
          [
            ["ArrowLeft", 2.5],
            ["ArrowDown", 2.5],
            ["ArrowUp", 2.5],
            ["ArrowRight", 2.5]
          ],
          [
            ["ShiftLeft", 2.5],
            ["ControlLeft", 2.5],
            ["Comma", 2.5],
            ["Period", 2.5]
          ],
          [
            ["keys", 2],
            ["Space", 6],
            ["Enter", 2]
          ]
        ]
      ]
    }
  ],
  pads: [
    {
      name: "6 7 8 9 and 0, as JOYSTICK 1",
      up: "Digit9",
      down: "Digit8",
      left: "Digit6",
      right: "Digit7",
      fire: ["Digit0"]
    },
    TAPPING.pads[0]
  ],
  words: { languages: [], typed: [] },
  places: PLUS2_OWN_KEYS,
  named: {
    ...TAPPING.named,
    Backspace: "DELETE",
    Semicolon: ";",
    Quote: '"',
    Comma: ",",
    Period: ".",
    ArrowLeft: "Cursor left",
    ArrowDown: "Cursor down",
    ArrowUp: "Cursor up",
    ArrowRight: "Cursor right",
    Edit: "EDIT",
    CapsLock: "CAPS LOCK",
    TrueVideo: "TRUE VIDEO",
    InvVideo: "INV VIDEO",
    Graph: "GRAPH",
    ExtendMode: "EXTEND MODE",
    Break: "BREAK"
  }
}

export { CAPS_SHIFT, KEY_GUIDE, KEY_MATRIX, PLUS2_KEY_MATRIX, PLUS2_TAPPING, SYMBOL_SHIFT, TAPPING }
