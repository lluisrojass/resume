import { useEffect, useMemo, useRef, type RefObject } from "react"
import { useFrame, useLoader } from "@react-three/fiber"
import { ExtrudeGeometry, Group, Vector3 } from "three"
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js"

export function PublicisLogo({ model }: { model: RefObject<Group | null> }) {
  const svg = useLoader(SVGLoader, "/publicis-sapient.svg")
  const pivot = useRef<Group>(null)
  const parts = useMemo(() => {
    // Both halves need the same pivot. Exclude the SVG's clipping rectangle.
    const paths = svg.paths.filter(path => path.userData?.node instanceof SVGPathElement)
    return [0x000000, 0xe90130].map(fill => {
      const shapes = paths.filter(path => path.color.getHex() === fill)
        .flatMap(path => SVGLoader.createShapes(path))
      const geometry = new ExtrudeGeometry(shapes, {
        depth: 3, bevelThickness: .08, bevelSize: .06, bevelSegments: 2
      })
      return geometry.translate(-50, -27, -1.5).rotateX(Math.PI).scale(.01, .01, .01)
    })
  }, [svg])
  useEffect(() => () => parts.forEach(part => part.dispose()), [parts])
  const motion = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)"), [])
  const position = useMemo(() => new Vector3(), [])
  const slot = useMemo(() => document.getElementById("publicis-slot")!, [])
  useFrame(({ camera, size, clock }) => {
    if (!pivot.current || !model.current) return
    const rect = slot.getBoundingClientRect()
    const y = rect.top + rect.height / 2
    const x = rect.left + rect.width / 2
    // Project the second entry into the same camera plane as IBM.
    const z = position.set(0, 0, 0).project(camera).z
    model.current.position.copy(position.set(x * 2 / size.width - 1, 1 - y * 2 / size.height, z).unproject(camera))
    pivot.current.rotation.y = motion.matches ? 0 : (.5 - clock.elapsedTime) * Math.PI / 5.4
  })
  return (
    <group ref={model}>
      <group ref={pivot} rotation={[-.095, 0, 0]} scale={2.9 * .33}>
        <mesh geometry={parts[0]}>
          <meshPhongMaterial color="#555555" emissive="#604040" specular="#ffffff" shininess={100} />
        </mesh>
        <mesh geometry={parts[1]}>
          <meshPhongMaterial color="#e90130" emissive="#e90130" emissiveIntensity={.65} specular="#ffaaaa" shininess={100} />
        </mesh>
      </group>
    </group>
  )
}
