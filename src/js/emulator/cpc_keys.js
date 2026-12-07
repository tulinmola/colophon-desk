// Where a browser's physical keys sit on the CPC's matrix, by position
// rather than by letter, so a machine reading line 6 bit 5 gets the key under
// the finger that would have pressed F. Positions from "Reading the keyboard
// and Joysticks" (Kevin Thacker's cpctech),
// https://cpctech.cpcwiki.de/docs/keyboard.html — the same table the
// emulator's own character legends come from.
//
// The table is the player's, in its src/js/emulator/cpc_keys.js, with the
// keys a reader's keyboard has no place for laid where other emulators lay
// them: COPY on the left Alt, as Caprice32's src/keyboard.cpp, `{ CPC_COPY,
// SDLK_LALT }`: https://github.com/ColinPitrat/caprice32/blob/5fb4644f79/src/keyboard.cpp,
// and CPCBasicTS's "AltLeft": 9; f0 to f9 on F10 and F1 to F9 as well as on
// the number pad, as its "F10": 15: https://github.com/benchmarko/CPCBasicTS/blob/f070503d1f/src/ui/Keyboard.ts;
// TAB and CAPS LOCK on their own names.
//
// Amstrad changed what is printed on the caps from one country to the next and
// not where they sit, so these positions serve the Spanish machine on the desk
// unaltered: its legends in tools/models/cpc6128.js put Q W E R T Y at 67, 59,
// 58, 50, 51 and 43, which is where this table puts them too.

const keyAt = (line, bit) => line * 8 + bit

const KEY_MATRIX = {
  ArrowUp: [keyAt(0, 0)],
  ArrowRight: [keyAt(0, 1)],
  ArrowDown: [keyAt(0, 2)],
  ArrowLeft: [keyAt(1, 0)],
  AltLeft: [keyAt(1, 1)],

  // the CPC's CLR
  Delete: [keyAt(2, 0)],
  BracketLeft: [keyAt(2, 1)],
  Enter: [keyAt(2, 2)],
  BracketRight: [keyAt(2, 3)],
  ShiftLeft: [keyAt(2, 5)],
  ShiftRight: [keyAt(2, 5)],
  Backslash: [keyAt(2, 6)],
  ControlLeft: [keyAt(2, 7)],
  ControlRight: [keyAt(2, 7)],

  // the CPC's ^, in the same place along the row
  Equal: [keyAt(3, 0)],
  Minus: [keyAt(3, 1)],
  // the CPC's @, which no other position can reach
  Backquote: [keyAt(3, 2)],
  KeyP: [keyAt(3, 3)],
  Semicolon: [keyAt(3, 4)],
  Quote: [keyAt(3, 5)],
  Slash: [keyAt(3, 6)],
  Period: [keyAt(3, 7)],

  Digit0: [keyAt(4, 0)],
  Digit9: [keyAt(4, 1)],
  KeyO: [keyAt(4, 2)],
  KeyI: [keyAt(4, 3)],
  KeyL: [keyAt(4, 4)],
  KeyK: [keyAt(4, 5)],
  KeyM: [keyAt(4, 6)],
  Comma: [keyAt(4, 7)],

  Digit8: [keyAt(5, 0)],
  Digit7: [keyAt(5, 1)],
  KeyU: [keyAt(5, 2)],
  KeyY: [keyAt(5, 3)],
  KeyH: [keyAt(5, 4)],
  KeyJ: [keyAt(5, 5)],
  KeyN: [keyAt(5, 6)],
  Space: [keyAt(5, 7)],

  Digit6: [keyAt(6, 0)],
  Digit5: [keyAt(6, 1)],
  KeyR: [keyAt(6, 2)],
  KeyT: [keyAt(6, 3)],
  KeyG: [keyAt(6, 4)],
  KeyF: [keyAt(6, 5)],
  KeyB: [keyAt(6, 6)],
  KeyV: [keyAt(6, 7)],

  Digit4: [keyAt(7, 0)],
  Digit3: [keyAt(7, 1)],
  KeyE: [keyAt(7, 2)],
  KeyW: [keyAt(7, 3)],
  KeyS: [keyAt(7, 4)],
  KeyD: [keyAt(7, 5)],
  KeyC: [keyAt(7, 6)],
  KeyX: [keyAt(7, 7)],

  Digit1: [keyAt(8, 0)],
  Digit2: [keyAt(8, 1)],
  Escape: [keyAt(8, 2)],
  KeyQ: [keyAt(8, 3)],
  Tab: [keyAt(8, 4)],
  KeyA: [keyAt(8, 5)],
  CapsLock: [keyAt(8, 6)],
  KeyZ: [keyAt(8, 7)],

  // the CPC's DEL
  Backspace: [keyAt(9, 7)],

  Numpad0: [keyAt(1, 7)],
  Numpad1: [keyAt(1, 5)],
  Numpad2: [keyAt(1, 6)],
  Numpad3: [keyAt(0, 5)],
  Numpad4: [keyAt(2, 4)],
  Numpad5: [keyAt(1, 4)],
  Numpad6: [keyAt(0, 4)],
  Numpad7: [keyAt(1, 2)],
  Numpad8: [keyAt(1, 3)],
  Numpad9: [keyAt(0, 3)],
  NumpadEnter: [keyAt(0, 6)],
  NumpadDecimal: [keyAt(0, 7)],

  F10: [keyAt(1, 7)],
  F1: [keyAt(1, 5)],
  F2: [keyAt(1, 6)],
  F3: [keyAt(0, 5)],
  F4: [keyAt(2, 4)],
  F5: [keyAt(1, 4)],
  F6: [keyAt(0, 4)],
  F7: [keyAt(1, 2)],
  F8: [keyAt(1, 3)],
  F9: [keyAt(0, 3)]
}

