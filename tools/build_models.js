import { Document, NodeIO } from "@gltf-transform/core"
import { dirname, relative, resolve } from "node:path"
import { mkdirSync, readdirSync, writeFileSync } from "node:fs"
import { Color } from "three"
import { EXTMeshGPUInstancing } from "@gltf-transform/extensions"
import { Resvg } from "@resvg/resvg-js"
import { buildAdaptor172068 } from "./models/adaptor172068.js"
import { buildCf2 } from "./models/cf2.js"
import { buildCm8833 } from "./models/cm8833.js"
import { buildCpc464 } from "./models/cpc464.js"
import { buildCpc6128 } from "./models/cpc6128.js"
import { buildCpc664 } from "./models/cpc664.js"
import { buildCrc1001 } from "./models/crc1001.js"
import { buildCt15 } from "./models/ct15.js"
import { buildCtm644 } from "./models/ctm644.js"
import { buildDdi1 } from "./models/ddi1.js"
import { buildGt64 } from "./models/gt64.js"
import { buildGt65 } from "./models/gt65.js"
import { buildKv1400 } from "./models/kv1400.js"
import { buildMp1 } from "./models/mp1.js"
import { buildMp2 } from "./models/mp2.js"
import { buildSjs1 } from "./models/sjs1.js"
import { buildSoundOnSoundC15 } from "./models/sound_on_sound_c15.js"
import { buildSpectrum48 } from "./models/spectrum48.js"
import { buildSpectrumPlus2 } from "./models/spectrumplus2.js"
import { buildUk1400 } from "./models/uk1400.js"
import carryLight from "./screen_light.js"
import { fileURLToPath } from "node:url"
import opencascade from "replicad-opencascadejs"
import { setOC } from "replicad"

const KERNEL_WASM_URL = import.meta.resolve("replicad-opencascadejs/wasm"),
  KERNEL_WASM = fileURLToPath(KERNEL_WASM_URL),
  ROOT = resolve(import.meta.dirname, ".."),
  MODELS_DIR = resolve(ROOT, "src/assets/models"),
  LIGHT_DIR = resolve(ROOT, "src/assets/light"),
  TEXTURES_DIR = resolve(ROOT, "src/assets/textures"),
  FONTS_DIR = resolve(ROOT, "tools/fonts")

// glTF counts in metres, with y up and the front toward +z: https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#coordinate-system-and-units
const METRES_PER_MILLIMETRE = 0.001

function toGltf(values, scale) {
  const converted = new Float32Array(values.length)

  for (let index = 0; index < values.length; index += 3) {
    converted[index] = values[index] * scale
    converted[index + 1] = values[index + 2] * scale
    converted[index + 2] = -values[index + 1] * scale
  }

  return converted
}

// A texture's first row is the top of its image, where a face's rear edge goes: https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#images
function faceUvs(vertices, face) {
  const uvs = new Float32Array((vertices.length / 3) * 2),
    width = face.right - face.left,
    depth = face.rear - face.front

  for (
    let uvIndex = 0, positionIndex = 0;
    positionIndex < vertices.length;
    uvIndex += 2, positionIndex += 3
  ) {
    uvs[uvIndex] = (vertices[positionIndex] - face.left) / width
    uvs[uvIndex + 1] = (face.rear - vertices[positionIndex + 1]) / depth
  }

  return uvs
}

// A part's own rule is asked for each vertex, in the millimetres the part was built in.
function mappedUvs(vertices, mapping) {
  const uvs = new Float32Array((vertices.length / 3) * 2)

  for (
    let uvIndex = 0, positionIndex = 0;
    positionIndex < vertices.length;
    uvIndex += 2, positionIndex += 3
  ) {
    const place = [
        vertices[positionIndex],
        vertices[positionIndex + 1],
        vertices[positionIndex + 2]
      ],
      [u, v] = mapping(place)

    uvs[uvIndex] = u
    uvs[uvIndex + 1] = v
  }

  return uvs
}

