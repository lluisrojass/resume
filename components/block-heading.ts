// Six rows of terminal blocks. Each pair of rows forms one line of
// full and half blocks (█ ▀ ▄). A blank column separates letters.
const letters: Record<string, string[]> = {
  I: ["██████","  ██  ","  ██  ","  ██  ","  ██  ","██████"],
  B: ["█████ ","██  ██","█████ ","██  ██","██  ██","█████ "],
  M: ["██  ██","██████","██████","██  ██","██  ██","██  ██"],
  P: ["█████ ","██  ██","██  ██","█████ ","██    ","██    "],
  U: ["██  ██","██  ██","██  ██","██  ██","██  ██"," ████ "],
  L: ["██    ","██    ","██    ","██    ","██    ","██████"],
  C: [" █████","██    ","██    ","██    ","██    "," █████"],
  S: [" █████","██    "," ████ ","    ██","    ██","█████ "],
  A: [" ████ ","██  ██","██  ██","██████","██  ██","██  ██"],
  E: ["██████","██    ","█████ ","██    ","██    ","██████"],
  N: ["██  ██","███ ██","██████","██ ███","██  ██","██  ██"],
  T: ["██████","  ██  ","  ██  ","  ██  ","  ██  ","  ██  "],
  R: ["█████ ","██  ██","██  ██","█████ ","██ ██ ","██  ██"],
  O: [" ████ ","██  ██","██  ██","██  ██","██  ██"," ████ "],
  J: [" █████","    ██","    ██","    ██","██  ██"," ████ "],
  " ": []
}

export const darkInk = {
  title: "#fff", shadow: "#808895", body: "#ddd", muted: "#ccc",
  bullet: "#eee", outline: "rgba(0,0,0,.75)", liftShadow: "#414055",
  accents: { Email: "#ffbf46", GitHub: "#c397ff", LinkedIn: "#48ceff", "☀": "#ffca61", "☾": "#c397ff" }
}
export const lightInk = {
  title: "#171729", shadow: "#aaaace", body: "#232338", muted: "#42425b",
  bullet: "#353450", outline: "rgba(248,248,252,.82)", liftShadow: "#b1acd8",
  accents: { Email: "#b5500d", GitHub: "#6937bc", LinkedIn: "#0066b2", "☀": "#b5500d", "☾": "#5743af" }
}

export function drawBlockHeading(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, dpr: number, ink: typeof darkInk) {
  const chars = Array.from(text.toUpperCase())
  if (chars.some(char => !letters[char])) return ctx.fillText(text, x, y)
  // Fit the selectable heading and snap the block edges to device pixels.
  const unit = ctx.measureText(text).width / (chars.length * 7)
  const snap = (v: number) => Math.round(v * dpr) / dpr
  const path = new Path2D()
  chars.forEach((char, index) => {
    letters[char].forEach((row, j) => {
      for (const run of row.matchAll(/█+/g)) {
        const left = x + (index * 7 + run.index) * unit
        const top = y + (j - 3) * unit * 1.25
        path.rect(snap(left), snap(top), snap(left + run[0].length * unit) - snap(left),
          snap(top + unit * 1.25) - snap(top))
      }
    })
  })
  ctx.save()
  ctx.translate(snap(unit * .55), snap(unit * .65))
  ctx.fillStyle = ink.shadow
  ctx.fill(path)
  ctx.restore()
  ctx.fill(path)
}

const icons: Record<string, string[]> = {
  "☀": [
    "      ##      ",
    "      ##      ",
    "  ##      ##  ",
    "  ##  ##  ##  ",
    "    ######    ",
    "    ######    ",
    "## ######## ##",
    "## ######## ##",
    "    ######    ",
    "    ######    ",
    "  ##  ##  ##  ",
    "  ##      ##  ",
    "      ##      ",
    "      ##      "
  ],
  "☾": [
    "     ###      ",
    "   ####    #  ",
    "  ####    ### ",
    "  ###      #  ",
    " ####         ",
    " ####         ",
    " ####       # ",
    " #####        ",
    "  #####       ",
    "  #######   ##",
    "   ########## ",
    "    ########  ",
    "      ####    "
  ],
  Email: [
    "##############",
    "##############",
    "###        ###",
    "####      ####",
    "## ##    ## ##",
    "##  ##  ##  ##",
    "##   ####   ##",
    "##          ##",
    "##############",
    "##############"
  ],
  GitHub: [
    "  #        #  ",
    "  ###    ###  ",
    "  ##########  ",
    " ############ ",
    "##############",
    "##############",
    "##############",
    " ############ ",
    "  ##########  ",
    "     ####     ",
    "##  ######    ",
    " #### ####    ",
    "    ######    ",
    "    ######    "
  ],
  LinkedIn: [
    " ###          ",
    " ###          ",
    " ###          ",
    "              ",
    " ### ### ###  ",
    " ### ######## ",
    " ### ######## ",
    " ### ###  ### ",
    " ### ###  ### ",
    " ### ###  ### ",
    " ### ###  ### ",
    " ### ###  ### ",
    " ### ###  ### "
  ]
}

export function drawIcon(ctx: CanvasRenderingContext2D, label: string, x: number, y: number, lift: number, pulse: number, ink: typeof darkInk) {
  const rows = icons[label]
  const path = new Path2D()
  rows.forEach((row, i) => {
    for (const run of row.matchAll(/#+/g)) {
      path.rect(Math.round(x) + run.index * 2, Math.round(y) - rows.length + i * 2, run[0].length * 2, 2)
    }
  })
  ctx.save()
  if (lift > 0) {
    // Keep the stepped pool of light grounded while the sprite rises.
    ctx.save()
    ctx.translate(Math.round(x) + 14, Math.round(y) + 18)
    ctx.fillStyle = ink.accents[label]
    for (const [width, height, alpha] of [[36, 4, .24], [28, 8, .29], [20, 10, .18], [16, 4, .65]]) {
      ctx.globalAlpha = lift * alpha * pulse
      ctx.fillRect(-width / 2, -height / 2, width, height)
    }
    ctx.restore()
    ctx.translate(0, -Math.round(6 * lift * (2 - lift)))
  }
  ctx.save()
  ctx.translate(1, 2)
  ctx.fillStyle = lift ? ink.liftShadow : ink.shadow
  ctx.fill(path)
  ctx.restore()
  ctx.fillStyle = label === "☀" || label === "☾" ? ink.accents[label] : ink.title
  ctx.fill(path)
  if (lift) {
    ctx.globalAlpha = lift
    ctx.fillStyle = ink.accents[label]
    ctx.fill(path)
  }
  ctx.restore()
}
