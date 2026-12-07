import { KEY_GUIDE, KEY_MATRIX, TAPPING } from "./cpc_keys"
import Machine from "./machine"
import createModule from "./module"
import fetchFirmware from "./firmware"

// Port B's bits 1 to 3 read "Not option link LK1…LK3", a link fitted reading 0
// [A], SOFT 968: https://archive.org/details/SOFT968TheAmstrad6128FirmwareManual.
// The firmware reads them, inverted, as the number of the name it starts up
// with, past one it never shows: Amstrad's with no link fitted, Schneider's
// with LK2 alone. Bread80's disassembly of the 6128's firmware, Machine.asm at
// &0723: https://github.com/Bread80/CPC6128-Firmware-Source/blob/60cefd64623a91b38657a0c1091385e53c6097df/Machine.asm.
// The 664's image holds the same names in the same order at &0728 [E], read
// on the image firmware.js pins.
const AMSTRAD = 0b111,
  SCHNEIDER = 0b101

// Each computer in each language its keys were lettered in, with its firmware
// and the maker its board names, whether its disc interface is its own, and
// how the host boots it, given whether it has one.
const COMPUTERS = {
    // Every 464 here is Amstrad's, its firmware the one its keys were lettered
    // for: the UK's, Spain's and France's, firmware.js says how each is known.
    cpc464: {
      versions: {
        en: { image: "cpc464", maker: AMSTRAD },
        es: { image: "cpc464es", maker: AMSTRAD },
        fr: { image: "cpc464fr", maker: AMSTRAD }
      },
      interfaceBuiltIn: false,
      boot: (module, maker, interfaced) => module._desk_boot_cpc464(maker, interfaced)
    },
    // Every 664 started up the UK's firmware: Amstrad France's manual shows its
    // 664 starting up "Amstrad 64K Microcomputer (v2)" [A], CPC664 Manuel de
    // l'utilisateur, ch. 1 pp. 4–5: https://amstrad.eu/wp-content/uploads/ftp_cpcscene/Librairie/Documentations/CPC-Manuels/Machines/CPC664%5BFRA%5D_1985%5BOCR%5D.pdf;
    // Germany's was Schneider's, "Schneider 64K Microcomputer (v2)" on a
    // photograph of its screen [E]: https://retroordenadoresorty.blogspot.com/p/ordenadores-amstrad-y-schneider-amstrad.html
    cpc664: {
      versions: {
        en: { image: "cpc664", maker: AMSTRAD },
        fr: { image: "cpc664", maker: AMSTRAD },
        de: { image: "cpc664", maker: SCHNEIDER }
      },
      interfaceBuiltIn: true,
      boot: (module, maker) => module._desk_boot_cpc664(maker)
    },
    // The German 6128s were Schneider's, with the UK firmware and keyboard:
    // Schneider's own Handbuch prints the UK key table, Kap. 7 S. 22, and starts
    // up "Schneider 128K Microcomputer (v3)" [A],
    // https://archive.org/details/Schneider_CPC6128_Handbuch_1985_Schneider_Computer_Division_DE;
    // "Amazingly German CPCs didn't have German keyboard layouts" [C],
    // https://web.archive.org/web/20210601095905/http://www.cpcwiki.eu/index.php/Schneider
    cpc6128: {
      versions: {
        en: { image: "cpc6128", maker: AMSTRAD },
        es: { image: "cpc6128es", maker: AMSTRAD },
        fr: { image: "cpc6128fr", maker: AMSTRAD },
        de: { image: "cpc6128", maker: SCHNEIDER }
      },
      interfaceBuiltIn: true,
      boot: (module, maker) => module._desk_boot_cpc6128(maker)
    }
  },
  DISC_IMAGE = "amsdos"

// Every value the Gate Array can put on the cable, which is the five bits the
// INKR command keeps: gate_array_rgb in the emulator's gate_array.c.
const COLOUR_CODES = 32

// The 6128 mixes R, G and B into the MONITOR socket's pin 6, LUM, through R131 3.3K, R132 1K and R133 10K taken at the Gate Array's pins, into the follower Q102 [A], CPC6128 Service Manual p17: https://archive.org/details/amstrad-cpc-6128-micro-computer-ctm-644-color-monitor-gt-65-green-monitor-service-manual, and the 664 and the 464 through the same parts by the same numbers [A], CPC664 Service Manual p19: https://archive.org/details/amstrad-cpc-664-service-manual, and CPC464 Service Manual pp. 15–16: https://archive.org/details/Amstrad_CPC464_Service_Manual_1985_Amstrad_Consumer_Electronics
// gate_array_rgb holds those pins' levels as measured on a 40010 with a monitor plugged in [D], "The Gate Array" (Grim), Appendix I: http://web.archive.org/web/20260710174425id_/https://www.grimware.org/doku.php/documentations/devices/gatearray. They are linear in volts, so LUM is their mean weighted by each resistor's conductance [E]; the sync resistor and the follower's load move it by an offset and a scale alone, which the monitor's own knobs take up.
const LUM_CONDUCTANCES = [1 / 3.3, 1 / 1, 1 / 10],
  LUM_TOTAL = LUM_CONDUCTANCES[0] + LUM_CONDUCTANCES[1] + LUM_CONDUCTANCES[2]

