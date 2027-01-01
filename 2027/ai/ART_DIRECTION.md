# Artistic direction: Genuary 2027

James's direction for the p5.js sketches in `2027/ai`, one for each [Genuary theme](https://genuary.art/themes). Read this file before making a sketch. Edit it at any time, and later sketches will follow the new version.

Each section states the direction first. Points under "In practice" are Claude's suggestions for carrying it out, and are open to change.

## Start with a rule

Every sketch starts with a rule, or a set of rules, that determines the design. The sketches should be truly generative art: the rules create the visuals, rather than varying a scene that was drawn by hand. This applies to sketches made after the first 15 for day 1, which stay as they are.

"Nobody Drew That" is the example to follow, because a clear set of rules creates its visuals. The "feel like Tuesday" images in "Not a Robot" are the example to avoid, because no clear rule decides which ones appear.

In practice:

- Write the rules in a few plain sentences before writing any code or choosing how the piece will look.
- Ask what makes the picture. If it is mostly shapes placed or drawn by hand, with chance only changing their colour, size or order, drop the idea or find a stronger rule.
- Every choice the viewer can see should trace back to a rule or a recorded random value. Avoid made-up scores or labels that stand in for a rule.
- Simple rules with results that are hard to predict are better than many special cases.

## Six tests for generative art

Check every future sketch against these six tests.

1. **Rules:** can you state them in a sentence or two?
2. **Autonomy:** does the system decide the picture, or only vary one that was drawn by hand?
3. **Emergence:** does something appear that nobody specified?
4. **Order and disorder:** is it neither plain repetition nor noise?
5. **Range:** do ten runs give ten distinct pictures, all good?
6. **Necessity:** if you removed the rule, would the piece fall apart?

Claude put these tests together from several sources, so they shouldn't be credited to any one artist:

