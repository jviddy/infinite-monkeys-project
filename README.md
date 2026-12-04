# Infinite Monkey's Painting Project

**Every possible image. One pixel at a time.**

[Visit the live installation](https://vidamour.com/projects/infinite-monkeys/)

Inspired by the infinite monkey theorem, this digital art installation counts
through every possible arrangement of sixteen colours on a 600 × 400 pixel canvas.
Most images look like noise. Every picture that fits those constraints has its
own place in the sequence.

This is the standalone, client-side edition of the project by Jamie Vidamour.
It uses plain HTML, CSS and JavaScript, with no dependencies or build step.

## Run locally

With Node.js 22 or newer installed:

```sh
git clone https://github.com/jviddy/infinite-monkeys-project.git
cd infinite-monkeys-project
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). No `npm install` is needed.
The included server only serves static files; all image and timeline calculations
run in the visitor’s browser. Open the project through a local server, since
JavaScript modules may not load correctly from a `file://` URL.

Any static host can serve these files. Preserve their relative paths. There are
no API keys, databases, background workers or external runtime services.

## Explore

The white-framed painting appears first, followed by the title. One expansion
arrow reveals all timeline tools, statistics, image lookup, project notes and
navigation together. Deep links to image lookup open that same panel.

- **Active view** zooms into the pixels reached so far; **Full view** shows the
  complete canvas. Pixel edges stay crisp and colour changes fade smoothly.
- Scrub the logarithmic timeline to sample varied images. Playback automatically
  continues from the chosen moment at 1×, 10×, 100× or 1,000× speed.
- **Return to live** restores the current real-world moment.
- **Explore a full image** jumps to a moment when every pixel has been reached.
- Enter a date, an extremely distant year or an exact image number.
- Copy a link to an image, or download the exact 600 × 400 PNG.
- Upload a picture to fit or crop it to the canvas and reduce it to sixteen
  colours. The browser calculates when that converted image first appears.
  Download its converted PNG and a text record with the full image number and
  UTC date. Uploaded files stay in the browser.

## How the timeline works

Launch is fixed at **2 December 2026, 00:00:00 UTC**. At 30 images per second:

```text
image number = floor(elapsed milliseconds × 30 / 1,000)
```

The project progresses even when nobody visits: each browser computes its place
from its clock. The explorer covers the first complete cycle, with zero-indexed
image numbers from 0 through 16^240000 − 1.

Each pixel is a base-16 digit, ordered in an outward spiral from (299, 199), using
(0, 0) for the top-left corner. Zero remains black. A deterministic shuffle of the
other fifteen colours is seeded by higher-order digits. For a fixed prefix the
shuffle is a permutation, so every image has exactly one counter value. The
reverse mapping makes uploaded-image appearance calculations possible.

All counter arithmetic uses BigInt. Incremental decoding and cached prefix
hashes keep the large canvas practical. Scientific notation and the slider are
approximate presentations of exact counter values. The slider deterministically
fills lower-order digits to sample varied images rather than sparse lines.

The display uses a 300 ms exponential fade. Intermediate display colours are
part of that transition; downloads always contain the exact palette image.
Extremely large years are shown compactly; downloaded appearance records retain
the full year and image number. The UTC timestamp is rounded up to the first whole
millisecond of its frame; the exact elapsed frame time is image number / 30 seconds.

Small shared images use `?image=`, timeline samples use `?sample=`, and large exact
images use a `#image=` hexadecimal fragment. Fragments are not sent to the host.

**Changing the launch, dimensions, palette, spiral or shuffle changes the
image-to-time mapping.** Keep them fixed if preserving existing links and
predictions matters.

## Source map

| File | Purpose |
| --- | --- |
| `index.html` | Installation, introduction, controls and explanation |
| `styles.css` | Responsive layout and visual styling |
| `src/engine.js` | Palette, spiral, bijection, timeline and calendar arithmetic |
| `src/app.js` | Canvas rendering, controls, uploads, downloads and image links |
| `src/transitions.js` | Refresh-rate-independent colour fades |
| `tests/` | Algorithm, calendar, sampling and transition tests |
| `scripts/serve.js` | Dependency-free local static server |

## Tests

```sh
npm test
```

The fifteen tests include exhaustive enumeration of a reduced 65,536-image
counter, full-size round trips, palette uniqueness, spiral coverage, active zoom
bounds, UTC timing, enormous Gregorian years, filled timeline samples and smooth
transitions. GitHub Actions runs the suite on pushes and pull requests.
