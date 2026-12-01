// Amstrad's permission is what these are fetched under, and the reader's own
// browser is what fetches them, so nothing here is ever distributed with the
// desk. Cliff Lawson answered for the Spectrum ROMs on comp.sys.sinclair in
// August 1999 and cross-posted the reply to comp.sys.amstrad.8bit "because it
// applies equally well to all the CPC stuff": the copyright messages stay
// intact, Amstrad's copyright is acknowledged, and nobody charges. It does not
// reach everything — the CPC firmware is also Locomotive Software's, a
// separate permission nobody has sought, and AMSDOS carries no copyright
// message for the first term to keep.
// The full record is the emulator's own tools/fetch-roms.sh.
// https://worldofspectrum.net/app/themes/wosc-classic/static/legacy/amstrad-roms.txt
//
// An image may come in parts, which the machine wants joined in order: the
// Spanish 6128's operating system and its BASIC are kept in separate files.
const IMAGES = {
  // The 464's firmware, "IC103 TMM-23256P-1950" [A], CPC464 Service Manual
  // p. 17: https://archive.org/details/Amstrad_CPC464_Service_Manual_1985_Amstrad_Consumer_Electronics,
  // from Caprice32's copy at a fixed commit, the bytes the emulator's own
  // tools/fetch-roms.sh pins.
  cpc464: {
    sha256: "00960d9bf75b2b90856c970f1aa078e1e2aa028b2c104f1dded0262f5d37b15e",
    parts: [
      "https://raw.githubusercontent.com/ColinPitrat/caprice32/5fb4644f79ab53b04b36d3492f5c766684d8ecef/rom/cpc464.rom"
    ]
  },
  // The Spanish 464's firmware, whole as zenzx keeps it at the commit the
  // French 6128's is taken from: https://github.com/ha1tch/zenzx. It differs
  // from the UK image where SOFT 968's "Spanish System" says it does — the
  // keyboard, the matrices of &A1, &A3 and &AB, the printer's translations,
  // "S1" for "V1" at start-up, and the modification byte, 1 [A], Appendix XII:
  // https://archive.org/details/SOFT968TheAmstrad6128FirmwareManual — and
  // nowhere else but the bytes that keep each half's sum [E], read on the
  // image.
  cpc464es: {
    sha256: "03163aae3e10ff01337757e9b8c0d6f31043db90512f8e26f3ac99850f90c8ed",
    parts: [
      "https://raw.githubusercontent.com/ha1tch/zenzx/778e8b3b3999de401d65fbd112814a98ea3b4e02/rom/cpc464-spanish.rom"
    ]
  },
  // The French 464's firmware, the AZERTY machine's, whole as zenzx keeps it
  // there too. It differs from the UK image where SOFT 968's "French System"
  // says it does — the keyboard, the matrices of &40, &5C, &5E, &7B to &7D and
  // &A2, "f1" for "V1" at start-up, and the modification byte, 3 [A], ibid. —
  // and nowhere else but the bytes that keep each half's sum [E], read on the
  // image. No host gives it an Amstrad part number. Amstrad France's 1984
  // manual starts its 464 up as the UK's, "(v1)" [A], Guide de l'utilisateur
  // ch. 1: https://archive.org/details/Amstrad_CPC464_Guide_de_lutilisateur_1984_AMSOFT_FR,
  // and the disagreement stands.
  cpc464fr: {
    sha256: "786726f30be4d8044ee591bbac35b67735dbde20c1755a75ff278fa2e5522df4",
    parts: [
      "https://raw.githubusercontent.com/ha1tch/zenzx/778e8b3b3999de401d65fbd112814a98ea3b4e02/rom/cpc464-french.rom"
    ]
  },
  // The 664's firmware, Amstrad part 40022, "IC103 TMM-23256P-1952 40022" [A],
  // CPC664 Service Manual p. 21:
  // https://archive.org/details/amstrad-cpc-664-service-manual, from
  // Caprice32's copy at a fixed commit, the bytes the emulator's own
  // tools/fetch-roms.sh pins.
  cpc664: {
    sha256: "1fcb20cf169f170774bf94954db9372c95edd038a5cb8e5199774552b93f8747",
    parts: [
      "https://raw.githubusercontent.com/ColinPitrat/caprice32/5fb4644f79ab53b04b36d3492f5c766684d8ecef/rom/cpc664.rom"
    ]
  },
  // The UK 6128's firmware, from Caprice32's copy at a fixed commit, the
  // bytes the emulator's own tools/fetch-roms.sh pins:
  // https://github.com/ColinPitrat/caprice32
  cpc6128: {
    sha256: "31c3668c67bea027dab698ece233c9434d9324f9ba7dac84db58f400b6689562",
    parts: [
      "https://raw.githubusercontent.com/ColinPitrat/caprice32/5fb4644f79ab53b04b36d3492f5c766684d8ecef/rom/cpc6128.rom"
    ]
  },
  // Amstrad part 40038, the Spanish 6128's firmware, joined from the two
  // halves Arnold keeps at a fixed commit: https://github.com/rofl0r/arnold
  cpc6128es: {
    sha256: "49c5b2da99bf3230dec3e4bfbb136609ae5f8d250d8920be0ebda1e5a256f88a",
    parts: [
      "https://raw.githubusercontent.com/rofl0r/arnold/e5dce08964f94add100f7db992a6d0e49fe74f01/roms/cpc6128s/os.rom",
      "https://raw.githubusercontent.com/rofl0r/arnold/e5dce08964f94add100f7db992a6d0e49fe74f01/roms/cpc6128s/basic.rom"
    ]
  },
  // The French 6128's firmware, the AZERTY machine's, whole as zenzx keeps it
  // at a fixed commit: https://github.com/ha1tch/zenzx
  cpc6128fr: {
    sha256: "8ec2639be145d242d18c02f5ed9eaa52c7d4c40b49dc672755200c3be701abf7",
    parts: [
      "https://raw.githubusercontent.com/ha1tch/zenzx/778e8b3b3999de401d65fbd112814a98ea3b4e02/rom/cpc6128-french.rom"
    ]
  },
  // Sinclair's 48K firmware, from zenzx's copy at the commit the French 6128's
  // image is taken from, the same bytes the emulator's own tools/fetch-roms.sh
  // pins from Fuse: https://github.com/ha1tch/zenzx
  spectrum48: {
    sha256: "d55daa439b673b0e3f5897f99ac37ecb45f974d1862b4dadb85dec34af99cb42",
    parts: [
      "https://raw.githubusercontent.com/ha1tch/zenzx/778e8b3b3999de401d65fbd112814a98ea3b4e02/rom/48.rom"
    ]
  },
  // The +2's one chip of two ROMs, Amstrad's revision of the 128's and then
  // its 48K one, joined from zenzx's copies of the same bytes the emulator's
  // tools/fetch-roms.sh pins from Fuse.
  spectrumplus2: {
    sha256: "dae0690d8b433ea22b76b62520341f784071dbde0d02f50af0e3fd20fc6bca4a",
    parts: [
      "https://raw.githubusercontent.com/ha1tch/zenzx/778e8b3b3999de401d65fbd112814a98ea3b4e02/rom/plus2-0.rom",
      "https://raw.githubusercontent.com/ha1tch/zenzx/778e8b3b3999de401d65fbd112814a98ea3b4e02/rom/plus2-1.rom"
    ]
  },
  // The Spanish +2's, whose 128K menus were translated [D],
  // https://www.sinclaircollection.site/?page_id=6303: "Carg. cinta" and
  // "Calculadora" stand in its menu [E], read on the image zenzx keeps.
  spectrumplus2es: {
    sha256: "02f9cd74a3f768e60709287999d9c251288afffd796a3985f1cf840045d31f68",
    parts: [
      "https://raw.githubusercontent.com/ha1tch/zenzx/778e8b3b3999de401d65fbd112814a98ea3b4e02/rom/plus2-spanish-0.rom",
      "https://raw.githubusercontent.com/ha1tch/zenzx/778e8b3b3999de401d65fbd112814a98ea3b4e02/rom/plus2-spanish-1.rom"
    ]
  },
  // The ROM the disc interface brings, from Caprice32's copy of Amstrad's
  // image at a fixed commit: https://github.com/ColinPitrat/caprice32
  amsdos: {
    sha256: "ea65e0fb44ee93ede4b6c507509b7e5ddf497fb7155023bea91ef229469fa04d",
    parts: [
      "https://raw.githubusercontent.com/ColinPitrat/caprice32/5fb4644f79ab53b04b36d3492f5c766684d8ecef/rom/amsdos.rom"
    ]
  }
}

