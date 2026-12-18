"use client"

import { chromeBlue, chromeHighlight } from "./chrome-palette"
import { forwardRef, useLayoutEffect, useMemo } from "react"
import { Effect, BlendFunction } from "postprocessing"
import { Uniform, Vector2 } from "three"

const fragmentShader = `
// Basic uniforms
uniform float cellSize;
uniform bool invert;
uniform bool colorMode;
uniform bool logoGlyphs;
uniform bool compactLogo;
uniform bool lightMode;
uniform int asciiStyle;

// PostFX uniforms
uniform float time;
uniform vec2 resolution;
uniform vec2 mousePos;
uniform float scanlineIntensity;
uniform float scanlineCount;
uniform float targetFPS;
uniform float jitterIntensity;
uniform float jitterSpeed;
uniform bool mouseGlowEnabled;
uniform float mouseGlowRadius;
uniform float mouseGlowIntensity;
uniform float vignetteIntensity;
uniform float vignetteRadius;
uniform int colorPalette;
uniform float curvature;
uniform float aberrationStrength;
uniform float noiseIntensity;
uniform float noiseScale;
uniform float noiseSpeed;
uniform float waveAmplitude;
uniform float waveFrequency;
uniform float waveSpeed;
uniform float glitchIntensity;
uniform float glitchFrequency;
uniform float brightnessAdjust;
uniform float contrastAdjust;

// Helper functions
float random(vec2 st) {
  return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
}

float noise(vec2 st) {
  vec2 i = floor(st);
  vec2 f = fract(st);
  float a = random(i);
  float b = random(i + vec2(1.0, 0.0));
  float c = random(i + vec2(0.0, 1.0));
  float d = random(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a)* u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

vec3 rgb2hsl(vec3 color) {
  float maxC = max(max(color.r, color.g), color.b);
  float minC = min(min(color.r, color.g), color.b);
  float delta = maxC - minC;
  float h = 0.0, s = 0.0, l = (maxC + minC) / 2.0;
  if (delta > 0.0) {
    s = l < 0.5 ? delta / (maxC + minC) : delta / (2.0 - maxC - minC);
    if (maxC == color.r) h = ((color.g - color.b) / delta) + (color.g < color.b ? 6.0 : 0.0);
    else if (maxC == color.g) h = ((color.b - color.r) / delta) + 2.0;
    else h = ((color.r - color.g) / delta) + 4.0;
    h /= 6.0;
  }
  return vec3(h, s, l);
}

vec3 hsl2rgb(vec3 hsl) {
  float h = hsl.x, s = hsl.y, l = hsl.z;
  float c = (1.0 - abs(2.0 * l - 1.0)) * s;
  float x = c * (1.0 - abs(mod(h * 6.0, 2.0) - 1.0));
  float m = l - c / 2.0;
  vec3 rgb;
  if (h < 1.0/6.0) rgb = vec3(c, x, 0.0);
  else if (h < 2.0/6.0) rgb = vec3(x, c, 0.0);
  else if (h < 3.0/6.0) rgb = vec3(0.0, c, x);
  else if (h < 4.0/6.0) rgb = vec3(0.0, x, c);
  else if (h < 5.0/6.0) rgb = vec3(x, 0.0, c);
  else rgb = vec3(c, 0.0, x);
  return rgb + m;
}

vec3 applyColorPalette(vec3 color, int palette) {
  if (palette == 1) { // Green
    float lum = dot(color, vec3(0.299, 0.587, 0.114));
    return vec3(0.1, lum * 0.9, 0.1);
  } else if (palette == 2) { // Amber
    float lum = dot(color, vec3(0.299, 0.587, 0.114));
    return vec3(lum * 1.0, lum * 0.6, lum * 0.2);
  } else if (palette == 3) { // Cyan
    float lum = dot(color, vec3(0.299, 0.587, 0.114));
    return vec3(0.0, lum * 0.8, lum);
  } else if (palette == 4) { // Blue
    float lum = dot(color, vec3(0.299, 0.587, 0.114));
    return vec3(0.1, 0.2, lum);
  }
  return color;
}

float getChar(float brightness, vec2 p, int style) {
  vec2 grid = floor(p * 4.0);
  float val = 0.0;
  if (style == 0) { // Standard
    if (brightness < 0.2) val = (grid.x == 1.0 && grid.y == 1.0) ? 0.3 : 0.0;
    else if (brightness < 0.35) val = (grid.x == 1.0 || grid.x == 2.0) && (grid.y == 1.0 || grid.y == 2.0) ? 1.0 : 0.0;
    else if (brightness < 0.5) val = (grid.y == 1.0 || grid.y == 2.0) ? 1.0 : 0.0;
    else if (brightness < 0.65) val = (grid.y == 0.0 || grid.y == 3.0) ? 1.0 : (grid.y == 1.0 || grid.y == 2.0) ? 0.5 : 0.0;
    else if (brightness < 0.8) val = (grid.x == 0.0 || grid.x == 2.0 || grid.y == 0.0 || grid.y == 2.0) ? 1.0 : 0.3;
    else val = 1.0;
  }
  return val;
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec2 workUV = uv;

  // PRE-PROCESSING (Tier 2)
  // Screen curvature
  if (curvature > 0.0) {
    vec2 centered = workUV * 2.0 - 1.0;
    centered *= 1.0 + curvature * dot(centered, centered);
    workUV = centered * 0.5 + 0.5;
    if (workUV.x < 0.0 || workUV.x > 1.0 || workUV.y < 0.0 || workUV.y > 1.0) {
      outputColor = vec4(0.0);
      return;
    }
  }

  // Wave distortion
  if (waveAmplitude > 0.0) {
    workUV.x += sin(workUV.y * waveFrequency + time * waveSpeed) * waveAmplitude;
    workUV.y += cos(workUV.x * waveFrequency + time * waveSpeed) * waveAmplitude;
  }

  // CORE ASCII RENDERING
  float currentTime = targetFPS > 0.0 ? floor(time * targetFPS) / targetFPS : time;

  vec4 sampledColor;
  if (aberrationStrength > 0.0) {
    float offset = aberrationStrength;
    vec2 uvR = workUV + vec2(offset, 0.0);
    vec2 uvG = workUV;
    vec2 uvB = workUV - vec2(offset, 0.0);
    float r = texture(inputBuffer, uvR).r;
    float g = texture(inputBuffer, uvG).g;
    float b = texture(inputBuffer, uvB).b;
    sampledColor = vec4(r, g, b, 1.0);
  } else {
    sampledColor = texture(inputBuffer, workUV);
  }

  // Contrast and brightness
  sampledColor.rgb = (sampledColor.rgb - 0.5) * contrastAdjust + 0.5 + brightnessAdjust;

  // Time-based noise
  if (noiseIntensity > 0.0) {
    float noiseVal = noise(workUV * noiseScale + time * noiseSpeed);
    sampledColor.rgb += (noiseVal - 0.5) * noiseIntensity;
  }

  // Jitter
  vec2 cellCount = resolution / cellSize;
  vec2 cellCoord = floor(uv * cellCount);
  if (jitterIntensity > 0.0) {
    float jitterTime = time * jitterSpeed;
    float jitterX = (random(vec2(cellCoord.y, floor(jitterTime))) - 0.5) * jitterIntensity * 2.0;
    float jitterY = (random(vec2(cellCoord.x, floor(jitterTime + 1000.0))) - 0.5) * jitterIntensity * 2.0;
    cellCoord += vec2(jitterX, jitterY);
  }

  // RGB Glitch
  if (glitchIntensity > 0.0 && glitchFrequency > 0.0) {
    float glitchTime = floor(time * glitchFrequency);
    float glitchRand = random(vec2(glitchTime, cellCoord.y));
    if (glitchRand < glitchIntensity) {
      float shift = (random(vec2(glitchTime + 1.0, cellCoord.y)) - 0.5) * 20.0;
      cellCoord.x += shift;
    }
  }

  vec2 cellUV = (cellCoord + 0.5) / cellCount;
  vec4 cellColor = texture(inputBuffer, cellUV);
  // Keep silhouette edges at native resolution. Snap only the interior
  // glyphs to the finer grid so thin strokes survive the rotation.
  float glyphPitch = cellSize;
  if (compactLogo) {
    cellColor = texture(inputBuffer, uv);
    if (abs(cellColor.b - cellColor.r) > 0.005) {
      glyphPitch = max(1.0, cellSize / 2.5);
      cellCount = resolution / glyphPitch;
    }
  }
  float brightness = dot(cellColor.rgb, vec3(0.299, 0.587, 0.114));

  if (invert) brightness = 1.0 - brightness;

  vec2 localUV = fract(uv * cellCount);
  float charValue = getChar(brightness, localUV, asciiStyle);

  vec3 finalColor;
  if (colorMode) {
    finalColor = cellColor.rgb * charValue;
  } else {
    finalColor = vec3(brightness * charValue);
  }

  // Integrate narrow rectangular strokes over the pixel footprint so
  // fractional grid spacing doesn't drop the faint background marks.
  vec2 p = abs(localUV - 0.5);
  // Mix ink in linear RGB before the composer's sRGB conversion.
  const vec3 paper = vec3(0.939, 0.939, 0.973);
  if (distance(cellColor.rgb, vec3(0.107)) < 0.005) {
    vec2 mark = clamp((vec2(0.075, 0.125) - p) * cellSize + 0.5, 0.0, 1.0);
    finalColor = lightMode
      ? mix(paper, vec3(0.60, 0.62, 0.73), mark.x * mark.y)
      : vec3(0.044 * pow(mark.x * mark.y, 1.9));
  } else if (compactLogo && cellColor.r > cellColor.b + 0.005) {
    // The warm graphite material keeps a small red bias for mask separation.
    float scarlet = smoothstep(0.18, 0.45, cellColor.r - cellColor.b);
    float shine = smoothstep(0.08, 0.85, cellColor.g);
    vec3 metal = mix(vec3(0.16), vec3(0.95), shine);
    vec3 red = mix(vec3(1.0, 0.012, 0.046), vec3(1.0, 0.45, 0.5), shine);
    float grille = smoothstep(0.26, 0.48, max(p.x, p.y));
    finalColor = mix(metal, red, scarlet) * (1.0 - grille * 0.52);
    if (lightMode) {
      vec3 ink = mix(vec3(0.055, 0.065, 0.095), vec3(0.88, 0.008, 0.055), scarlet);
      finalColor = mix(paper, ink, (0.45 - 0.19 * shine) * (1.0 - grille * 0.52));
    }
  } else if (logoGlyphs) {
    float light = cellColor.g;
    vec2 bar = clamp((vec2(0.28, 0.15) - p) * glyphPitch + 0.5, 0.0, 1.0);
    vec2 stem = clamp((vec2(0.28, 0.42) - p) * glyphPitch + 0.5, 0.0, 1.0);
    vec2 hole = clamp((vec2(0.095, 0.13) - p) * glyphPitch + 0.5, 0.0, 1.0);
    float glyph = mix(bar.x * bar.y, max(stem.x * stem.y, bar.y), smoothstep(0.17, 0.44, light));
    glyph *= 1.0 - 0.92 * hole.x * hole.y;
    glyph = mix(glyph, 1.0, smoothstep(1.65, 2.6, light));
    vec3 cyan = mix(${chromeBlue}, ${chromeHighlight}, smoothstep(0.2, 1.35, light));
    if (compactLogo) glyph = mix(0.16, 1.0, glyph);
    finalColor = cyan * glyph * smoothstep(0.0, 0.16, light);
    if (lightMode) {
      vec3 blueInk = mix(vec3(0.01, 0.14, 0.77), vec3(0.08, 0.49, 1.0), smoothstep(0.2, 1.35, light));
      finalColor = mix(paper, blueInk, (0.17 + 0.5 * glyph) * smoothstep(0.0, 0.16, light));
    }
  }

  // Dim the rotating marks under the text without muting the wave or grid.
  if (!lightMode && compactLogo && abs(cellColor.r - cellColor.b) > 0.005) {
    finalColor *= 0.26;
  }

  // POST-PROCESSING (Tier 1)
  finalColor = applyColorPalette(finalColor, colorPalette);

  // Mouse glow
  if (mouseGlowEnabled) {
    vec2 pixelPos = uv * resolution;
    float dist = length(pixelPos - mousePos);
    float glow = exp(-dist / mouseGlowRadius) * mouseGlowIntensity;
    finalColor += glow;
  }

  // Scanlines
  if (scanlineIntensity > 0.0) {
    float scanline = sin(uv.y * scanlineCount * 3.14159) * 0.5 + 0.5;
    finalColor *= 1.0 - (scanline * scanlineIntensity);
  }

  // Vignette
  if (vignetteIntensity > 0.0) {
    vec2 centered = uv * 2.0 - 1.0;
    float vignette = 1.0 - dot(centered, centered) / vignetteRadius;
    finalColor *= mix(1.0, vignette, vignetteIntensity);
  }

  outputColor = vec4(finalColor, cellColor.a);
}
`

