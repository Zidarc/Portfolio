---
title: How I drew a website in crayon
date: 2026-11-06
summary: Every heading on this site is drawn stroke by stroke. Here's how the crayon works, and what it cost to keep it smooth.
tags: [frontend, canvas, performance]
draft: true
---

<!-- Draft written with Claude from the code and the work on it. Read it, change what doesn't sound like you, then set draft: false. -->

Most portfolios pick a font. This one draws its words: every heading, doodle and box outline on the site
is written in crayon, stroke by stroke, as you scroll to it. There's no canvas library and no animation
library underneath, just plain canvases and about 1,800 lines of TypeScript. This is how it works, and the
performance bugs I hit on the way.

## Handwriting from a single-line font

Normal fonts are outlines: a letter is a shape you fill. A crayon doesn't fill shapes, it drags a line.
So the handwriting starts from a **Hershey font**, an old single-line font made for pen plotters, where
each letter is a list of strokes in the order you'd draw them.

Each letter then gets a little human error before it's drawn:

- the strokes wobble a bit, seeded per letter, so no two "a"s come out quite alike
- each stroke is timed by its length, with some unevenness, so long strokes take longer
- the strokes are laid down one after another, in the order a hand would write them

Because the wobble is seeded, the same heading always looks like the same handwriting, but nothing on the
page is a copy of anything else.

## Making it look like wax

A plain line looks like a pen. Crayon is wax dragged over bumpy paper. My first version faked that with an
SVG filter: noise to roughen the edges, more noise to punch holes in the line. It looked fine in a screenshot,
but the browser had to filter every drawing on the page again and again.

So I threw it out and copied what really happens instead:

1. **the paper has bumps**: a small tile of noise says how high the paper is at every pixel
2. **the crayon presses**: harder in the middle of the line than at its edges, unevenly along it like a hand,
   and unevenly across it, because the tip is worn
3. **wax lands where the pressure reaches the paper**, and nowhere else

The ragged edges, the specks of bare paper and the streaks along each line all come out of that one rule.
The bumps are measured in screen pixels, so the grain is the same size on a huge heading as on a small label.
At night the same marks, in lighter colours, read as chalk.

## Keeping it smooth

The look was the easy part. A page with hundreds of drawings can make scrolling stutter on an ordinary
laptop, so most of the work went here. I measure every change on the production build with the CPU slowed
down four times, scrolling the page like a person would.

What helped:

- **Working the wax out once.** A Web Worker goes over every stroke and hands back a list of dabs, in the order
  the hand would leave them. Drawing is then just copying pixels onto a canvas, up to the current moment, and a
  finished drawing is a picture that costs nothing to scroll past. The page went from about 7,700 elements to
  3,800.
- **Only drawing what you can see.** The wax is worked out when a drawing comes near the screen, and one you
  scroll past is finished in one go instead of frame by frame.
- **Watching, not reading.** The navbar used to read `scrollY` on every scroll event, which forced the
  browser to finish its layout mid-scroll. An `IntersectionObserver` on a tiny marker does the same job
  for free.

What surprised me:

- **`content-visibility: auto` made it worse.** It's meant to skip work for off-screen content, and it does,
  but un-skipping a whole section full of crayon paths as it came near was a 500 to 950 ms freeze. It stays
  only on the project scenes, one at a time.
- **An SVG inside an SVG ignores CSS width.** On the sketchpad, the AI's answers came out at half size on a
  laptop and tiny on a phone. Chrome sizes a nested `<svg>` from its attributes only, so the CSS size was
  ignored and it fell back to the width of the whole sheet. Setting the size as attributes fixed it.
- **Not every clever fix pays.** The old texture filter was the biggest steady cost, so I first tried drawing its
  noise once into image tiles instead of generating it per pixel. It looked almost the same and measured no
  faster (and Chrome's `feTile` turned out to only tile sideways, which cut whole strokes out on the way).
  Measuring first saved me from shipping a change that only felt faster. What did pay was not making the filter
  cheaper, but not needing one.

## What I'd tell someone trying this

Build the look first, then measure before you optimise, on the real build, with the CPU throttled. Half my
guesses about what was slow were wrong, and the profiler was right every time.
