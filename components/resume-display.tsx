import { darkInk, lightInk, drawBlockHeading, drawIcon } from "./block-heading"
import { Portrait } from "./portrait"
import { Hud, OrthographicCamera } from "@react-three/drei"
import { useThree } from "@react-three/fiber"
import { Suspense, useLayoutEffect, useMemo } from "react"
import { CanvasTexture, PerspectiveCamera, SRGBColorSpace } from "three"

export function ResumeDisplay({ lightMode }: { lightMode: boolean }) {
  const { camera, size: { width: w, height: h }, viewport: { dpr } } = useThree()
  const texture = useMemo(() => {
    const map = new CanvasTexture(document.createElement("canvas"))
    map.colorSpace = SRGBColorSpace
    map.generateMipmaps = false
    return map
  }, [w, h, dpr])

  useLayoutEffect(() => () => texture.dispose(), [texture])
  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return
    const viewHeight = 2 * 5 * Math.tan(camera.fov * Math.PI / 360)
    const slot = document.getElementById("ibm-slot")!
    const page = document.querySelector<HTMLElement>(".transcript")!
    function anchor() {
      const rect = slot.getBoundingClientRect()
      camera.zoom = rect.width * viewHeight / (h * 2.9 * .33)
      const x = rect.left + rect.width / 2
      const y = rect.top + rect.height / 2
      camera.setViewOffset(w, h, w / 2 - x, h / 2 - y, w, h)
    }
    const observer = new ResizeObserver(anchor)
    observer.observe(page)
    observer.observe(slot)
    window.addEventListener("scroll", anchor, { passive: true })
    anchor()
    return () => {
      observer.disconnect()
      window.removeEventListener("scroll", anchor)
      camera.clearViewOffset()
    }
  }, [camera, w, h])

  useLayoutEffect(() => {
    const page = document.querySelector<HTMLElement>(".transcript")!
    const surface = texture.image as HTMLCanvasElement
    surface.width = Math.round(w * dpr)
    surface.height = Math.round(h * dpr)
    const ctx = surface.getContext("2d")!
    ctx.scale(dpr, dpr)
    ctx.textBaseline = "middle"
    type Line = { value: string; x: number; y: number; font: string; size: number; tag: string; bullet: boolean }
    const lines: Line[] = []
    const ink = lightMode ? lightInk : darkInk
    const links = Array.from(page.querySelectorAll(".actions a, .actions button"))
    const lifts = new Map<string, number>()
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
    let frame = 0
    let last = 0
    let pulse = 1
    function animate(now: number) {
      frame = 0
      const step = reduced.matches ? 1 : Math.min(1, (now - last) / 125)
      last = now
      const active = links.find(a => a.matches(":hover")) ?? links.find(a => a.matches(":focus-visible"))
      pulse = reduced.matches ? 1 : 1 + 0.18 * Math.sin(now * 2 * Math.PI / 1600)
      if (active && !reduced.matches) frame = requestAnimationFrame(animate)
      for (const link of links) {
        const key = link.textContent!
        const current = lifts.get(key) ?? 0
        const target = link === active ? 1 : 0
        const next = target ? Math.min(1, current + step) : Math.max(0, current - step)
        lifts.set(key, next)
        if (next !== target && !frame) frame = requestAnimationFrame(animate)
      }
      draw()
    }
    function highlight() {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(animate)
    }
    const events = ["pointerenter", "pointerleave", "focus", "blur"]
    reduced.addEventListener("change", highlight)
    for (const link of links) for (const event of events) link.addEventListener(event, highlight)

    // Cache browser line breaks in document coordinates, including wrapped bullets.
    function measure() {
      lines.length = 0
      const range = document.createRange()
      for (const el of page.querySelectorAll("h1,h2,h3,p,a,li,button")) {
        const node = el.firstChild
        if (!node?.textContent) continue
        if (el.tagName === "BUTTON") {
          const rect = el.getBoundingClientRect()
          lines.push({ value: node.textContent, x: rect.left + rect.width / 2 - 14,
            y: rect.top + window.scrollY + rect.height / 2, font: "", size: 28, tag: el.tagName, bullet: false })
          continue
        }
        const style = getComputedStyle(el)
        const font = style.fontWeight + " " + style.fontSize + " " + style.fontFamily
        let line: Line | undefined
        let start = 0
        // Browsers can break a compound at a hyphen or slash. Measure each
        // fragment separately, preserving the original spaces within a line.
        for (const match of node.textContent.matchAll(/[^\s/-]+|[/-]+/g)) {
          range.setStart(node, match.index)
          range.setEnd(node, match.index + match[0].length)
          const rect = range.getBoundingClientRect()
          const y = rect.top + window.scrollY + rect.height / 2
          if (line && Math.abs(line.y - y) < 1) {
            line.value = node.textContent.slice(start, match.index + match[0].length)
          } else {
            start = match.index
            const bullet = !line && el.tagName === "LI"
            line = { value: match[0], x: rect.left, y, font, size: parseFloat(style.fontSize), tag: el.tagName, bullet }
            lines.push(line)
          }
        }
      }
      draw()
      page.dataset.painted = "true"
    }

    function draw() {
      ctx.clearRect(0, 0, w, h)
      ctx.save()
      ctx.translate(0, -window.scrollY)
      for (const { value, x, y, font, size, tag, bullet } of lines) {
        if (tag !== "A" && (y + size < window.scrollY || y - size > window.scrollY + h)) continue
        if (tag === "A" || tag === "BUTTON") {
          drawIcon(ctx, value, x, y, lifts.get(value) ?? 0, pulse, ink)
          continue
        }
        ctx.font = font
        ctx.fillStyle = tag === "LI" ? ink.body : tag === "P" ? ink.muted : ink.title
        if (bullet) {
          ctx.beginPath()
          ctx.arc(x - 12, y, 2, 0, Math.PI * 2)
          ctx.strokeStyle = ink.bullet
          ctx.stroke()
        }
        if (tag === "H1" || tag === "H2") drawBlockHeading(ctx, value, x, y, dpr, ink)
        else {
          if (tag === "LI") {
            ctx.strokeStyle = ink.outline
            ctx.lineWidth = 2
            ctx.strokeText(value, x, y)
            ctx.lineWidth = 1
          }
          ctx.fillText(value, x, y)
        }
      }
      ctx.restore()
      texture.needsUpdate = true
    }
    const observer = new ResizeObserver(measure)
    observer.observe(page)
    document.fonts.addEventListener("loadingdone", measure)
    window.addEventListener("scroll", draw, { passive: true })
    measure()
    return () => {
      cancelAnimationFrame(frame)
      reduced.removeEventListener("change", highlight)
      for (const link of links) for (const event of events) link.removeEventListener(event, highlight)
      delete page.dataset.painted
      observer.disconnect()
      document.fonts.removeEventListener("loadingdone", measure)
      window.removeEventListener("scroll", draw)
    }
  }, [texture, w, h, dpr, lightMode])

  return (
    <Hud renderPriority={2}>
      <OrthographicCamera makeDefault position={[0, 0, 5]} />
      <Suspense fallback={null}>
        <Portrait lightMode={lightMode} />
      </Suspense>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} />
      </mesh>
    </Hud>
  )
}
