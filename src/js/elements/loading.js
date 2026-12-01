import Element from "./element"

// How long the line goes without a thing arriving before it says what is still
// awaited, in milliseconds: the ten seconds Nielsen gives as the limit of a
// reader's attention to a wait, "Response Times: The 3 Important Limits":
// https://www.nngroup.com/articles/response-times-3-important-limits/
const PATIENCE = 10000

function capitalised(words) {
  return words[0].toUpperCase() + words.slice(1)
}

// A line that fills as the things a page waits on arrive, counted by the thing
// and not by the byte, with words for a wait that runs long and for a page that
// could not go on. It stands hidden while nothing is awaited. The line is the
// progress element it is given, which shows a wait before any script has come
// to count it.
class LoadingElement extends Element {
  #again = null
  #button
  #line
  #silence = null
  #wait = null
  #words

  init() {
    const words = document.createElement("output"),
      button = document.createElement("button")

    button.type = "button"
    button.textContent = "Try again"
    button.hidden = true
    button.addEventListener("click", () => this.#again())
    this.append(words, button)
    this.#button = button
    this.#line = this.querySelector("progress")
    this.#words = words
  }

  dispose() {
    clearTimeout(this.#silence)
  }

  // What a thing awaited brings, or else a failure in the reader's words,
  // naming the thing as they would know it.
  expect(promise, awaited) {
    const wait = this.#wait ?? this.#begin()

    wait.awaited.push(awaited)
    this.#line.max = wait.arrived + wait.awaited.length
    this.#listen()

    return promise.then(
      brought => this.#arrived(wait, awaited, brought),
      cause => this.#failed(wait, awaited, cause)
    )
  }

  // The page could not go on, and says why; the reader may try again.
  fail(problem, again) {
    clearTimeout(this.#silence)
    this.#wait = null
    this.#again = again
    this.#line.hidden = true
    this.#words.textContent = `${problem.message}.`
    this.#button.hidden = false
    this.hidden = false
  }

  #begin() {
    const wait = { arrived: 0, awaited: [] }

    this.#line.hidden = false
    this.#line.value = 0
    this.#words.textContent = ""
    this.#button.hidden = true
    this.#wait = wait
    this.hidden = false

    return wait
  }

  #arrived(wait, awaited, brought) {
    const current = wait == this.#wait

    if (!current) {
      return brought
    }

    const at = wait.awaited.indexOf(awaited)

    wait.awaited.splice(at, 1)
    wait.arrived += 1
    this.#line.value = wait.arrived
    this.#words.textContent = ""

    const done = wait.awaited.length == 0

    if (done) {
      this.#end()
    } else {
      this.#listen()
    }

    return brought
  }

  // Whatever the wait still awaited arrives to nobody: the page that asked
  // says what it makes of the failure.
  #failed(wait, awaited, cause) {
    const current = wait == this.#wait,
      named = capitalised(awaited)

    if (current) {
      this.#end()
    }

    throw new Error(`${named} could not be loaded`, { cause })
  }

  #end() {
    clearTimeout(this.#silence)
    this.#wait = null
    this.hidden = true
  }

  #listen() {
    clearTimeout(this.#silence)
    this.#silence = setTimeout(() => this.#tell(), PATIENCE)
  }

  #tell() {
    const [first] = this.#wait.awaited

    this.#words.textContent = `Still waiting for ${first}.`
  }
}

LoadingElement.define("colophon-loading")
