---
title: The figures
description: Where each figure the desk is drawn from came from, how its source is graded, what stands where two sources disagree, and what the desk says it guessed.
order: 1
---

A drawing of a machine is a claim about it, and a claim is worth what its evidence is worth. Every figure the desk is built from says where it came from, at the line that uses it, so that whoever doubts a width or a colour can follow it back to the page, the photograph or the arithmetic it rests on.

## The grades

Each figure carries the grade of its source.

| Grade | Its source                                                                        |
| ----- | --------------------------------------------------------------------------------- |
| [M]   | Measured here, on a real unit.                                                    |
| [A]   | Amstrad's or a maker's own document: a service manual, a manual, a datasheet.     |
| [B]   | A museum's record, or a review or a publication of the time.                      |
| [C]   | A community reference.                                                            |
| [D]   | A community measurement, or a part made to fit the machine.                       |
| [E]   | Derived here, from photographs or from arithmetic, with the derivation beside it. |

Where sources disagree, the measurement taken on a real unit stands, and the disagreement is kept beside it rather than settled out of sight. Where no unit has been measured, the figure says which source it took, and the disagreement stands beside it until one is.

A model someone else made of the same machine is a witness and never a part: nothing is copied from one. The manuals, photographs and firmware the figures were read from are other people's, and none of them is kept with the desk.

## Where they are written

Each model is built by a file of its own in [`tools/models/`](https://github.com/tulinmola/colophon-desk/tree/main/tools/models), cut in the terms of its own parts from named constants, each cited where it stands; a better measurement changes a number and not the code. The page's own figures, the tube's among them, are cited in the modules that use them. The [Sources](https://github.com/tulinmola/colophon-desk#sources) of the desk's README are the same citations seen from the other side: each source once, and what it gives the desk.

## What is guessed

Where no figure exists the part is drawn anyway, and says so: a dead flat screen is further from the machine than a tube whose figures are provisional. A guess is called a guess, in plain words, in the file that holds it, and wears no grade it did not earn. A number turned until it pleased the eye is a guess however finely it was measured afterwards.

The guesses the running desk's look rests on are not hidden in the code: they stand under Picture, on the glass, for the reader to turn while watching what they shape. Most of them are the tube's own, and what evidence could ever settle those is not yet known.

![Picture open beside the glass of a CPC 664's GT65 green monitor: the picture's width, height and place, and the tube's scanlines, spread and glow, each a figure to turn](picture@2x.webp)