// Where a reader finds the keys whose place on their own keyboard does not
// say: the CPC's key, and theirs.
const KEY_GUIDE = {
  keys: [
    ["ESC", "Esc"],
    ["DEL", "Backspace"],
    ["CLR", "Delete"],
    ["COPY", "Left Alt, ⌥ on a Mac"],
    ["TAB", "Tab"],
    ["CAPS LOCK", "Caps Lock"],
    ["RETURN", "Enter"],
    ["f0 to f9", "The number pad, or F10 and F1 to F9"],
    ["ENTER", "The number pad's Enter"]
  ],
  shifts: { ShiftLeft: "SHIFT", ControlLeft: "CONTROL" }
}

// Where a finger finds the CPC's keys on a phone held upright, by the names
// above: its letters, and its other keys beside the 6128's own block of f-keys
// and cursor keys, in that block's order. The pads are keys a game commonly
// reads, and the words are typed key by key where the caps are lettered in
// English, Spanish or German, which put them in the same places. A cap is
// named as the UK's is lettered.
const TAPPING = {
  panels: [
    {
      name: "letters",
      label: "Q W E",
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
          ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Quote"],
          [
            ["ShiftLeft", 1.5],
            "KeyZ",
            "KeyX",
            "KeyC",
            "KeyV",
            "KeyB",
            "KeyN",
            "KeyM",
            ["Backspace", 1.5]
          ],
          [["other", 1.5], "Comma", ["Space", 4.5], "Period", ["Enter", 2]]
        ]
      ]
    },
    {
      name: "other",
      label: "ESC f0\n← →",
      blocks: [
        [
          ["Escape", "Minus", "Equal", "Backquote", "BracketLeft", "BracketRight"],
          [["Tab", 1.5], "Semicolon", "Backslash", "Slash", ["Delete", 1.5]],
          [
            ["CapsLock", 2],
            ["ControlLeft", 2],
            ["AltLeft", 2]
          ],
          [
            ["ShiftLeft", 3],
            ["NumpadEnter", 3]
          ],
          [
            ["letters", 2],
            ["Backspace", 2],
            ["Enter", 2]
          ]
        ],
        [
          ["Numpad7", "Numpad8", "Numpad9"],
          ["Numpad4", "Numpad5", "Numpad6"],
          ["Numpad1", "Numpad2", "Numpad3"],
          ["Numpad0", "ArrowUp", "NumpadDecimal"],
          ["ArrowLeft", "ArrowDown", "ArrowRight"]
        ]
      ]
    }
  ],
  pads: [
    {
      name: "The cursor keys, COPY and SPACE",
      up: "ArrowUp",
      down: "ArrowDown",
      left: "ArrowLeft",
      right: "ArrowRight",
      fire: ["AltLeft", "Space"]
    },
    {
      name: "Q A O P and SPACE",
      up: "KeyQ",
      down: "KeyA",
      left: "KeyO",
      right: "KeyP",
      fire: ["Space"]
    }
  ],
  places: {},
  words: {
    languages: ["en", "es", "de"],
    typed: [
      { word: 'RUN"', keys: ["KeyR", "KeyU", "KeyN", ["ShiftLeft", "Digit2"]] },
      { word: "CAT", keys: ["KeyC", "KeyA", "KeyT"] },
      { word: "LIST", keys: ["KeyL", "KeyI", "KeyS", "KeyT"] },
      { word: "|CPM", keys: [["ShiftLeft", "Backquote"], "KeyC", "KeyP", "KeyM"] }
    ]
  },
  named: {
    Escape: "ESC",
    Backspace: "DEL",
    Delete: "CLR",
    AltLeft: "COPY",
    Tab: "TAB",
    CapsLock: "CAPS LOCK",
    Enter: "RETURN",
    NumpadEnter: "ENTER",
    ShiftLeft: "SHIFT",
    ControlLeft: "CONTROL",
    Space: "SPACE",
    ArrowUp: "Cursor up",
    ArrowDown: "Cursor down",
    ArrowLeft: "Cursor left",
    ArrowRight: "Cursor right",
    Numpad0: "f0",
    Numpad1: "f1",
    Numpad2: "f2",
    Numpad3: "f3",
    Numpad4: "f4",
    Numpad5: "f5",
    Numpad6: "f6",
    Numpad7: "f7",
    Numpad8: "f8",
    Numpad9: "f9",
    NumpadDecimal: "The small full stop",
    Minus: "-",
    Equal: "↑",
    Backquote: "@",
    BracketLeft: "[",
    BracketRight: "]",
    Semicolon: ";",
    Quote: ":",
    Backslash: "\\",
    Slash: "/",
    Comma: ",",
    Period: "."
  }
}

export { KEY_GUIDE, KEY_MATRIX, TAPPING }
