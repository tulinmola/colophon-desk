import Element from "./element"
import html from "../html"

// The figures the desk guessed, as knobs the reader turns.
class OptionsElement extends Element {
  #bindings = new Map()
  #settings

  init() {
    this.innerHTML = html`
      <p>
        Nothing measured settles these yet: each figure is the desk's guess, and yours to turn while
        you watch the glass.
      </p>
      <form>
        <fieldset>
          <legend>Size and place</legend>
          <label>
            Width<output aria-hidden="true"></output>
            <input name="pictureWidth" type="range" min="0.7" max="1.3" step="0.01" />
          </label>
          <label>
            Height<output aria-hidden="true"></output>
            <input name="pictureHeight" type="range" min="0.7" max="1.3" step="0.01" />
          </label>
          <label>
            Across<output aria-hidden="true"></output>
            <input name="pictureX" type="range" min="-0.15" max="0.15" step="0.001" />
          </label>
          <label>
            Up<output aria-hidden="true"></output>
            <input name="pictureY" type="range" min="-0.15" max="0.15" step="0.001" />
          </label>
        </fieldset>
        <fieldset>
          <legend>The tube</legend>
          <label class="switch">
            <input name="enabled" type="checkbox" /> Phosphors and scanlines
          </label>
          <label data-optional>
            Phosphor pitch<output aria-hidden="true" data-unit="mm"></output>
            <input name="phosphorPitch" type="range" min="0.4" max="1.2" step="0.01" />
          </label>
          <label data-optional>
            Slot rows<output aria-hidden="true" data-unit="mm"></output>
            <input name="slotPitch" type="range" min="0.4" max="1.2" step="0.01" />
          </label>
          <label data-optional>
            Grille pitch<output aria-hidden="true" data-unit="mm"></output>
            <input name="grillePitch" type="range" min="0.3" max="1.2" step="0.01" />
          </label>
          <label>
            Scanline width<output aria-hidden="true"></output>
            <input name="scanlineWidth" type="range" min="0.1" max="0.45" step="0.01" />
          </label>
          <label>
            Spot spread<output aria-hidden="true" data-unit="mm"></output>
            <input name="excitationWidth" type="range" min="0" max="0.5" step="0.01" />
          </label>
          <label>
            Glow<output aria-hidden="true"></output>
            <input name="glow" type="range" min="0" max="1" step="0.05" />
          </label>
          <label>
            Glow radius<output aria-hidden="true" data-unit="mm"></output>
            <input name="glowRadius" type="range" min="0.1" max="1" step="0.01" />
          </label>
          <label class="switch">
            <input name="compensation" type="checkbox" /> Make up for the dark gaps
          </label>
          <label>
            Light<output aria-hidden="true"></output>
            <input name="light" type="range" min="0.1" max="1" step="0.05" />
          </label>
          <label data-optional>
            Brightness<output aria-hidden="true"></output>
            <input name="brightness" type="range" min="0" max="0.4" step="0.01" />
          </label>
          <label data-optional>
            Contrast<output aria-hidden="true"></output>
            <input name="contrast" type="range" min="0.2" max="1.2" step="0.01" />
          </label>
          <label data-optional>
            Normal level, of bright<output aria-hidden="true"></output>
            <input name="normalLevel" type="range" min="0.6" max="1" step="0.01" />
          </label>
          <label data-optional>
            Picture<output aria-hidden="true"></output>
            <input name="picture" type="range" min="0.2" max="1.5" step="0.01" />
          </label>
          <label data-optional>
            Colour<output aria-hidden="true"></output>
            <input name="colour" type="range" min="0" max="2" step="0.01" />
          </label>
        </fieldset>
        <fieldset>
          <legend>The keys</legend>
          <label>
            Key travel<output aria-hidden="true" data-unit="mm"></output>
            <input name="keyTravel" type="range" min="0" max="6" step="0.1" />
          </label>
        </fieldset>
        <fieldset>
          <legend>The plastic</legend>
          <label>
            Roughness<output aria-hidden="true"></output>
            <input name="plasticRoughness" type="range" min="0.1" max="1" step="0.01" />
          </label>
        </fieldset>
        <div class="actions">
          <button type="reset">Back to the desk's guesses</button>
          <button type="button" name="direct">Direct phosphor light</button>
        </div>
      </form>
    `

    const { signal } = this

    this.addEventListener("input", this.onAdjusted, { signal })
    this.addEventListener("reset", this.onReset, { signal })
    this.addEventListener("click", this.onClicked, { signal })
  }

  dispose() {
    this.#settings = null
    this.#bindings.clear()
    this.replaceChildren()
  }

  use({ settings }) {
    this.#settings = settings
    this.#bindings.clear()

    // Only a knob marked optional may lack its figure, as a green tube has no
    // mask; any other knob missing one is a fault, and throws below.
    for (const input of this.querySelectorAll("input")) {
      const node = settings[input.name],
        label = input.closest("label"),
        lacking = node == null && label.hasAttribute("data-optional")

      if (lacking) {
        label.remove()
        continue
      }

      this.#bindings.set(input, { node, initial: node.value })
      this.#show(input, node.value)
    }
  }

  #show(input, value) {
    const checkbox = input.type == "checkbox"

    if (checkbox) {
      input.checked = Boolean(value)
    } else {
      const readout = input.parentElement.querySelector("output"),
        { unit } = readout.dataset

      input.value = value
      readout.textContent = unit ? `${input.value} ${unit}` : input.value
    }
  }

  onAdjusted(event) {
    const input = event.target,
      { node } = this.#bindings.get(input),
      checkbox = input.type == "checkbox"

    node.value = checkbox ? Number(input.checked) : input.valueAsNumber
    this.#show(input, node.value)
  }

  onClicked(event) {
    const direct = event.target.closest("button[name='direct']")

    if (direct) {
      this.#showDirectLight()
    }
  }

  #showDirectLight() {
    const settings = this.#settings

    settings.excitationWidth.value = 0
    settings.glow.value = 0
    settings.compensation.value = 0
    settings.light.value = 1
    settings.enabled.value = 1

    for (const [input, { node }] of this.#bindings) {
      this.#show(input, node.value)
    }
  }

  onReset(event) {
    event.preventDefault()

    for (const [input, { node, initial }] of this.#bindings) {
      node.value = initial
      this.#show(input, initial)
    }
  }
}

OptionsElement.define("colophon-options")
