---
title: The desk
description: A computer of the 8-bit era set up as its sources say it stood, its display behind it and what stood beside it, drawn in three dimensions and switched on, under an address that names it.
---

A machine in a catalogue is a line of figures, and a machine on a desk is a thing a hand reaches for. The desk sets a computer of the 8-bit era out as its owner did: the monitor or the television behind it, a recorder or a drive beside it, its leads plugged where they went, each part drawn in three dimensions from [figures that say where they came from](figures/index.en.md). Then it switches it on, and what was typed at it then can be typed at it again.

![A CPC 6128 switched on before its CTM644 colour monitor, Ready under the firmware's banner on the glass, and the bar of the desk's controls beneath it](switched-on@2x.webp)

It stands at [desk.colophon-project.com](https://desk.colophon-project.com/). The machine it runs is the [emulator](https://github.com/tulinmola/colophon-emulator)'s, compiled for the page.

## Setting a desk up

The line-up stands the computers in the order they came out.

![The line-up: the computers in the order they came out, each with its maker and its year](line-up@2x.webp)

Choosing one sets it up: the version it is lettered as, by the language it was sold in, the display it stands before, and what stands beside it. What is offered is what the sources the desk cites set that version up with. Where they name only a kind, as a domestic television or a cassette recorder, a model of that kind stands for it, and where they name nothing, one that would have worked stands as a choice; the file that offers it says which. A pairing that could not have worked is never offered. Switch on stands the desk chosen.

![A CPC 464 being set up: the versions it was sold in, the displays it may stand before, and what may stand beside it](set-up@2x.webp)

## The address

The line-up, each set-up and each desk switched on have an address of their own, so that a desk can be kept, sent and come back to. The line-up is the bare address. A computer being set up is named by its model, `?computer=cpc6128`, and a desk switched on adds the language its version was sold in, where it was sold in more than one, and each piece by the kind it is:

```
?computer=cpc6128&language=es&monitor=ctm644&recorder=crc1001
```

An address naming a desk opens it switched on. One naming a computer the desk does not know leads to the line-up, and one naming no display that version could stand before leads to its set-up. A language the computer was not sold in gives way to the reader's own where the computer was sold in it, and otherwise to the first it was.

## At the desk

Once switched on, the computer has the keys. Each of the reader's keys presses the computer's key in the same place, whatever is printed on either, so a reader at a French keyboard types on a British machine by where the keys stand and not by what they say. Keys looks down on the computer's keyboard, beside a table of its keys that a reader's keyboard calls by other names. Escape held for a second gives the keys back to the page, and a click on the desk gives them to the computer again.

![Keys on a CPC 464: its keyboard seen from above, beside the table of the keys a reader's keyboard calls by other names, from ESC to ENTER](keys@2x.webp)

On a screen that is touched and has no keys of its own, the bar's keyboard lays the computer's keys under the fingers to be tapped, with a pad of the keys a game commonly reads, which a phone turned on its side shows alone.

![A ZX Spectrum 48K on a phone held upright: the foot of the television's glass, the computer, and its keys under the fingers, most with the keywords they give](phone-upright@2x.webp)

![The same phone turned on its side: the glass, and the pad of O, P, Q, A and SPACE alone](phone-turned@2x.webp)

Where a desk reads files, the bar names what holds them, and a disc or a tape goes in from the reader's own files, chosen with Insert or dropped on the desk: a disc as a `.dsk` image, a tape as a `.cdt` or a `.tzx` for an Amstrad and as a `.tzx` or a `.tap` for a Spectrum, each alone or in a `.zip`, which asks which when it holds more than one.

A tape plays while PLAY holds the head on it. A Spectrum's stops where its image marks a stop, as a multiload's does between its parts, and PLAY is let up there to be pressed again. A 664 or a 6128 runs the recorder beside it through its REM socket, F.F. and REW as well as PLAY, so a tape winds there only while the computer runs the motor, as `|TAPE:CAT` does.

Picture holds [the figures the desk guessed](figures/index.en.md#what-is-guessed), the tube's among them, for the reader to turn while watching the glass.

The machine is heard once the reader has pressed something on the page, which is when a browser allows a page to sound. The Set-up link and the switch in the bar ask before they switch the computer off; the browser's Back switches it off without asking.

## The firmware

No firmware is kept at the desk, and none is served from it. The first time a computer is set up, the reader's own browser fetches its firmware from copies the desk names, each at a fixed commit, checks the bytes against the hash they are pinned to before the machine is booted, and keeps them in its own storage where the browser allows it, so that the next time nothing need be fetched. Where each image comes from, the permission it is fetched under and what that permission does not reach are written where the desk fetches them, in [`src/js/emulator/firmware.js`](https://github.com/tulinmola/colophon-desk/blob/main/src/js/emulator/firmware.js).

No software is kept either: what goes into a drive, a datacorder or a recorder is the reader's own, and nothing of it leaves the browser.
