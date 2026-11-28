import {
  PLATE_FACE,
  PLATE_PIXELS,
  TESSELLATION,
  buildBase,
  buildInside,
  buildLeads,
  buildPlate,
  buildShell,
  drawAmstradPlate
} from "./cpc_modulator.js"

// The MP-1, Amstrad's modulator and power supply for the 464, drawn as cpc_modulator.js draws the box: "AMSTRAD MP1 Modulator/Power supply and a domestic (UHF) Colour TV receiver" [A], CPC464 User Instructions: https://archive.org/details/cpc464.en. Its plate reads "MODULE MP-1" [B], the Computer History Museum's record, "Imprinted on front": https://www.computerhistory.org/collections/catalog/102673163
// It is drawn lettered in English. France's units are the FMP1, "prise péritel" [A], https://archive.org/download/Amstrad_CPC464_Guide_de_lutilisateur_1984_AMSOFT_FR/, which no aerial socket takes; no MP-1 lettered otherwise has been seen, and the English stands everywhere.
const ENGLISH = "en"

export function buildMp1() {
  return {
    tessellation: TESSELLATION,
    parts: [buildShell(), buildBase(), buildInside(), buildPlate(), ...buildLeads()],
    prints: [
      {
        name: PLATE_FACE.name,
        language: ENGLISH,
        svg: drawAmstradPlate("MP-1"),
        pixels: PLATE_PIXELS
      }
    ]
  }
}