// An instance is turned by a unit quaternion, x, y, z and w: https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Vendor/EXT_mesh_gpu_instancing. The kernel's x axis is glTF's, so a tilt about it carries over.
function tiltAboutX(degrees) {
  const half = (degrees * Math.PI) / 360

  return [Math.sin(half), 0, 0, Math.cos(half)]
}

// A turn about the upright, given in the models' terms, about z.
function turnAboutUpright(degrees) {
  const half = (degrees * Math.PI) / 360

  return [0, Math.sin(half), 0, Math.cos(half)]
}

const FONT_NAMES = readdirSync(FONTS_DIR).filter(fontName => fontName.endsWith(".otf")),
  FONT_FILES = FONT_NAMES.map(fontName => resolve(FONTS_DIR, fontName))

// How finely a print is rendered for a model seen small, in pixels to the millimetre. A presentation choice.
const SMALL_PIXELS = 3

function writePrint(svg, pixels, path) {
  const rendering = new Resvg(svg, {
      fitTo: { mode: "zoom", value: pixels },
      font: { loadSystemFonts: false, fontFiles: FONT_FILES }
    }),
    png = rendering.render().asPng(),
    directory = dirname(path)

  mkdirSync(directory, { recursive: true })
  writeFileSync(path, png)
  console.log(`==> Wrote ${relative(ROOT, path)}`)
}

function createAccessor(document, buffer, type, array) {
  return document.createAccessor().setType(type).setArray(array).setBuffer(buffer)
}

function partsWithin(parts) {
  return parts.flatMap(part => (Object.hasOwn(part, "parts") ? partsWithin(part.parts) : [part]))
}

function keysWithin(parts) {
  const keyed = partsWithin(parts).filter(part => Object.hasOwn(part, "keys"))

  return keyed.flatMap(part => part.keys)
}

function createInstancing(document, parts) {
  const standsForKeys = partsWithin(parts).some(part => Object.hasOwn(part, "keys"))

  if (standsForKeys) {
    return document.createExtension(EXTMeshGPUInstancing).setRequired(true)
  }

  return null
}

function createMaterials(document, parts) {
  const descriptions = partsWithin(parts).map(part => part.material),
    materials = new Set(descriptions),
    gltfMaterials = new Map()

  for (const material of materials) {
    const { r, g, b } = new Color(material.colour),
      opacity = material.opacity ?? 1,
      roughness = material.roughness ?? 1,
      seenThrough = opacity < 1,
      gltfMaterial = document
        .createMaterial(material.name)
        .setBaseColorFactor([r, g, b, opacity])
        .setRoughnessFactor(roughness)
        .setMetallicFactor(0)

    if (seenThrough) {
      gltfMaterial.setAlphaMode("BLEND")
    }

    gltfMaterials.set(material, gltfMaterial)
  }

  return gltfMaterials
}

// Each key carries its number in the firmware's key matrix, and, on a keyboard
// where some key closes a shift with its own place, as the +2's added keys do,
// a shift too, its own number where it closes one place.
function createKeyInstances(document, buffer, { instancing, shifting }, part) {
  const tilt = tiltAboutX(part.tilt),
    places = part.keys.flatMap(key => key.place),
    tilts = part.keys.flatMap(() => tilt),
    numbers = part.keys.map(key => key.number),
    legends = part.keys.flatMap(key => key.legend),
    translations = toGltf(places, METRES_PER_MILLIMETRE),
    rotations = new Float32Array(tilts),
    keyNumbers = new Float32Array(numbers),
    legendRectangles = new Float32Array(legends),
    translation = createAccessor(document, buffer, "VEC3", translations),
    rotation = createAccessor(document, buffer, "VEC4", rotations),
    keyNumber = createAccessor(document, buffer, "SCALAR", keyNumbers),
    legend = createAccessor(document, buffer, "VEC4", legendRectangles),
    instances = instancing
      .createInstancedMesh()
      .setAttribute("TRANSLATION", translation)
      .setAttribute("ROTATION", rotation)
      .setAttribute("_KEY", keyNumber)
      .setAttribute("_LEGEND", legend)

  if (shifting) {
    const shifts = part.keys.map(key => key.shift ?? key.number),
      shiftNumbers = new Float32Array(shifts),
      shift = createAccessor(document, buffer, "SCALAR", shiftNumbers)

    instances.setAttribute("_SHIFT", shift)
  }

  return instances
}