// Keyed by the pin itself, so a changed pin misses what the old one left and
// nothing has to be versioned or swept.
const KEPT_UNDER = "colophon-desk:firmware:"

// String.fromCharCode takes its bytes as arguments, and an image at once would
// spread tens of thousands of them across a call the engine bounds.
const LETTERS_AT_A_TIME = 0x1000

async function digestOf(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes),
    read = new Uint8Array(digest),
    octets = Array.from(read)

  return octets.map(octet => octet.toString(16).padStart(2, "0")).join("")
}

function encode(bytes) {
  const pieces = []

  for (let at = 0; at < bytes.length; at += LETTERS_AT_A_TIME) {
    const piece = bytes.subarray(at, at + LETTERS_AT_A_TIME)

    pieces.push(String.fromCharCode(...piece))
  }

  const letters = pieces.join("")

  return btoa(letters)
}

function decode(text) {
  const letters = atob(text),
    bytes = new Uint8Array(letters.length)

  for (let at = 0; at < letters.length; at++) {
    bytes[at] = letters.charCodeAt(at)
  }

  return bytes
}

// A browser told to keep nothing throws rather than answers, and a desk that
// cannot keep an image is only a desk that fetches it again.
function readKept(sha256) {
  try {
    const text = localStorage.getItem(KEPT_UNDER + sha256)

    return text == null ? null : decode(text)
  } catch {
    return null
  }
}

