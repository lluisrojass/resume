import { chromeBlue, chromeHighlight } from "./chrome-palette"
import { useEffect, useMemo, type RefObject } from "react"
import { useFrame } from "@react-three/fiber"
import { BlendFunction, Effect } from "postprocessing"
import { Uniform, Vector2, Vector3, type Group } from "three"


// Run after Efecto, snapping the wavefront to its shared ASCII grid.
const shader = `
uniform bool twoTone;
uniform float progress;
uniform float reveal;
uniform float pitch;
uniform float logoSpan;
uniform float fieldIntensity;
uniform vec2 origin;

// Efecto and this effect share a pass. The input buffer still contains
// the lit mesh, while inputColor contains the finished ASCII glyph.
float inkAt(vec2 point) {
  vec3 sampleColor = texture(inputBuffer, point / resolution).rgb;
  return smoothstep(0.006, 0.034, twoTone ? sampleColor.r - sampleColor.b : sampleColor.b - sampleColor.r);
}
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  outputColor = inputColor;
  if (progress <= 0.0) return;
  vec2 pixel = uv * resolution;
  vec2 cell = floor(pixel / pitch);
  vec2 local = fract(pixel / pitch);
  // Keep the Publicis mark above the first wave, including its finer glyphs.
  if (!twoTone && fieldIntensity < 0.5) {
    vec3 raw = texture(inputBuffer, (floor(pixel * 2.0 / pitch) + 0.5) * pitch * 0.5 / resolution).rgb;
    if (raw.r > raw.b + 0.005) return;
  }
  vec2 center = origin * resolution;
  vec2 point = (cell + 0.5) * pitch;
  vec2 offset = point - center;
  float extent = length(max(center, resolution - center));
  float radius = length(offset) / extent;
  float span = max(logoSpan, pitch);
  float seed = fract(sin(dot(cell, vec2(37.9, 13.7))) * 43758.54);
  float dist = length(offset) / span;

  // A short pulse runs through the actual bars, leaving the gaps dark.
  float age = progress - 0.24 * dist - 0.035 * seed;
  float charge = smoothstep(0.0, 0.085, age);
  float release = smoothstep(0.12, 0.31, age);
  float ink = inkAt(point);
  vec3 color = inputColor.rgb;
  float stroke = smoothstep(0.005, 0.23, twoTone ? color.r : color.b);
  vec3 ice = ${chromeHighlight};
  vec3 scarlet = vec3(1.0, 0.008, 0.032);
  vec3 graphite = vec3(0.026, 0.025, 0.03);
  if (twoTone) {
    float redInk = smoothstep(0.05, 0.25, color.r - color.b);
    ice = mix(vec3(0.68), scarlet, redInk);
  }
  color += ink * charge * ice * (0.07 + 1.4 * stroke);


  // Pull fragments from the rotating silhouette along three overlapping
  // trajectories. Stable per-cell delays also work when playing backwards.
  float launch = max(0.0, progress - 0.115);
  float sparks = 0.0;
  if (launch > 0.0 && progress < 0.78) {
    for (int i = 0; i < 3; ++i) {
      float lane = float(i);
      float travel = launch * launch * (4.0 + 3.0 * lane + seed * 2.0);
      vec2 source = offset / (1.0 + travel);
      source += vec2(-source.y, source.x) * launch * (seed - 0.5) * 0.35;
      float particle = inkAt(center + source);
      sparks += particle * smoothstep(0.0, 0.09, launch - length(source) / span * 0.19)
        * smoothstep(0.18 + lane * 0.16, 0.95, seed);
    }
    sparks *= 1.0 - smoothstep(0.34, 0.78, progress);
  }

  // The first blue cells fill the stripes. Their outline drives the
  // leading edge, then relaxes into the original concentric ripple.
  float contour = 0.0;
  if (progress > 0.1 && progress < 0.58) {
    vec2 ray = offset / max(length(offset), 1.0);
    for (int i = 1; i <= 14; ++i) {
      float r = float(i) * 0.04;
      contour = max(contour, r * inkAt(center + ray * span * r));
    }
  }
  float spread = smoothstep(0.14, 0.34, progress);
  float reach = contour * span / extent * spread * (1.0 - smoothstep(0.32, 0.58, progress));
  float depth = (progress - 0.29) * 2.14 - radius + reach + 0.035 * (seed - 0.5);
  float coverage = max(ink * release, smoothstep(-0.035, 0.055, depth));
  float crest = exp(-abs(depth - 0.035) * 17.0);
  float rings = pow(0.5 + 0.5 * cos(52.0 * (depth - 0.035)), 3.0);
  float energy = max(crest, rings * (1.0 - smoothstep(0.0, 0.44, depth)));
  vec2 p = abs(local - 0.5);
  float dotMark = 1.0 - step(0.115, max(p.x,p.y));
  float dash = (1.0 - step(0.11,p.y)) * (1.0 - step(0.36,p.x));
  float plus = max(dash, (1.0 - step(0.11,p.x)) * (1.0 - step(0.36,p.y)));
  float glyph = mix(dotMark, dash, step(0.17, energy + seed * 0.1));
  glyph = mix(glyph, plus, step(0.48, energy + seed * 0.15));
  if (twoTone) {
    // Alternate dark and red bands, with a silver edge that follows the crest.
    float band = smoothstep(-0.28, 0.28, sin(26.0 * depth + 0.5 * seed));
    ice = mix(vec3(0.78), scarlet, band);
  }
  // Carry the face reflections into the first cells, then let the
  // ripples take over. Coverage already fades the original glyphs.
  vec3 base = twoTone ? scarlet * 0.43 : ${chromeBlue} * fieldIntensity;
  vec3 field = base * (0.68 + 0.32 * glyph);
  if (twoTone) {
    float trail = (1.0 - smoothstep(0.06, 0.43, depth)) * (1.0 - smoothstep(0.8, 1.0, progress));
    field = mix(field, graphite, trail * smoothstep(-0.2, 0.2, -sin(26.0 * depth)));
  }
  float reflection = ink * stroke * (1.0 - smoothstep(0.26, 0.48, progress));
  field = mix(field, ice, reflection * 0.85);
  field = mix(field, ice, energy * (0.22 + glyph * 0.78));
  vec3 burst = mix(color, field, coverage) + sparks * ice * (0.04 + plus) * (1.0 - smoothstep(0.0, 0.21, depth));
  outputColor = vec4(mix(burst, inputColor.rgb, reveal), 1.0);
}
`