function placeNode(node, place) {
  const converted = toGltf(place, METRES_PER_MILLIMETRE),
    translation = Array.from(converted)

  node.setTranslation(translation)
}

function createPartNode(
  { document, buffer, instancing, shifting, gltfMaterials, tessellation, name, languages },
  part
) {
  const meshed = part.shape.mesh(tessellation),
    positions = toGltf(meshed.vertices, METRES_PER_MILLIMETRE),
    normals = toGltf(meshed.normals, 1),
    triangles = new Uint32Array(meshed.triangles),
    gltfMaterial = gltfMaterials.get(part.material),
    position = createAccessor(document, buffer, "VEC3", positions),
    normal = createAccessor(document, buffer, "VEC3", normals),
    indices = createAccessor(document, buffer, "SCALAR", triangles),
    primitive = document
      .createPrimitive()
      .setAttribute("POSITION", position)
      .setAttribute("NORMAL", normal)
      .setIndices(indices)
      .setMaterial(gltfMaterial),
    mesh = document.createMesh(part.name).addPrimitive(primitive),
    node = document.createNode(part.name).setMesh(mesh),
    standsForKeys = Object.hasOwn(part, "keys"),
    mapped = Object.hasOwn(part, "mapping"),
    laidOut = Object.hasOwn(part, "face") || mapped,
    printed = Object.hasOwn(part, "print"),
    lettered = Object.hasOwn(part, "legends"),
    screened = Object.hasOwn(part, "screen"),
    written = Object.hasOwn(part, "writing"),
    versioned = Object.hasOwn(part, "versions"),
    placed = Object.hasOwn(part, "place"),
    turned = Object.hasOwn(part, "tilt") && !standsForKeys

  if (standsForKeys) {
    const keyInstances = createKeyInstances(document, buffer, { instancing, shifting }, part)

    node.setExtension("EXT_mesh_gpu_instancing", keyInstances)
  }

  if (turned) {
    const tilt = tiltAboutX(part.tilt)

    node.setRotation(tilt)
  }

  if (placed) {
    placeNode(node, part.place)
  }

  if (laidOut) {
    const uvs = mapped
        ? mappedUvs(meshed.vertices, part.mapping)
        : faceUvs(meshed.vertices, part.face),
      texcoord = createAccessor(document, buffer, "VEC2", uvs)

    primitive.setAttribute("TEXCOORD_0", texcoord)
  }

  const extras = {}

  if (printed) {
    extras.print = `${name}-${part.print}`
    extras.languages = languages.get(part.print)
  }

  if (lettered) {
    extras.legends = `${name}-${part.legends}`
    extras.languages = languages.get(part.legends)
  }

  if (screened) {
    extras.screen = part.screen
  }

  if (written) {
    extras.writing = part.writing
  }

  if (versioned) {
    extras.versions = part.versions
  }

  node.setExtras(extras)

  return node
}

// A lead's figures, its lengths in metres as the page reads every length,
// the names of the parts it runs between, of any plug holding it and of the
// cable it is a core of with others, and the versions of its owner that alone
// carry it.
function leadExtras({
  cable,
  coil,
  turns,
  tip,
  tail,
  sheath,
  socket,
  anchor = null,
  bundle = null,
  versions = null
}) {
  return {
    cable: cable * METRES_PER_MILLIMETRE,
    coil: coil * METRES_PER_MILLIMETRE,
    turns,
    tip,
    tail,
    sheath,
    socket,
    anchor,
    bundle,
    versions
  }
}

