# Right of Way

A test of the daily process, made with the theme for Genuary 2027, day 26: "Fast and slow things share one space." It is published, but not listed in the gallery.

Fast lines cross the window and part around slow discs, the way water parts around stones. Each line that brushes past a disc pushes it a little, so the traffic is what turns the slow things. Tap an empty place to drop another disc into the traffic, or tap a disc to spin it.

![Preview](preview.png)

## Rules and chance

The rules, the places where chance enters and the values of the piece are all in the sketch's "Controls and rules" panel. Their text is in `sketch.js`, in the call to `Piece.setup()`.

Every value comes from the recorded seed, palette, settings, canvas size, frame and taps. Movement uses only arithmetic and square roots, which give the same result in every browser.

## Preview values

Seed 2601, Rush Hour, 190 fast lines, 8 slow discs, speed 7, 800 × 800 at pixel density 1, frame 900, no taps, version 1.
