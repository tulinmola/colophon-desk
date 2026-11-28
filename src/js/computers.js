// Amstrad's own national systems were Spanish, French and Danish [A], SOFT 968
// Appendix XII: https://archive.org/details/SOFT968TheAmstrad6128FirmwareManual.
// The Danish is not offered: no photograph of its keys is known, and no image
// of its firmware starts up as that appendix says it should. Germany's 6128 was
// Schneider's, lettered as the UK's [A], Schneider CPC6128 Handbuch, Kap. 7 S.
// 22: https://archive.org/details/Schneider_CPC6128_Handbuch_1985_Schneider_Computer_Division_DE
//
// The computers in the order they came out, each named as its model is, with
// its versions by the language each was sold in and how each one was lettered,
// and what may stand behind it and beside it, each by its model's name; where a
// version could not stand before every display, those it could not; and, for a
// computer with no aerial output of its own, the modulator it stands before a
// television through.
const COMPUTERS = [
  // Shown to the press in London on 23 April 1982 [C]: https://en.wikipedia.org/wiki/ZX_Spectrum. Its box reads "48K RAM" [B]: https://www.computerhistory.org/collections/catalog/102678097. It loads from "a normal domestic cassette recorder" [A], the ZX Spectrum Introduction, chapter six: https://worldofspectrum.org/ZXSpectrumIntroduction/chapter_six.html
  // Sinclair stood a Sony television behind it on page 3 of its 1982 brochure [A], known by its cabinet as the KV-1400 [E]: https://spectrumforeveryone.com/wp-content/uploads/2020/08/Spectrum-Brochure.pdf. Having no recorder of its own, it is offered one from the start; tools/models/crc1001.js says why it is the Computone.
  // It has no switch, "to turn it on you just connect it to the power supply", which came in its box with "An aerial lead about 2 metres long" and "A pair of leads about 75 cms long with 3.5 mm jack plugs at each end" [A], ZX Spectrum Introduction, ch. 1: https://worldofspectrum.org/ZXSpectrumIntroduction/chapter_one.html. The supply stands beside it whatever else is chosen.
  {
    name: "spectrum48",
    title: "ZX Spectrum 48K",
    maker: "Sinclair Research",
    year: 1982,
    features: ["48 KB of memory", "Loads from a cassette recorder"],
    versions: { en: "QWERTY, with £" },
    displays: ["kv1400"],
    beside: ["crc1001"],
    alongside: ["uk1400"],
    chosenAtFirst: ["crc1001"]
  },
  // Introduced in Britain in June 1984, with "64 KB RAM and an internal cassette deck" [C]: https://en.wikipedia.org/wiki/Amstrad_CPC. The deck is the datacorder, Amstrad's own name for it [A], CPC464 Service Manual: https://archive.org/details/Amstrad_CPC464_Service_Manual_1985_Amstrad_Consumer_Electronics
  // It is set up with the "AMSTRAD GT64 Green Tube Monitor" or the "AMSTRAD CTM640 Colour Monitor" [A], CPC464 user instructions, Setting up: https://archive.org/details/cpc464.en. Once the 664 and the 6128 came, the CTM640's stock sold out and only the CTM644 was sold, "even with the CPC464", the CTM640 with a 12 V supply added for their drives [C]: https://www.cpcwiki.eu/index.php/CTM640/CTM644. Its disc drive is the DDI-1, whose interface stands on the edge connector marked FLOPPY DISC at its rear [A], DDI-1 User Instructions: https://archive.org/download/manualsonline-id-073a0aea-c864-4724-8004-a2dbc04e2798/073a0aea-c864-4724-8004-a2dbc04e2798.pdf
  // It stands before a television through "an AMSTRAD MP1 Modulator/Power supply and a domestic (UHF) Colour TV receiver" [A], CPC464 user instructions, of no make, so the KV-1400 stands for it; France's was the "AMSTRAD FMP1 … (prise péritel)" [A], https://archive.org/download/Amstrad_CPC464_Guide_de_lutilisateur_1984_AMSOFT_FR/, for a Péritel set, so the French 464 cannot stand before the KV-1400.
  {
    name: "cpc464",
    title: "CPC 464",
    maker: "Amstrad",
    year: 1984,
    features: ["64 KB of memory", "Datacorder built in"],
    versions: { en: "QWERTY, with £", fr: "AZERTY", es: "QWERTY, with Ñ" },
    displays: ["gt64", "ctm644", "kv1400"],
    cannotStandBefore: { fr: ["kv1400"] },
    modulator: "mp1",
    beside: ["ddi1"],
    chosenAtFirst: []
  },
  // Introduced in the UK on 25 April 1985, with "64 KB RAM and an internal 3-inch floppy disk drive" [C]: https://en.wikipedia.org/wiki/Amstrad_CPC
  // Every 664 had the UK's keys and firmware [A], its Spanish and French manuals' key tables and Amstrad France's "Clavier 74 touches type QWERTY", https://archive.org/details/Amstrad_CPC664_Manual_del_Usuario_1984_AMSOFT_ES, https://amstrad.eu/wp-content/uploads/ftp_cpcscene/Librairie/Documentations/CPC-Manuels/Machines/CPC664%5BFRA%5D_1985%5BOCR%5D.pdf and https://archive.org/details/depliants_amstrad; France's wore its case's words in French and Germany's were Schneider's [D], https://oldwiki.cpcwiki.eu/imgs/f/fe/CPC664_french_qwerty.jpg and https://commons.wikimedia.org/wiki/File:Schneider_CPC_664_und_CPC_6128_(54853121982).jpg
  // It was sold with "either green screen (GT65) or colour (CTM644) monitor" [A], Amstrad's advert in Amstrad Computer User, May 1985: https://archive.org/download/AmstradComputerUser200786/AmstradComputerUser/AmstradComputerUser06-0585/page/n42_w1400.jpg. Its drive takes 12 V by a lead the service manual calls Cord D.C. [A], CPC664 Service Manual p3, https://archive.org/details/amstrad-cpc-664-service-manual, which the CTM644 and the GT65 give and the GT64 lacks. Its TAPE socket takes a cassette unit [A], CPC664 User Instructions: https://archive.org/details/amstrad-cpc664-user-manual
  // Before a television it stands, as the 6128 does, through the MP2, into whose rear its 12 V lead goes [A], CPC664 User Instructions: https://archive.org/details/amstrad-cpc664-user-manual; France's MP-2F gave Péritel [D], https://oldwiki.cpcwiki.eu/imgs/d/d5/MP-2F.jpg, as its price list calls it, "MP2 adaptateur Péritel" [B], CPC n°11: https://amstrad.eu/wp-content/uploads/ftp_cpcscene/Librairie/Magazines/Mags-Commercial/French/CPC/CPC_11.pdf, so the French 664 cannot stand before the KV-1400; Schneider sold the MP-2 "für CPC464, 664, 6128" [A]: https://archive.org/download/schneider_cpc_flyer/Schneider%20Computer%20Division%20Preisliste%201987%20%28Oktober%201987%29_djvu.txt
  {
    name: "cpc664",
    title: "CPC 664",
    maker: "Amstrad",
    year: 1985,
    features: ["64 KB of memory", "3-inch disc drive built in"],
    versions: {
      en: "QWERTY, with £",
      fr: "QWERTY, with £, French on the case",
      de: "Schneider's, QWERTY with £"
    },
    displays: ["ctm644", "gt65", "kv1400"],
    cannotStandBefore: { fr: ["kv1400"] },
    modulator: "mp2",
    beside: ["crc1001"],
    chosenAtFirst: []
  },
  // Released on 13 June 1985, with "128 KB RAM and an internal 3-inch floppy disk drive" [C]: https://en.wikipedia.org/wiki/Amstrad_CPC. Amstrad's own "3 inch compact floppy disc" [A], CPC6128 User Instructions, ch. 1: https://archive.org/details/amstrad-cpc-6128-user-manual
  // It takes 12 V from the monitor, its lead going "into the socket at the front of the monitor" [A], ibid., Foundation Course ch. 1 p. 2, a D.C. jack the CTM644 has, part 170844 [A], CPC6128 Service Manual p. 26: https://archive.org/details/amstrad-cpc-6128-micro-computer-ctm-644-color-monitor-gt-65-green-monitor-service-manual. The GT64 is the GT65 without that socket, which is "for the CPC664/CPC6128's disk drive", and once those came the GT64's stock sold out and only the GT65 was sold [C]: https://www.cpcwiki.eu/index.php/GT64/GT65. So the 6128 stands before the GT65, which its manual names. A cassette unit joins it by Amsoft's CL1 lead "or any other equivalent standard cassette-interconnecting lead" [A], ibid., Foundation Course ch. 1 part 2.
  // Before a television it stands through the MP2: "Connect the lead from the back of the computer, which is fitted with a small (12V DC) plug, into the socket at the rear of the MP2" [A], CPC6128 User Instructions, ch. 1 p. 3: https://archive.org/details/amstrad-cpc-6128-user-manual; the French 6128 cannot, its MP-2F giving Péritel, as the 664's entry says.
  {
    name: "cpc6128",
    title: "CPC 6128",
    maker: "Amstrad",
    year: 1985,
    features: ["128 KB of memory", "3-inch disc drive built in"],
    versions: {
      en: "QWERTY, with £",
      fr: "AZERTY",
      de: "Schneider's, QWERTY with £",
      es: "QWERTY, with Ñ"
    },
    displays: ["ctm644", "gt65", "kv1400"],
    cannotStandBefore: { fr: ["kv1400"] },
    modulator: "mp2",
    beside: ["crc1001"],
    chosenAtFirst: []
  },
  // Amstrad's Spectrum, reviewed by Sinclair User in October 1986 [B]: https://oldwww.nvg.ntnu.no/sinclair/computers/zxspectrum/spec_su1086.htm. "RAM 128 Kbytes" and an "Integral Datacorder" [A], Spectrum 128K+2 Technical Specifications, service manual p. 2: https://k1.spdns.de/Vintage/Sinclair/86/ZX%20Spectrum%2B2/Repair/Service%20Manual%20%2B2.pdf
  // Amstrad set it up before "a standard TV set (UHF)" and named no make [A], user manual ch. 1: https://archive.org/download/sinclair-zx-spectrum-plus-2-manual/Sinclair-ZX-Spectrum-Plus-2-Manual.pdf, and its chairman said "the Plus 2 will not include a monitor because of conflict with Amstrad's own-branded CPC 464 and CPC 6128" [B], Sinclair User 52: https://archive.org/details/sinclair-user-magazine-052. So it stands before the television the 48K stands before. Its box held "The power supply unit" and "The aerial lead" [A], user manual ch. 1, and the supply stands beside it whatever else is chosen. "We recommend that you use the Sinclair SJS1 joystick(s) with the +2" [A], user manual ch. 10, sold "as an option with the machine" [B], CRASH 33: https://www.crashonline.org.uk/33/news.htm
  // Spain's +2 had "all labels on the case and on the keyboard that previously were written in English … now in Spanish" [D]: https://www.sinclaircollection.site/?page_id=6303. France's "didn't have a RF modulator, only RGB", "did come with a RGB to SCART cable", and kept "the English +2" keyboard [D], https://www.sinclaircollection.site/?page_id=5918, and Amstrad France asked for "un téléviseur (UHF, comportant une prise péritel)", naming no make [A], its manual read on a photograph: https://www.sinclaircollection.site/wp-content/uploads/2023/04/20230408_111042.jpg. So it cannot stand before the KV-1400, whose one input is "a 75 Ω aerial socket" [A]: https://www.manualslib.com/manual/3463898/Sony-Trinitron-Kv-1400e.html?page=2.
  // No French source pairs a display of any make with the +2; the likeliest was a family's own Péritel television, which no source names. The desk stands it before Philips's CM8833, whose Euroconnector takes that lead, a choice; and the British and Spanish +2s before it too, at the reader's choice, for "The +2 can use a monochrome or colour VDU monitor instead of (or in addition to) a TV" [A], user manual ch. 10, with a lead bought for it: Philips sold colour monitors with a +2 lead in Britain, "PHILIPS COLOUR MONITOR INC+3/+2 LEAD" [B], Sinclair User 77, https://archive.org/download/sinclair-user-magazine-077/page/n75.jpg, and a Péritel one in France, "Moniteur Philips (14' Couleur Hte Définition + Péritel)" [B], Science et Vie Micro 37, https://archive.org/download/science-et-vie-micro-037/SVM%20037_djvu.txt. The CM8833's label carries an approval of 1986, "Zulassung NDS 601/86 RÖ" [E], https://novahollandia.nl/?p=4103; when it reached the shops is not found.
  {
    name: "spectrumplus2",
    title: "ZX Spectrum +2",
    maker: "Amstrad",
    year: 1986,
    features: ["128 KB of memory", "Datacorder built in"],
    versions: {
      en: "QWERTY, with £",
      es: "QWERTY, with Ñ",
      fr: "QWERTY, with £, French on the case"
    },
    displays: ["kv1400", "cm8833"],
    cannotStandBefore: { fr: ["kv1400"] },
    beside: ["sjs1"],
    alongside: ["adaptor172068"],
    chosenAtFirst: []
  }
]

export default COMPUTERS
