"use client"

import { PublicisLogo } from "./publicis-logo"
import { IBMLogo } from "./ibm-logo"
import { BlueWave } from "./blue-wave"
import type { Group } from "three"
import { ResumeDisplay } from "./resume-display"
import { useState, useEffect, useRef } from "react"
import { Canvas, useThree } from "@react-three/fiber"
import { EffectComposer } from "@react-three/postprocessing"
import { OrbitControls } from "@react-three/drei"
import { Vector2 } from "three"
import { AsciiEffect } from "./ascii-effect"

export function EffectScene({ experiment = false, lightMode = false }) {
  const model = useRef<Group>(null)
  const publicis = useRef<Group>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [mousePos, setMousePos] = useState(new Vector2(0, 0))
  const [resolution, setResolution] = useState(new Vector2(1920, 1080))

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect()
        const x = e.clientX - rect.left
        const y = rect.height - (e.clientY - rect.top)
        setMousePos(new Vector2(x, y))
      }
    }

    const container = containerRef.current
    if (container) {
      container.addEventListener("mousemove", handleMouseMove)

      const rect = container.getBoundingClientRect()
      setResolution(new Vector2(rect.width, rect.height))

      const handleResize = () => {
        const rect = container.getBoundingClientRect()
        setResolution(new Vector2(rect.width, rect.height))
      }
      window.addEventListener("resize", handleResize)

      return () => {
        container.removeEventListener("mousemove", handleMouseMove)
        window.removeEventListener("resize", handleResize)
      }
    }
  }, [])

  return (
    <div id="efecto" ref={containerRef}>
      <Canvas
        camera={{ position: [0, 0, 5], fov: 50 }}
        style={{ background: "var(--paper, #5c5c5c)" }}
      >
        <color attach="background" args={["#5c5c5c"]} />

        <hemisphereLight intensity={0.65} />
        <directionalLight position={[10, 2, 3]} intensity={0.78} />
        <directionalLight position={[5, 1, 10]} intensity={0.72} />
        <directionalLight position={[-8, 1, -6]} intensity={0.75} />

        <group ref={model}><IBMLogo experiment={experiment} /></group>
        {!experiment && <PublicisLogo model={publicis} />}
        <OrbitControls enableDamping enableZoom={false} enablePan={false} />

        {/* ASCII Effect with PostFX */}
        <SceneEffects experiment={experiment} lightMode={lightMode} model={model} resolution={resolution} mousePos={mousePos} />
        {!experiment && <ResumeDisplay lightMode={lightMode} />}
      </Canvas>
    </div>
  )
}

function SceneEffects({ experiment, lightMode, model, resolution, mousePos }: {
  experiment: boolean
  lightMode: boolean
  model: React.RefObject<Group | null>
  resolution: Vector2
  mousePos: Vector2
}) {
  const dpr = useThree(state => state.viewport.dpr)
  const width = useThree(state => state.size.width)
  // The reference has roughly 260 columns at 1920px.
  const cellSize = experiment ? Math.max(4, Math.min(7.4, width / 260) * dpr)
    : Math.max(2, Math.min(7.4, width / 220) * dpr)
  return (
    <EffectComposer>
      <AsciiEffect
        style="standard"
        logoGlyphs
        compactLogo={!experiment}
        lightMode={lightMode}
        cellSize={cellSize}
        invert={false}
        color={true}
        resolution={resolution}
        mousePos={mousePos}
        postfx={{
          scanlineIntensity: 0,
          scanlineCount: 200,
          targetFPS: 0,
          jitterIntensity: 0,
          jitterSpeed: 1,
          mouseGlowEnabled: false,
          mouseGlowRadius: 200,
          mouseGlowIntensity: 1.5,
          vignetteIntensity: 0,
          vignetteRadius: 0.8,
          colorPalette: "original",
          curvature: 0,
          aberrationStrength: 0,
          noiseIntensity: 0,
          noiseScale: 1,
          noiseSpeed: 1,
          waveAmplitude: 0,
          waveFrequency: 10,
          waveSpeed: 1,
          glitchIntensity: 0,
          glitchFrequency: 0,
          brightnessAdjust: 0,
          contrastAdjust: 1,
        }}
      />
      {experiment ? <BlueWave cellSize={cellSize} model={model} resume={false} /> : <></>}
    </EffectComposer>
  )
}