- [Stephen Boyd](https://www.sspboyd.ca/about), on rules with parameters defined by the artist, and on handing control to a system.
- [Philip Galanter's essay](https://www.mat.ucsb.edu/~g.legrady/academic/courses/21s255/r/galanter.pdf), on systems with "some degree of autonomy" and on mixing order and disorder.
- [Tyler Hobbs on long-form generative art](https://www.tylerxhobbs.com/words/the-rise-of-long-form-generative-art), on judging the whole run of outputs rather than only the best one.

In practice:

- Use tests 1, 2 and 6 on the idea before writing code, and tests 3, 4 and 5 on the running sketch.
- For the range test, look at ten different seeds side by side, without picking the best ones.
- If a sketch fails a test, strengthen the rule or change the idea. If it still fails, say which test and why when presenting the sketch.

## The three rules

Every sketch follows these rules.

1. **Rules.** The artist writes a clear, deterministic set of instructions or code.
2. **Randomness (recorded).** Chance is introduced deliberately at chosen points in the system and tracked.
3. **Repeatable with fidelity.** Running the exact same rules and recorded randomness will consistently reproduce the output.

In practice:

- Draw all chance from a recorded seed, using `randomSeed()` and `noiseSeed()`. Don't use `Math.random()` or any other unrecorded source.
- Name each point where chance enters, and say what it decides.
- Drive animation from the frame count, not the clock, so that a given frame is always the same.
- Treat everything else that changes the output as a recorded value too: palette, control settings, canvas size and pixel density.
- Viewer interaction is also an input. If it changes the piece, record it (what happened, and on which frame) so that it can be replayed.
- Pin the p5.js version, because a different version could change the output.
- Check the third rule before finishing: run the sketch twice with the same values and compare the same frame.

## Interpreting the theme

When creating a sketch, look for ways the theme can be interpreted differently.

In practice:

- Write down several readings of the theme before choosing one, such as literal, metaphorical, historical, personal or contrary.
- Don't settle for the first or most obvious reading unless it is still the strongest after comparing.
- When a day has more than one sketch, give each a different reading, not just a different look.

## Mathematical concepts

Sketches use mathematical concepts where possible.

These are examples of the right kind of concept, each with a theme it could drive. They are not a fixed list or an assignment, and other concepts are welcome.

| Concept | What it does | Possible theme |
| --- | --- | --- |
| Poisson disk sampling | Random dots that never sit closer than a set distance, so they look natural but even | Pointillism |
| Voronoi diagrams | Splits space by nearest point, which creates neighbourhood-like blocks | City map |
| Reaction-diffusion | Two simulated chemicals spread and react, forming spots and stripes | Let nature finish it |
| Hilbert curve | One unbroken path that visits every cell of a grid without crossing itself | Single line |
| Prime numbers | Arranged in a spiral, primes line up along unexpected diagonals | A pattern with a secret |
| Penrose tiling | Two shapes that cover an endless plane without the pattern ever repeating exactly | Infinite scroll |
| Minimum spanning trees | The shortest set of direct links that connects every town | Road network |
| Gyroid | An endlessly curving surface whose cross-sections shift as you move through it | A slice of 3D |
| Wallpaper groups | The 17 possible symmetries of a repeating flat pattern | Airport carpets |
| Fourier series | Spinning circles added together to draw almost any shape | Moving lines |

In practice:

- Choose a concept that suits the day's theme and let it drive the piece, rather than adding it as decoration.
- Name the concept in the rules shown to the viewer, and explain in plain language what it does in the piece.
- Vary the concepts across the month.

## Design patterns from around the world

Sketches also incorporate well-documented design patterns from around the world, where applicable. Each sketch that uses one names the tradition it draws on and where it comes from, and avoids copying sacred or restricted designs.

These are examples, not a fixed list, and other patterns are welcome.

| Pattern | Origin | What it is | Possible link |
| --- | --- | --- | --- |
| Girih | Iran and Central Asia | Interlaced stars and polygons | Some late examples come close to Penrose tiling |
| Zellij | Morocco | Hand-cut tile mosaics | Star symmetry |
| Seigaiha | Japan | Overlapping arcs that form waves | Moving lines |
| Kolam | Tamil Nadu, India | Looping lines drawn around a grid of dots, often in one stroke | Single line |
| Kente | Ghana | Narrow woven strips joined into shifting colour blocks | Often compared to the rhythms of West African music |
| Kuba cloth | DR Congo | Geometric textiles whose patterns break and change direction partway through | Broken symmetry |
| Celtic knotwork | Ireland and Britain | Over-and-under weaving | Knot theory |
| Ice-ray lattice | China | Window frames that look like cracked ice | Splitting shapes again and again |
| Batik parang | Java, Indonesia | Diagonal bands of repeating, interlocking curves | Repeating bands |
| Tocapu | Inca, Andes | Grids of small geometric squares whose meaning is still debated | A pattern with a secret |

In practice:

- Use a pattern when it suits the day's theme or its mathematical concept. Not every sketch needs one.
- Check how the pattern is built against a reliable source, and follow its real construction rather than an approximation of its look. Link the source in the rules shown to the viewer.
- Check for restrictions even on the examples above. Some parang designs, for instance, were once reserved for Javanese royalty. If in doubt, make an original design that follows the construction, or choose another pattern.

## Music theory

Sketches can draw on music theory where it suits the theme, even though no music is played. Name the musical idea in the sketch's rules.

These are examples, not a fixed list.

| Musical idea | How it can be seen |
| --- | --- |
| Harmony as ratio | An octave is 2:1 and a fifth is 3:2. Two motions in those ratios trace clean loops, and dissonant ratios make tangled ones |
| Polyrhythm as motion | 3 against 4 becomes shapes that drift apart and meet again on a shared beat |
| Euclidean rhythms as spacing | Spreading 5 beats evenly over 8 steps gives a rhythm found in music worldwide, and also works for placing dots, tiles or gaps |
| Circle of fifths as colour | Neighbouring keys get related colours, and a key change shifts the whole piece |
| Counterpoint as layers | One shape's path returns delayed, flipped or stretched, like the voices in a fugue |
| Tension and release as pacing | A piece builds toward instability, then resolves, as a cadence does |
| Musical form as structure | ABA, rondo, or theme and variations decides how an animation unfolds |

In practice:

- Count beats in frames, so that rhythm stays repeatable.
- When keys are mapped to colour, take the colours from the selected palette, so that the palette selector still works.
- A sketch doesn't need to draw on every source in this file at once. Combine them only when they strengthen each other.

## Other sources of pattern

Sketches can also draw on patterns from other fields. These are examples, not a fixed list.

| Field | Examples |
| --- | --- |
| Physics | Chladni figures (sand patterns on a vibrating plate), wave interference and moiré, magnetic field lines, pendulum waves |
| Nature | Sunflower spirals, starling flocks, branching rivers and lightning, cracked mud |
| Sports | Passing networks in soccer, basketball shot charts, curling stone paths, climbing routes, juggling patterns (which have their own number notation) |
| Photography | Long-exposure light trails, multiple exposure, Muybridge-style motion sequences, bokeh, halftone dots |
| Design | Swiss grids, Bauhaus shapes, Op Art, isometric drawing, Truchet tiles |
| Dance and movement | Labanotation (a written score for dance), crowd flow, ballroom step diagrams |
| Maps and sky | Contour lines, star trails, planetary orbits, tide charts |
| Textiles and craft | Weaving drafts, knitting charts, origami crease patterns |
| Games and computing | Knight's tours in chess, mazes, cellular automata like the Game of Life |
| Language and signals | Morse code, Braille, barcodes, sound spectrograms |

## Room for discovery

When making each sketch, leave room to find an interesting new pattern or idea that isn't on any list in this file.

In practice:

- Before settling on an idea, look for at least one that isn't listed here, and use it if it suits the theme better.
- Say where the idea came from in the rules shown to the viewer.

## Across the month

The 31 sketches share a thread, with varied results. The palettes, the grain and the control panel stay constant, and each day has a different idea and technique.

In practice:

- Look at the earlier sketches first, so that the new one doesn't repeat an idea or technique.
- Reuse the same grain and control panel instead of making new ones each day.

## Overall look

Lean toward geometric with texture: clear structure, softened by grain and hand-made imperfection.

In practice:

- Grain and imperfection are chance too, so draw them from the recorded seed like everything else.

## Canvas and full screen

- The canvas fills the whole browser window.
- Pressing **F** on the keyboard makes the browser full screen.

In practice:

- The control panel, rules and values sit over the canvas, so they don't shrink it.
- Pressing F again leaves full screen. Ignore F while the viewer is typing in a field.
- Window sizes differ between viewers, so the canvas size and pixel density are recorded values. The same values at the same size must give the same piece.
- When the window is resized or goes full screen, record the new size and redraw at that size with the same seed, settings and recorded interactions, returning to the same frame. The composition may shift to fit, which is expected because the size has changed.
- Record pointer positions as fractions of the canvas, so that interactions still line up at a new size.
- Save the size that was showing when the viewer saved. Open a saved piece by drawing it at that saved size and pixel density, then scale the finished image to fit the window without cropping or stretching. Fill any space around it with the palette's background colour. Resizing the window then changes only the scale, not the piece.

## What the viewer sees

- **Text on each sketch's page** explains how the sketch represents that day's theme.
- **The rules** are documented somewhere the viewer can read them.
- **The values used to create the piece** are visible on each piece.

In practice:

- Name the theme, then explain the link in a few plain sentences that make sense without knowing the code. Describe what the viewer can actually see.
- Write the rules in plain language, including where chance enters, and make them reachable from the piece itself.
- Show the current values, such as the seed, palette and settings, and update them when they change. Together they should be enough to reproduce the piece.

## Saving a piece

The viewer can save a piece, and it is stored in Sanity. Anyone can save, without an account, and saved pieces are public right away. They go in a new Sanity project made for Genuary, separate from James's other content.

In practice:

- Save the full set of recorded values, including the palette, along with the sketch's day and version, so that a saved piece can be reproduced.
- Send saves through a small server function on Vercel that holds the Sanity write token. Never put the token in sketch code, because viewers could read it.
- Expect some spam, because saving is open to everyone. Have the server function check and limit what it accepts.

## Hosting

The sketches are published as a Vercel project at https://genuary.eberhardt.ca.

## Control panel and palettes

- Every sketch has a control panel that lets the viewer select the palette.
- The panel offers a shared set of palettes, the same in every sketch, plus one made for that day's theme.

The shared palettes, in order:

| Palette | Colours |
| --- | --- |
| Riso | `#F4EFE3` `#FF5A4F` `#FFC629` `#1F6FD6` `#1E1F2B` |
| Clay | `#EFE2D0` `#D9A066` `#B5533C` `#7A8B6F` `#3B2A26` |
| Tide | `#E6EFEC` `#8CC5BE` `#2F7F86` `#F08A6B` `#12324A` |
| Night Market | `#15122B` `#5B3FA8` `#E8478B` `#FFB347` `#5FE0C8` |
| Ink | `#F7F5F0` `#C9C5BC` `#77746D` `#D6372B` `#171615` |

In practice:

- Use these exact colours, and give the daily palette five colours too, so that any palette works in any sketch.
- Changing the palette recolours the piece without changing its seed.

## Behaviour

Whatever fits the theme, leaning toward animated and interactive.
