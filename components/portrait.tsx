import { useLayoutEffect, useMemo, useRef } from "react"
import { useFrame, useLoader } from "@react-three/fiber"
import { type Mesh, NearestFilter, SRGBColorSpace, TextureLoader } from "three"

const columns = 18
const rows = 16
const secondsPerTurn = 12

export function Portrait({ lightMode }: { lightMode: boolean }) {
  const mesh = useRef<Mesh>(null)
  const slot = useMemo(() => document.getElementById("portrait-slot")!, [])
  const reduced = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)"), [])
  const sheet = useLoader(TextureLoader, "/portrait.png")

  useLayoutEffect(() => {
    sheet.colorSpace = SRGBColorSpace
    sheet.magFilter = sheet.minFilter = NearestFilter
    sheet.generateMipmaps = false
    sheet.repeat.set(1 / columns, 1 / rows)
    sheet.needsUpdate = true
    slot.dataset.ready = "true"
    return () => { delete slot.dataset.ready }
  }, [sheet, slot])

  // Move only the texture coordinates, leaving the résumé text texture untouched.
  useFrame(({ clock, size }) => {
    if (!mesh.current) return
    const rect = slot.getBoundingClientRect()
    mesh.current.visible = rect.bottom > 0 && rect.top < size.height
    if (!mesh.current.visible) return
    mesh.current.position.set(rect.left + rect.width / 2 - size.width / 2,
      size.height / 2 - rect.top - rect.height / 2, 1)
    mesh.current.scale.set(rect.width, rect.height, 1)
    const phase = reduced.matches ? 0 : (clock.elapsedTime % secondsPerTurn) / secondsPerTurn
    const index = Math.floor(phase * columns * rows)
    sheet.offset.set((index % columns) / columns, 1 - (Math.floor(index / columns) + 1) / rows)
  })

  return (
    <mesh ref={mesh}>
      <planeGeometry />
      <meshBasicMaterial map={sheet} color={lightMode ? "#dcd9ff" : "#fff"} transparent toneMapped={false} />
    </mesh>
  )
}