// Module-level variables for state management
let _time = 0
let _deltaAccumulator = 0
let _cellSize = 9
let _invert = false
let _colorMode = true
let _asciiStyle = 0
let _mousePos = new Vector2(0, 0)

class AsciiEffectImpl extends Effect {
  constructor(options) {
    const {
      cellSize = 9,
      invert = false,
      color = true,
      logoGlyphs = false,
      compactLogo = false,
      lightMode = false,
      style = 0,
      resolution = new Vector2(1920, 1080),
      mousePos = new Vector2(0, 0),
      postfx = {}
    } = options

    super("AsciiEffect", fragmentShader, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([
        ["cellSize", new Uniform(cellSize)],
        ["invert", new Uniform(invert)],
        ["colorMode", new Uniform(color)],
        ["logoGlyphs", new Uniform(logoGlyphs)],
        ["compactLogo", new Uniform(compactLogo)],
        ["lightMode", new Uniform(lightMode)],
        ["asciiStyle", new Uniform(style)],
        ["time", new Uniform(0)],
        ["resolution", new Uniform(new Vector2().copy(resolution))],
        ["mousePos", new Uniform(mousePos)],
        ["scanlineIntensity", new Uniform(postfx.scanlineIntensity || 0)],
        ["scanlineCount", new Uniform(postfx.scanlineCount || 200)],
        ["targetFPS", new Uniform(postfx.targetFPS || 0)],
        ["jitterIntensity", new Uniform(postfx.jitterIntensity || 0)],
        ["jitterSpeed", new Uniform(postfx.jitterSpeed || 1)],
        ["mouseGlowEnabled", new Uniform(postfx.mouseGlowEnabled || false)],
        ["mouseGlowRadius", new Uniform(postfx.mouseGlowRadius || 200)],
        ["mouseGlowIntensity", new Uniform(postfx.mouseGlowIntensity || 1.5)],
        ["vignetteIntensity", new Uniform(postfx.vignetteIntensity || 0)],
        ["vignetteRadius", new Uniform(postfx.vignetteRadius || 0.8)],
        ["colorPalette", new Uniform(postfx.colorPalette || 0)],
        ["curvature", new Uniform(postfx.curvature || 0)],
        ["aberrationStrength", new Uniform(postfx.aberrationStrength || 0)],
        ["noiseIntensity", new Uniform(postfx.noiseIntensity || 0)],
        ["noiseScale", new Uniform(postfx.noiseScale || 1)],
        ["noiseSpeed", new Uniform(postfx.noiseSpeed || 1)],
        ["waveAmplitude", new Uniform(postfx.waveAmplitude || 0)],
        ["waveFrequency", new Uniform(postfx.waveFrequency || 10)],
        ["waveSpeed", new Uniform(postfx.waveSpeed || 1)],
        ["glitchIntensity", new Uniform(postfx.glitchIntensity || 0)],
        ["glitchFrequency", new Uniform(postfx.glitchFrequency || 0)],
        ["brightnessAdjust", new Uniform(postfx.brightnessAdjust || 0)],
        ["contrastAdjust", new Uniform(postfx.contrastAdjust || 1)],
      ]),
    })

