// A setting a display turns before its tube's curve, so whatever lies past it
// is worked out again when it moves.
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
