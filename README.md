# Résumé

A single-page Next.js site using the App Router and plain CSS.

Use Node.js 22 or 24. Run `npm ci`, then `npm run dev` and visit
http://localhost:3000.

Edit work history in `components/resume.ts`.
Edit the page title in `app/layout.js`. Styles live in `app/globals.css`.

Run `npm run build` and publish the contents of `out/` at the root
of a static web host.

## Visual baseline

The résumé uses a shared WebGL canvas for the ASCII grid, rotating logos and
JetBrains Mono text. The logos scroll with their entries. The HTML transcript
provides selectable text and links. WebGL 2 is required for the graphics.

The résumé follows the system color scheme, including changes while the page
is open. The sun or moon beside the contact links overrides that default
and saves the choice in this browser. Open `/?theme=light` or
`/?theme=dark` to preview a specific palette without changing the saved
choice. The experiments page keeps its original dark background.

The header portrait shares the canvas and scrolls with the introduction.
`public/portrait.png` contains 288 transparent 90×90 frames in 18 columns
and 16 rows. The head holds a 6° tilt through a continuous 12-second spin.
Reduced motion keeps the first frame still.

The [Publicis Sapient header SVG](https://www.publicissapient.com/about)
is stored in `public/publicis-sapient.svg`.

## ASCII experiments

Open `/experiments/` for the rotating IBM mark. The model extrudes [the Wikimedia SVG](https://upload.wikimedia.org/wikipedia/commons/5/51/IBM_logo.svg) in `public/IBM.svg` and turns once every 10.8 seconds. Reduced motion stops rotation.

On the experiments page, drag horizontally to orbit. Scroll past 20% of the viewport height to send a blue wave across the grid. Scroll back to reverse it. Reduced motion skips the animation.
