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

export { KEY_GUIDE, KEY_MATRIX, PLUS2_KEY_MATRIX }
