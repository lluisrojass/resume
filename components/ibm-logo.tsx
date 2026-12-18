import { useEffect, useMemo, useRef } from "react"
import { useFrame, useLoader, useThree } from "@react-three/fiber"
import { ExtrudeGeometry, type Mesh } from "three"
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js"

// The recording goes from edge-on to face-on in approximately 2.7 seconds.
const period = 10.8
const angularSpeed = 2 * Math.PI / period

export function IBMLogo({ experiment }: { experiment: boolean }) {
  const svg = useLoader(SVGLoader, "/IBM.svg")
  const mesh = useRef<Mesh>(null)
  const { width, height } = useThree(state => state.viewport)
  const geometry = useMemo(() => {
    const shapes = svg.paths.flatMap(path => SVGLoader.createShapes(path))
    const model = new ExtrudeGeometry(shapes, {
      depth: 46, bevelThickness: 1.8, bevelSize: 1.4, bevelSegments: 2
    })
    return model.center().rotateX(Math.PI).scale(1/1075, 1/1075, 1/1075)
  }, [svg])
  const motion = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)"), [])
  useEffect(() => () => geometry.dispose(), [geometry])
  useFrame(({clock}) => {
    if (!mesh.current) return
    mesh.current.rotation.y = motion.matches ? 0 : ((experiment ? 6.5 : 0.5) - clock.elapsedTime) * angularSpeed
  })

  const size = experiment ? Math.min(width * .86, height * .85) : 2.9 * .33
  return (
    <mesh ref={mesh} geometry={geometry} position={[0, experiment ? -height * .093 : 0, 0]}
      scale={[size, size * 1.1, size]} rotation={[-.095, 0, 0]}>
      <meshPhongMaterial color="#006699" emissive="#006699" emissiveIntensity={0.38} specular="#60cfff" shininess={140} />
    </mesh>
  )
}
