# Cloudbinding

A second test of the daily process, made with the theme for Genuary 2027, day 15: "Pixel sorting." It is published, but not listed in the gallery.

An ikat cloth melts and mends. Every column of pixels is one thread, and pixels move only by swapping places along it. In the melted places they sort themselves into the order of the dyes. Everywhere else they sort themselves back into the pattern. Tap the cloth to melt it, or tap a melted place to mend it.

![Preview](preview.png)

## Ideas behind it

- **Mathematics:** odd-even transposition sort. Odd pairs of neighbours compare, then even pairs, over and over. A thread of n pixels is always sorted after n passes.
- **Design tradition:** Central Asian ikat, or abrbandi, "cloud binding". Bundles of lengthwise threads are bound and dyed before weaving, the pattern mirrors itself along them, and its edges blur. The motifs are original, built around the ram's horns of older cloths. Sources: [Asian Art Newspaper](https://asianartnewspaper.com/central-asian-ikats/) and the [George Washington University Museum](https://collectionstories.museum.gwu.edu/?p=2510).

## Rules and chance

The rules, the places where chance enters and the values of the piece are all in the sketch's "Controls and rules" panel. Their text is in `sketch.js`, in the call to `Piece.setup()`.

Every value comes from the recorded seed, palette, settings, canvas size, frame and taps. Pixels are whole numbers, and sorting only compares and swaps them.

## Preview values

Seed 1503, Dye Bath, fineness 200, 4 melted places, 2 passes, 800 × 800 at pixel density 1, frame 820, no taps, version 1.