export function BlueWave({ model, cellSize, resume, publicis = false }: { publicis?: boolean; resume: boolean; cellSize: number; model: RefObject<Group | null> }) {
  const duration = resume ? 1800 : 1080
  const wave = useMemo(() => {
    const progress = new Uniform(0)
    const reveal = new Uniform(0)
    const pitch = new Uniform(0)
    const fieldIntensity = new Uniform(0)
    const logoSpan = new Uniform(1)
    const origin = new Uniform(new Vector2(0.5, 0.407))
    const projected = new Vector3()
    const effect = new Effect(publicis ? "PublicisWave" : "BlueWave", shader, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, Uniform>([["twoTone", new Uniform(publicis)], ["progress", progress], ["reveal", reveal], ["pitch", pitch], ["origin", origin], ["logoSpan", logoSpan], ["fieldIntensity", fieldIntensity]])
    })
    return { effect, progress, reveal, pitch, fieldIntensity, logoSpan, origin, projected, target: 0, last: 0 }
  }, [publicis])

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    const slot = publicis ? document.getElementById("publicis-slot")?.parentElement : null
    function sync() {
      const offset = window.scrollY
      const threshold = resume
        ? 2 * parseFloat(getComputedStyle(document.documentElement).fontSize)
        : window.innerHeight * 0.2
      // Trigger as the second employer moves into the reading area. Leave
      // enough scroll range to reach it even on very tall displays.
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight
      const trigger = slot ? Math.max(threshold + 1, maxScroll * 0.4, Math.min(
        offset + slot.getBoundingClientRect().top - window.innerHeight * 0.48,
        maxScroll * 0.9
      )) : threshold
      const next = offset >= trigger ? 1 : 0
      if (next !== wave.target) wave.last = performance.now()
      wave.target = next
      if (motion.matches) wave.progress.value = next
    }
    sync()
    window.addEventListener("scroll", sync, { passive: true })
    window.addEventListener("resize", sync)
    motion.addEventListener("change", sync)
    return () => {
      window.removeEventListener("scroll", sync)
      window.removeEventListener("resize", sync)
      motion.removeEventListener("change", sync)
    }
  }, [wave, resume, publicis])

  useFrame(({ camera, gl }) => {
    wave.fieldIntensity.value = resume ? 0.24 : 0.61
    wave.pitch.value = cellSize
    const now = performance.now()
    const step = (now - wave.last) / duration
    const returning = resume && !wave.target
    wave.last = now
    const p = wave.progress.value
    wave.progress.value = wave.target ? Math.min(1, p + step) : Math.max(0, p - step * (returning ? 3 : 1))
    // The fully expanded wave has a quiet tail. Reveal the underlying scene
    // immediately while the crest travels back in from beyond the corners.
    wave.reveal.value = returning && wave.progress.value > 0
      ? Math.min(1, wave.reveal.value + step * 3)
      : Math.max(0, wave.reveal.value - step * 6)
    if (wave.progress.value === 0) wave.reveal.value = 0
    const logo = model.current?.children[0]
    if (model.current && logo) {
      model.current.visible = wave.progress.value < 1
      const pos = logo.getWorldPosition(wave.projected).applyMatrix4(camera.matrixWorldInverse)
      // Include the resume camera zoom and its off-center framing.
      wave.logoSpan.value = logo.scale.x * gl.domElement.height * camera.projectionMatrix.elements[5] / (-2 * pos.z)
      pos.applyMatrix4(camera.projectionMatrix)
      wave.origin.value.set(pos.x * 0.5 + 0.5, pos.y * 0.5 + 0.5)
    }
  })

  return <primitive object={wave.effect} />
}
