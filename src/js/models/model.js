import { Group, SRGBColorSpace, TextureLoader } from "three/webgpu"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import KeycapMaterial from "./keycap_material"
import Lead from "./lead"
import ScreenMaterial from "./screen_material"

// What a reader kept waiting is told is still coming.
const MODELS = "the models"

// A print is laid in the language asked for where it was drawn in it, and in
// its model's own where it was not.
function languageOf({ languages }, asked) {
  const drawn = languages.includes(asked)

  return drawn ? asked : languages[0]
}

function printUrl(name, { language, small }) {
  if (small) {
    return new URL(`../../assets/textures/${language}/small/${name}.png`, import.meta.url)
  }

  return new URL(`../../assets/textures/${language}/${name}.png`, import.meta.url)
}

// glTF lays a texture's first row at the top of its image, as the builder's prints and the emulator's pictures are made: https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#images
async function loadPrint(name, printing) {
  const url = printUrl(name, printing),
    loader = new TextureLoader(),
    print = await loader.loadAsync(url.href)

  print.colorSpace = SRGBColorSpace
  print.flipY = false
  print.anisotropy = printing.anisotropy

  return print
}

// A part drawn for some versions of its model alone stands in the language of those versions.
function standIn(part, language) {
  part.visible = part.userData.versions.includes(language)
}

// A key closing its own place alone is named by it, as the machines' tables
// give it: a number, or a shift that is its own place.
function placeName(place) {
  const { key, shift } = typeof place == "number" ? { key: place, shift: place } : place

  return key == shift ? `${key}` : `${key}+${shift}`
}

export default class Model extends Group {
  keyboard = null
  #asked
  #keycaps = []
  #printing
  #leads = []
  #prints = []
  #versioned = []

  // Each model is one of the things the tally given counts, with its prints.
  // The keys its caps go down with may come as a promise of them, which only
  // the lettering of the caps waits on.
  static load(name, { tally, ...options }) {
    const loading = Model.#made(name, options)

    return tally.expect(loading, MODELS)
  }

  static async #made(name, { anisotropy, keys, small, language }) {
    const url = new URL(`../../assets/models/${name}.glb`, import.meta.url),
      loader = new GLTFLoader(),
      gltf = await loader.loadAsync(url.href),
      model = new Model(),
      printed = [],
      lettered = [],
      versioned = [],
      leading = []

    model.name = name
    model.add(...gltf.scene.children)
    model.traverse(function (part) {
      const hasPrint = Object.hasOwn(part.userData, "print"),
        hasLegends = Object.hasOwn(part.userData, "legends"),
        hasVersions = Object.hasOwn(part.userData, "versions"),
        hasLead = Object.hasOwn(part.userData, "lead")

      if (hasPrint) {
        printed.push(part)
      }

      if (hasLegends) {
        lettered.push(part)
      }

      if (hasVersions) {
        versioned.push(part)
      }

      if (hasLead) {
        leading.push(part)
      }
    })

    model.#asked = language
    model.#keycaps = lettered
    model.#printing = { small, anisotropy }
    model.#versioned = versioned

    for (const part of versioned) {
      standIn(part, language)
    }

    model.#leads = Lead.sideBySide(model, leading)