// A group is a node of its own holding its parts, which move with it.
function createNode(model, part) {
  const grouped = Object.hasOwn(part, "parts")

  if (!grouped) {
    return createPartNode(model, part)
  }

  const node = model.document.createNode(part.name),
    placed = Object.hasOwn(part, "place"),
    tilted = Object.hasOwn(part, "tilt"),
    turned = Object.hasOwn(part, "turn"),
    leading = Object.hasOwn(part, "lead")

  if (placed) {
    placeNode(node, part.place)
  }

  if (tilted) {
    const tilt = tiltAboutX(part.tilt)

    node.setRotation(tilt)
  }

  if (turned) {
    const turn = turnAboutUpright(part.turn)

    node.setRotation(turn)
  }

  if (leading) {
    const lead = leadExtras(part.lead)

    node.setExtras({ lead })
  }

  for (const child of part.parts) {
    const childNode = createNode(model, child)

    node.addChild(childNode)
  }

  return node
}

// Each print by its name, and the languages it was drawn in, its model's own
// first.
function languagesOf(prints) {
  const grouped = Map.groupBy(prints, print => print.name),
    languages = new Map()

  for (const [print, drawn] of grouped) {
    const drawnIn = drawn.map(each => each.language)

    languages.set(print, drawnIn)
  }

  return languages
}

async function writeModel(name, { tessellation, parts, prints }) {
  const document = new Document(),
    buffer = document.createBuffer(),
    scene = document.createScene(name),
    instancing = createInstancing(document, parts),
    gltfMaterials = createMaterials(document, parts),
    languages = languagesOf(prints),
    shifting = keysWithin(parts).some(key => key.shift != null),
    model = {
      document,
      buffer,
      instancing,
      shifting,
      gltfMaterials,
      tessellation,
      name,
      languages
    }

  for (const part of parts) {
    const node = createNode(model, part)

    scene.addChild(node)
  }

  const light = carryLight(document),
    path = resolve(MODELS_DIR, `${name}.glb`),
    io = new NodeIO().registerExtensions([EXTMeshGPUInstancing]),
    lit = light != null

  await io.write(path, document)
  console.log(`==> Wrote ${relative(ROOT, path)}`)

  if (lit) {
    const lightPath = resolve(LIGHT_DIR, `${name}.bin`)

    mkdirSync(LIGHT_DIR, { recursive: true })
    writeFileSync(lightPath, light)
    console.log(`==> Wrote ${relative(ROOT, lightPath)}`)
  }
}

const oc = await opencascade({ locateFile: () => KERNEL_WASM })

setOC(oc)

const models = [
  { name: "cpc6128", built: buildCpc6128() },
  { name: "cpc464", built: buildCpc464() },
  { name: "cpc664", built: buildCpc664() },
  { name: "ctm644", built: buildCtm644() },
  { name: "gt64", built: buildGt64() },
  { name: "gt65", built: buildGt65() },
  { name: "mp1", built: buildMp1() },
  { name: "mp2", built: buildMp2() },
  { name: "kv1400", built: buildKv1400() },
  { name: "cm8833", built: buildCm8833() },
  { name: "spectrum48", built: buildSpectrum48() },
  { name: "spectrumplus2", built: buildSpectrumPlus2() },
  { name: "uk1400", built: buildUk1400() },
  { name: "adaptor172068", built: buildAdaptor172068() },
  { name: "cf2", built: buildCf2() },
  { name: "ct15", built: buildCt15() },
  { name: "ddi1", built: buildDdi1() },
  { name: "crc1001", built: buildCrc1001() },
  { name: "sound_on_sound_c15", built: buildSoundOnSoundC15() },
  { name: "sjs1", built: buildSjs1() }
]

for (const model of models) {
  await writeModel(model.name, model.built)

  for (const print of model.built.prints) {
    const file = `${model.name}-${print.name}.png`,
      directory = resolve(TEXTURES_DIR, print.language),
      whole = resolve(directory, file),
      small = resolve(directory, "small", file)

    writePrint(print.svg, print.pixels, whole)
    writePrint(print.svg, SMALL_PIXELS, small)
  }
}