function keep(sha256, bytes) {
  try {
    localStorage.setItem(KEPT_UNDER + sha256, encode(bytes))
  } catch {
    // Kept or not, the image in hand is the one the machine boots.
  }
}

async function fetchParts(parts) {
  const pieces = []

  for (const url of parts) {
    const response = await fetch(url)

    if (!response.ok) {
      throw new Error(`${url} answered ${response.status}`)
    }

    const piece = await response.arrayBuffer()

    pieces.push(new Uint8Array(piece))
  }

  const length = pieces.reduce((total, piece) => total + piece.length, 0),
    image = new Uint8Array(length)

  let at = 0
  for (const piece of pieces) {
    image.set(piece, at)
    at += piece.length
  }

  return image
}

async function imageOf(name) {
  const { sha256, parts } = IMAGES[name],
    kept = readKept(sha256)

  if (kept) {
    const digest = await digestOf(kept),
      trusted = digest == sha256

    if (trusted) {
      return kept
    }
  }

  const image = await fetchParts(parts),
    digest = await digestOf(image),
    pinned = digest == sha256

  if (!pinned) {
    throw new Error(`${name} fetched as ${digest}, which is not the ${sha256} it is pinned to`)
  }

  keep(sha256, image)

  return image
}

// Each image still coming, by its name: one asked for again before it has come
// is waited on, not fetched twice. Once come, it answers from the reader's
// storage, or is fetched afresh where it could not be had or kept.
const coming = new Map()

export default function fetchFirmware(name) {
  const awaited = coming.has(name)

  if (awaited) {
    return coming.get(name)
  }

  const fetching = imageOf(name),
    arrived = () => coming.delete(name)

  coming.set(name, fetching)
  fetching.then(arrived, arrived)

  return fetching
}
