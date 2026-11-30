// A network answers a frequency with a complex number, [real, imaginary]: the
// gain and the phase it gives a sine passing it, or the impedance a part shows.

const TURN = 2 * Math.PI,
  ONE = [1, 0],
  NOTHING = [0, 0]

// Points the taps are drawn from, across the rate. A finer grid draws the same
// taps; only the filter's own answer between its points is lost to a coarser.
const POINTS = 2048

// The golden section, by which a search narrows on the best value.
const GOLDEN = (Math.sqrt(5) - 1) / 2

function add([a, b], [c, d]) {
  return [a + c, b + d]
}

function multiply([a, b], [c, d]) {
  return [a * c - b * d, a * d + b * c]
}

function divide([a, b], [c, d]) {
  const norm = c * c + d * d

  return [(a * c + b * d) / norm, (b * c - a * d) / norm]
}

function magnitude([a, b]) {
  return Math.hypot(a, b)
}

function phaseOf([a, b]) {
  return Math.atan2(b, a)
}

function resistor(ohms) {
  return () => [ohms, 0]
}

function capacitor(farads) {
  return hertz => [0, -1 / (TURN * hertz * farads)]
}

// A coil loses in its own winding; its Q is taken to hold at every frequency,
// where a maker gives one figure at most.
function inductor(henries, quality) {
  return function (hertz) {
    const reactance = TURN * hertz * henries

    return [reactance / quality, reactance]
  }
}

function series(...parts) {
  return function (hertz) {
    let sum = NOTHING

    for (const part of parts) {
      const impedance = part(hertz)

      sum = add(sum, impedance)
    }

    return sum
  }
}

function parallel(...parts) {
  return function (hertz) {
    let admittance = NOTHING

    for (const part of parts) {
      const impedance = part(hertz),
        inverse = divide(ONE, impedance)

      admittance = add(admittance, inverse)
    }

    return divide(ONE, admittance)
  }
}

// What reaches a shunt from a source behind a series part, as a share.
function divider(seriesPart, shuntPart) {
  return function (hertz) {
    const shunt = shuntPart(hertz),
      before = seriesPart(hertz),
      whole = add(before, shunt)

    return divide(shunt, whole)
  }
}

// The value between two bounds at which a score is least, as a coil is turned
// until a meter reads its least or, scored negatively, its most.
function tuned(low, high, score) {
  let lower = low,
    upper = high

  for (let step = 0; step < 80; step++) {
    const span = upper - lower,
      left = upper - span * GOLDEN,
      right = lower + span * GOLDEN,
      leftScore = score(left),
      rightScore = score(right),
      leftLower = leftScore < rightScore

    if (leftLower) {
      upper = right
    } else {
      lower = left
    }
  }

  return (lower + upper) / 2
}

// The taps of a filter answering as given, sampled at a rate: count of them
// from the tap at first. A filter that starts at its first tap is causal and
// tapers at its end alone; one centred on tap 0 tapers at both. A real
// filter's answer is asked for positive frequencies and mirrored below; a
// complex one's is asked across the whole rate. The taper is Tukey's, over the
// outer quarter, so the cut leaves no edge to ring; what the cut takes from the
// filter's gain where it matters most, at the frequency given as trueAt, is
// given back.
function taps(answer, { rate, first, count, real, trueAt }) {
  const answers = [],
    // A set clamps its black at every line, and nothing drawn here passes
    // anything slower: a real filter's steady answer is its answer at the
    // grid's lowest frequency, which every coupling capacitor here passes.
    lowest = rate / POINTS

  function asked(hertz) {
    const mirrored = real && hertz < 0,
      reached = real ? Math.max(Math.abs(hertz), lowest) : hertz,
      [a, b] = answer(reached)

    return mirrored ? [a, -b] : [a, b]
  }

  for (let point = 0; point < POINTS; point++) {
    const signed = point < POINTS / 2 ? point : point - POINTS,
      hertz = (signed * rate) / POINTS,
      answered = asked(hertz)

    answers.push(answered)
  }

  const causal = first == 0,
    reach = causal ? count : (count + 1) / 2,
    taper = reach / 4,
    realParts = [],
    imaginaryParts = []

  for (let tap = first; tap < first + count; tap++) {
    let sum = NOTHING

    for (let point = 0; point < POINTS; point++) {
      const angle = (TURN * point * tap) / POINTS,
        turn = [Math.cos(angle), Math.sin(angle)],
        turned = multiply(answers[point], turn)

      sum = add(sum, turned)
    }

    const fromEdge = reach - Math.abs(tap),
      tapering = fromEdge < taper,
      weight = tapering ? 0.5 - 0.5 * Math.cos((Math.PI * fromEdge) / taper) : 1

    realParts.push((sum[0] / POINTS) * weight)
    imaginaryParts.push((sum[1] / POINTS) * weight)
  }

  let reached = NOTHING

  for (let index = 0; index < count; index++) {
    const angle = (-TURN * trueAt * (first + index)) / rate,
      turn = [Math.cos(angle), Math.sin(angle)],
      weight = [realParts[index], imaginaryParts[index]],
      turned = multiply(weight, turn)

    reached = add(reached, turned)
  }

  const wanted = asked(trueAt),
    restoring = magnitude(wanted) / magnitude(reached),
    realTaps = realParts.map(weight => weight * restoring),
    imaginaryTaps = imaginaryParts.map(weight => weight * restoring)

  return real ? realTaps : [realTaps, imaginaryTaps]
}

export {
  TURN,
  add,
  capacitor,
  divide,
  divider,
  inductor,
  magnitude,
  multiply,
  parallel,
  phaseOf,
  resistor,
  series,
  taps,
  tuned
}