    _cellSize = cellSize
    _invert = invert
    _colorMode = color
    _asciiStyle = style
    _mousePos = mousePos
  }

  setSize(width, height) {
    this.uniforms.get("resolution").value.set(width, height)
  }

  update(renderer, inputBuffer, deltaTime) {
    const targetFPS = this.uniforms.get("targetFPS").value

    if (targetFPS > 0) {
      const frameDuration = 1 / targetFPS
      _deltaAccumulator += deltaTime
      if (_deltaAccumulator >= frameDuration) {
        _time += frameDuration
        _deltaAccumulator = _deltaAccumulator % frameDuration
      }
    } else {
      _time += deltaTime
    }

    this.uniforms.get("time").value = _time
    this.uniforms.get("cellSize").value = _cellSize
    this.uniforms.get("invert").value = _invert
    this.uniforms.get("colorMode").value = _colorMode
    this.uniforms.get("asciiStyle").value = _asciiStyle
    this.uniforms.get("mousePos").value = _mousePos
  }
}

type AsciiEffectProps = {
  style?: "standard" | "dense" | "minimal" | "blocks"
  cellSize?: number
  invert?: boolean
  color?: boolean
  logoGlyphs?: boolean
  compactLogo?: boolean
  lightMode?: boolean
  postfx?: Record<string, number | boolean | string>
  resolution?: Vector2
  mousePos?: Vector2
}

export const AsciiEffect = forwardRef<AsciiEffectImpl, AsciiEffectProps>((props, ref) => {
  const {
    style = "standard",
    cellSize = 9,
    invert = false,
    color = true,
    logoGlyphs = false,
    compactLogo = false,
    lightMode = false,
    postfx = {},
    resolution = new Vector2(1920, 1080),
    mousePos = new Vector2(0, 0)
  } = props

  const styleMap = { standard: 0, dense: 1, minimal: 2, blocks: 3 }
  const styleNum = styleMap[style] || 0

  _cellSize = cellSize
  _invert = invert
  _colorMode = color
  _asciiStyle = styleNum
  _mousePos = mousePos

  const effect = useMemo(
    () => new AsciiEffectImpl({ cellSize, invert, color, logoGlyphs, compactLogo, lightMode, style: styleNum, postfx, resolution, mousePos }),
    []
  )

  useLayoutEffect(() => {
    effect.uniforms.get("lightMode").value = lightMode
  }, [effect, lightMode])

  return <primitive ref={ref} object={effect} dispose={null} />
})

AsciiEffect.displayName = "AsciiEffect"