// What the MONITOR socket's pins carry for one code, from R, G and B as shares
// of the Gate Array's full output.
const SIGNALS = {
  RGB: ({ levels }) => levels,
  LUM: function ({ levels }) {
    let weighted = 0

    for (const [pin, level] of levels.entries()) {
      weighted += level * LUM_CONDUCTANCES[pin]
    }

    return weighted / LUM_TOTAL
  }
}

const TEXT = new TextDecoder()

export default class Cpc extends Machine {
  keyMatrix = KEY_MATRIX
  keyGuide = KEY_GUIDE
  tapping = TAPPING

  // CONTROL is a key it reads, and a chord holding it is sent on with the
  // page's own default left alone.
  shiftsWithControl = false

  // Full scale stands above the loudest the socket gives, every output of the
  // sound chip at its top: the 9250 at the top of colophon-emulator's
  // output_tenths_of_millivolts (src/cpc.c, Couriersud's measurement as MAME
  // quotes it), which the socket's 22 and 10 parts in 32 leave as it is, risen
  // from silence, and the less than a tenth a band-limited step overshoots by
  // [E].
  fullScale = 10200

  // The room a disc and a tape are each given here, which an image must
  // stand inside.
  discCapacity
  tapeCapacity

  #discAt
  #module
  #tapeAt

  // A drive standing beside it, where one does, brings its interface.
  static async create({ anisotropy, computer, language, drive }) {
    const { versions, boot } = COMPUTERS[computer],
      { maker } = versions[language],
      interfaced = Cpc.readsDiscs({ computer, drive }),
      module = await createModule(),
      // An image answering to its pin is the length that pin was taken over,
      // so the room it lands in is settled before it is fetched.
      [rom, amsdos] = await Cpc.fetchFirmware({ computer, language, drive }),
      romAt = module._desk_rom(),
      bootMachine = () => boot(module, maker, interfaced)

    module.HEAPU8.set(rom, romAt)

    if (interfaced) {
      const amsdosAt = module._desk_amsdos()

      module.HEAPU8.set(amsdos, amsdosAt)
    }

    bootMachine()
    module._desk_make_resampler()

    return new Cpc(module, { anisotropy, boot: bootMachine })
  }

  // Whether it reads discs: through an interface of its own, or a DDI-1's.
  static readsDiscs({ computer, drive }) {
    const { interfaceBuiltIn } = COMPUTERS[computer]

    return interfaceBuiltIn || drive != null
  }

  // The firmware it boots with, and AMSDOS after it where it reads discs.
  static fetchFirmware({ computer, language, drive }) {
    const { image } = COMPUTERS[computer].versions[language],
      interfaced = Cpc.readsDiscs({ computer, drive }),
      fetching = interfaced
        ? [fetchFirmware(image), fetchFirmware(DISC_IMAGE)]
        : [fetchFirmware(image)]

    return Promise.all(fetching)
  }

  constructor(module, { anisotropy, boot }) {
    super(module, { boot, codes: COLOUR_CODES, signals: SIGNALS, guesses: {}, anisotropy })
    this.#discAt = module._desk_disc()
    this.discCapacity = module._desk_disc_capacity()
    this.#tapeAt = module._desk_tape()
    this.tapeCapacity = module._desk_tape_capacity()
    this.#module = module
  }

  // An image with no room for it is never written: it would run past the
  // disc's buffer into the machine's other storage.
  insertDisc(bytes) {
    const module = this.#module,
      fits = bytes.length <= this.discCapacity

    if (fits) {
      module.HEAPU8.set(bytes, this.#discAt)
    }

    const inserted = module._desk_insert_disc(bytes.length)

    return inserted != 0
  }

  ejectDisc() {
    this.#module._desk_eject_disc()
  }

  driveInUse() {
    const working = this.#module._desk_drive_in_use()

    return working != 0
  }

  discProblem() {
    const at = this.#module._desk_disc_problem()

    return this.#sentenceAt(at)
  }

  // A tape goes in wound to its start, as a disc goes in: an image with no
  // room for it is never written.
  insertTape(bytes) {
    const module = this.#module,
      fits = bytes.length <= this.tapeCapacity

    if (fits) {
      module.HEAPU8.set(bytes, this.#tapeAt)
    }

    const inserted = module._desk_insert_tape(bytes.length)

    return inserted != 0
  }

  ejectTape() {
    this.#module._desk_eject_tape()
  }

  // Whether the head is on the tape: PLAY down and PAUSE up.
  engageTape(engaged) {
    this.#module._desk_engage_tape(engaged)
  }

  tapeProblem() {
    const at = this.#module._desk_tape_problem()

    return this.#sentenceAt(at)
  }

  // How far the tape has passed the head, and how long what is recorded on it
  // plays, in milliseconds.
  tapePosition() {
    return this.#module._desk_tape_position()
  }

  tapeRecorded() {
    return this.#module._desk_tape_recorded()
  }

  windTape(milliseconds) {
    this.#module._desk_wind_tape(milliseconds)
  }

  #sentenceAt(at) {
    const heap = this.#module.HEAPU8,
      reported = at != 0

    if (!reported) {
      return null
    }

    const end = heap.indexOf(0, at),
      sentence = heap.subarray(at, end)

    return TEXT.decode(sentence)
  }
}
