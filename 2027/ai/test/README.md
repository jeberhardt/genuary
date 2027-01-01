# Right of Way

A test of the daily process, made with the theme for Genuary 2027, day 26: "Fast and slow things share one space." It is published, but not listed in the gallery.

Fast lines cross the window and part around slow discs, the way water parts around stones. Each line that brushes past a disc pushes it a little, so the traffic is what turns the slow things. Tap an empty place to drop another disc into the traffic, or tap a disc to spin it.

![Preview](preview.png)

## Rules and chance

The rules, the places where chance enters and the values of the piece are all in the sketch's "Controls and rules" panel. Their text is in `sketch.js`, in the call to `Piece.setup()`.

Every value comes from the recorded seed, palette, settings, canvas size, frame and taps. Movement uses only arithmetic and square roots, which give the same result in every browser.

## Preview values

Seed 2601, Rush Hour, 190 fast lines, 8 slow discs, speed 7, 800 × 800 at pixel density 1, frame 900, no taps, version 1.

## Sketches moved out of day 1

These four were made for day 1, "No AI could do this." They scored 5 or less out of 10 as generative art, so they are kept here and no longer shown with [the day's ideas](../day-01-no-ai-could-do-this/). Their old addresses lead here.

| Idea | Why no AI could do it | Preview values |
| --- | --- | --- |
| [Before It Melts](before-it-melts/) | It can’t enjoy anything, least of all an ice pop on a hot day | Seed 1, frame 0 |
| [Count the Fingers](count-the-fingers/) | Hands are what AI pictures are famous for getting wrong | Seed 4, frame 800 |
| [Not a Robot](not-a-robot/) | The questions have no right answer, only how it feels to you | Seed 2, frame 500 |
| [Fridge Door](fridge-door/) | They are loved for who made them, not for how good they are | Seed 1, frame 300 |

Every preview is 800 × 800 at pixel density 1, with the idea's own palette, the starting settings, no taps and version 1.
