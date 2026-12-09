const TEXT = new TextDecoder()

// A sentence the host wrote into the module's memory, ending at its first
// zero, or null where its address is none.
export default function sentenceAt(heap, at) {
  const written = at != 0

  if (!written) {
    return null
  }

  const end = heap.indexOf(0, at),
    sentence = heap.subarray(at, end)

  return TEXT.decode(sentence)
}
