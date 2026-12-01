// A figure turned before a tube's curve, a display's setting or a guess the
// machine's signals are worked out with, so whatever lies past it is worked
// out again when it moves.
export default class Knob {
  #value
  #turned

  constructor(value, turned) {
    this.#value = value
    this.#turned = turned
  }

  get value() {
    return this.#value
  }

  set value(value) {
    this.#value = value
    this.#turned(value)
  }
}