    const byAtlas = Map.groupBy(lettered, keycap => keycap.userData.legends),
      capSets = byAtlas.values(),
      laying = printed.map(part => model.#printOn(part)),
      lettering = Array.from(capSets, keycaps => model.#letter(keycaps, keys))

    await Promise.all([...laying, ...lettering])

    return model
  }

  get keycaps() {
    return this.#keycaps
  }

  // What each key of its caps wears, found by the place it closes and, for a
  // key closing a shift's place as well, that shift: its rectangle of its
  // print, the print as laid, and the plastic under it; and the language the
  // print was laid in.
  keyPrints() {
    const worn = new Map(),
      [first] = this.#keycaps,
      firstLaid = this.#printOf(first)

    for (const keycap of this.#keycaps) {
      const { image } = this.#printOf(keycap).print,
        print = { url: image.src, width: image.naturalWidth, height: image.naturalHeight },
        plastic = `#${keycap.material.color.getHexString()}`,
        { attributes } = keycap.geometry,
        places = attributes._KEY,
        shifts = attributes._SHIFT ?? places,
        legends = attributes._LEGEND

      for (let instance = 0; instance < places.count; instance++) {
        const place = places.getX(instance),
          shift = shifts.getX(instance),
          named = placeName({ key: place, shift }),
          seen = worn.has(named)

        if (seen) {
          continue
        }

        const legend = {
          x: legends.getX(instance),
          y: legends.getY(instance),
          width: legends.getZ(instance),
          height: legends.getW(instance)
        }

        worn.set(named, { legend, print, plastic })
      }
    }

    return {
      language: firstLaid.language,
      wornBy(place) {
        const named = placeName(place)

        return worn.get(named)
      }
    }
  }

  // Its leads that stand in the language last asked for.
  get leads() {
    return this.#leads.filter(lead => lead.standsIn(this.#asked))
  }

  // Every lead it carries in any of its versions.
  get leadsOfEveryVersion() {
    return this.#leads
  }

  // The parts drawn for the language asked for stand, and each print drawn in it
  // takes its place where it stands; only the last language asked for is laid.
  async takeLanguage(language) {
    this.#asked = language

    for (const part of this.#versioned) {
      standIn(part, language)
    }

    const changing = this.#prints.filter(laid => languageOf(laid, language) != laid.language),
      loading = changing.map(laid => this.#load(laid.name, laid)),
      loaded = await Promise.all(loading),
      overtaken = this.#asked != language

    if (overtaken) {
      return
    }

    for (const [index, laid] of changing.entries()) {
      const { print, language: drawnIn } = loaded[index]

      // The image is copied into the texture already on the GPU at that
      // texture's size, so every language of a print is drawn at one size.
      laid.print.image = print.image
      laid.print.needsUpdate = true
      laid.language = drawnIn
    }
  }

  // A screen names its tube by type, and is shown the picture given it: a
  // machine's own, or a receiver's.
  showPicture(picture) {
    let screen = null

    this.traverse(function (part) {
      const tube = part.userData.screen,
        lit = tube != null

      if (lit) {
        screen = new ScreenMaterial(part.geometry, picture, tube)
        part.material = screen
      }
    })

    return screen
  }

  // The walk starts from the children: the model in its own set would dispose
  // of itself without end.
  dispose() {
    const prints = this.#prints.map(laid => laid.print),
      owned = new Set(prints)

    for (const child of this.children) {
      child.traverse(function (part) {
        const drawn = part.isMesh

        owned.add(part)

        if (drawn) {
          owned.add(part.geometry)
          owned.add(part.material)
        }
      })
    }

    for (const resource of owned) {
      resource.dispose()
    }

    super.dispose()
  }

  #printOf(keycap) {
    return this.#prints.find(laid => laid.name == keycap.userData.legends)
  }

  async #printOn(part) {
    const { print, language } = await this.#load(part.userData.print, part.userData)

    part.material.color.setRGB(1, 1, 1)
    part.material.map = print
    this.#prints.push({
      name: part.userData.print,
      languages: part.userData.languages,
      print,
      language
    })
  }

  // Caps of one plastic share one material, and caps of every plastic one atlas
  // and one travel.
  async #letter(keycaps, keys) {
    const [keycap] = keycaps,
      { legends, languages } = keycap.userData,
      loading = [this.#load(legends, keycap.userData), keys],
      [{ print: atlas, language }, held] = await Promise.all(loading),
      settings = KeycapMaterial.settings(),
      shifting = keycap.geometry.hasAttribute("_SHIFT"),
      byPlastic = Map.groupBy(keycaps, lettered => lettered.material)

    for (const [plastic, caps] of byPlastic) {
      const material = new KeycapMaterial(plastic, atlas, held, settings, shifting)

      for (const lettered of caps) {
        lettered.material = material
      }
    }

    this.keyboard = settings
    this.#prints.push({ name: legends, languages, print: atlas, language })
  }

  async #load(name, drawn) {
    const language = languageOf(drawn, this.#asked),
      printing = { ...this.#printing, language },
      print = await loadPrint(name, printing)

    return { print, language }
  }
}
