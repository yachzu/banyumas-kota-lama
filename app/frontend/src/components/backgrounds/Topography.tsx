import { useEffect, useRef } from 'react'
import { Mesh, Program, Renderer, Triangle } from 'ogl'

import './Topography.css'

// Strict-TS port of the ReactBits Topography background.
// Animated contour lines on WebGL; degrades safely without WebGL.

interface TopographyProps {
  lowColor?: string
  midColor?: string
  highColor?: string
  speed?: number
  morphAmount?: number
  morphSpeed?: number
  bands?: number
  thickness?: number
  scale?: number
  glow?: number
  contrast?: number
  brightness?: number
  opacity?: number
  animated?: boolean // false renders a single static frame (reduced motion)
  mouseInteraction?: boolean
  className?: string
}

// hexToRgb parses #rrggbb into 0..1 floats (white fallback on bad input).
function hexToRgb(hex: string): [number, number, number] {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  if (!result) return [1, 1, 1]
  return [parseInt(result[1], 16) / 255, parseInt(result[2], 16) / 255, parseInt(result[3], 16) / 255]
}

const vertex = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`

const fragment = `#version 300 es
precision highp float;
uniform vec2 iResolution;
uniform float iTime;
uniform float uMorphAmount;
uniform float uBands;
uniform float uThickness;
uniform float uScale;
uniform float uGlow;
uniform float uContrast;
uniform float uBrightness;
uniform float uOpacity;
uniform vec3 uLow;
uniform vec3 uMid;
uniform vec3 uHigh;
uniform vec2 uMouse;
uniform float uMouseEnabled;
uniform float uMouseRadius;
uniform float uMouseStrength;
uniform float uMouseActive;
uniform vec4 uCtrlA;
uniform vec4 uCtrlB;
uniform vec4 uCtrlC;
uniform vec4 uCtrlD;
out vec4 fragColor;

float bez(float t, vec4 c) {
  float w = 6.2831853 * t;
  return 0.5 * (c.x * sin(w) + c.y * cos(w) + c.z * sin(2.0 * w) + c.w * cos(2.0 * w));
}

float field(vec2 uv) {
  vec2 a = vec2(bez(uv.x, uCtrlA), bez(uv.x, uCtrlB));
  vec2 b = vec2(bez(uv.y, uCtrlC), bez(uv.y, uCtrlD));
  return distance(a, b);
}

vec3 elevationColor(float e) {
  vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.5, e));
  c = mix(c, uHigh, smoothstep(0.5, 1.0, e));
  return c;
}

void main() {
  vec2 res = iResolution.xy;
  vec2 uv = gl_FragCoord.xy / res;
  vec2 suv = (uv - 0.5) / max(uScale, 0.001) + 0.5;

  float fv = field(suv);

  if (uMouseEnabled > 0.5) {
    vec2 d = uv - uMouse;
    d.x *= res.x / max(res.y, 1.0);
    float r = max(uMouseRadius, 0.001);
    float bump = exp(-dot(d, d) / (r * r)) * uMouseStrength * uMouseActive;
    fv += bump;
  }

  float f = fv * uBands;
  float frac = fract(f);
  float lineDist = min(frac, 1.0 - frac);

  float aa = fwidth(f) + 0.0001;
  float mask = 1.0 - smoothstep(uThickness - aa, uThickness + aa, lineDist);

  float glowR = uThickness + uGlow * 0.5 + aa;
  float glow = (1.0 - smoothstep(uThickness, glowR, lineDist)) * step(0.0001, uGlow);

  float elev = clamp(fv / (uMorphAmount * 2.5 + 0.001), 0.0, 1.0);
  vec3 lineCol = elevationColor(elev);

  float coverage = clamp(mask + glow * 0.55, 0.0, 1.0);
  coverage = pow(coverage, max(uContrast, 0.001));

  vec3 outColor = lineCol * uBrightness;
  outColor = clamp(outColor, 0.0, 1.0);
  float a = clamp(coverage, 0.0, 1.0) * uOpacity;
  fragColor = vec4(outColor * a, a);
}
`

// Control seeds drive the morphing field (4 oscillators x 4 coefficients).
const CTRL_INDICES: number[][] = [
  [1, -2, 3, -4],
  [9, -8, 7, -6],
  [5, 2, 5, -5],
  [-1, -3, 8, 9],
]

// isWebGL2Available probes context support without noise. The probe
// context is released immediately so it never consumes a real slot.
function isWebGL2Available(): boolean {
  try {
    const probe = document.createElement('canvas')
    const gl = probe.getContext('webgl2')
    if (!gl) return false
    const lose = gl.getExtension('WEBGL_lose_context') as { loseContext(): void } | null
    lose?.loseContext()
    return true
  } catch {
    return false
  }
}

export default function Topography({
  lowColor = '#22312A',
  midColor = '#7C9082',
  highColor = '#F8F7F4',
  speed = 0.2,
  morphAmount = 3.0,
  morphSpeed = 0.05,
  bands = 2.0,
  thickness = 0.01,
  scale = 1.0,
  glow = 0.4,
  contrast = 3.0,
  brightness = 1.0,
  opacity = 0.9,
  animated = true,
  mouseInteraction = false,
  className = '',
}: TopographyProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const animatedRef = useRef(animated)

  useEffect(() => {
    animatedRef.current = animated
  }, [animated])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    // Probe first: ogl only console.errors (never throws) when context
    // creation fails, so detect upfront and stay silent. The probe context
    // is released immediately to avoid consuming a context slot.
    if (!isWebGL2Available()) return

    // No WebGL (jsdom, old browsers): render nothing, CSS fallback shows.
    let renderer: Renderer
    try {
      renderer = new Renderer({
        webgl: 2,
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        dpr: Math.min(window.devicePixelRatio || 1, 2),
      })
      if (!renderer.gl) return
    } catch {
      return
    }

    const gl = renderer.gl
    gl.clearColor(0, 0, 0, 0)
    const canvas = gl.canvas
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    canvas.style.display = 'block'
    container.appendChild(canvas)

    const geometry = new Triangle(gl)
    const program = new Program(gl, {
      vertex,
      fragment,
      uniforms: {
        iTime: { value: 0 },
        iResolution: { value: new Float32Array([1, 1]) },
        uMorphAmount: { value: morphAmount },
        uBands: { value: bands },
        uThickness: { value: thickness },
        uScale: { value: scale },
        uGlow: { value: glow },
        uContrast: { value: contrast },
        uBrightness: { value: brightness },
        uOpacity: { value: opacity },
        uLow: { value: new Float32Array(hexToRgb(lowColor)) },
        uMid: { value: new Float32Array(hexToRgb(midColor)) },
        uHigh: { value: new Float32Array(hexToRgb(highColor)) },
        uMouse: { value: new Float32Array([0.5, 0.5]) },
        uMouseEnabled: { value: mouseInteraction ? 1.0 : 0.0 },
        uMouseRadius: { value: 0.3 },
        uMouseStrength: { value: 0.4 },
        uMouseActive: { value: 0.0 },
        uCtrlA: { value: new Float32Array([0, 0, 0, 0]) },
        uCtrlB: { value: new Float32Array([0, 0, 0, 0]) },
        uCtrlC: { value: new Float32Array([0, 0, 0, 0]) },
        uCtrlD: { value: new Float32Array([0, 0, 0, 0]) },
      },
    })

    const mesh = new Mesh(gl, { geometry, program })

    const setSize = () => {
      const rect = container.getBoundingClientRect()
      const w = Math.max(1, Math.floor(rect.width))
      const h = Math.max(1, Math.floor(rect.height))
      renderer.setSize(w, h)
      const res = program.uniforms.iResolution.value as Float32Array
      res[0] = gl.drawingBufferWidth
      res[1] = gl.drawingBufferHeight
      renderer.render({ scene: mesh })
    }

    const ro = new ResizeObserver(setSize)
    ro.observe(container)
    setSize()

    const currentMouse = [0.5, 0.5]
    const targetMouse = [0.5, 0.5]
    let mouseActive = 0
    let mouseActiveTarget = 0

    const onMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect()
      targetMouse[0] = (e.clientX - rect.left) / rect.width
      targetMouse[1] = 1.0 - (e.clientY - rect.top) / rect.height
      mouseActiveTarget = 1
    }
    const onMouseLeave = () => {
      mouseActiveTarget = 0
    }
    if (mouseInteraction) {
      canvas.addEventListener('mousemove', onMouseMove)
      canvas.addEventListener('mouseleave', onMouseLeave)
    }

    const ctrlArrays = [
      program.uniforms.uCtrlA.value as Float32Array,
      program.uniforms.uCtrlB.value as Float32Array,
      program.uniforms.uCtrlC.value as Float32Array,
      program.uniforms.uCtrlD.value as Float32Array,
    ]

    let raf = 0
    let isVisible = true
    let isPageVisible = !document.hidden
    const t0 = performance.now()

    // renderFrame advances the morph field and draws one frame.
    const renderFrame = (t: number) => {
      const time = (t - t0) * 0.001
      const u = program.uniforms
      ;(u.iTime as unknown as { value: number }).value = time

      const ma = morphAmount
      const sp = speed
      const msp = morphSpeed
      for (let g = 0; g < 4; g++) {
        const arr = ctrlArrays[g]
        const idx = CTRL_INDICES[g]
        for (let j = 0; j < 4; j++) {
          const i = idx[j]
          arr[j] = ma * Math.sin(time * sp * Math.sin(i * msp) + i)
        }
      }

      currentMouse[0] += 0.05 * (targetMouse[0] - currentMouse[0])
      currentMouse[1] += 0.05 * (targetMouse[1] - currentMouse[1])
      const mouse = program.uniforms.uMouse.value as Float32Array
      mouse[0] = currentMouse[0]
      mouse[1] = currentMouse[1]

      mouseActive += 0.05 * (mouseActiveTarget - mouseActive)
      ;(program.uniforms.uMouseActive as unknown as { value: number }).value = mouseActive

      renderer.render({ scene: mesh })
    }

    const loop = (t: number) => {
      renderFrame(t)
      raf = requestAnimationFrame(loop)
    }

    const tryStart = () => {
      if (!animatedRef.current) {
        // Static mode: one frame, no loop (reduced motion / battery saver).
        renderFrame(performance.now())
        return
      }
      if (isVisible && isPageVisible && raf === 0) raf = requestAnimationFrame(loop)
    }
    const tryStop = () => {
      if (raf !== 0) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting
        if (isVisible) {
          tryStart()
        } else {
          tryStop()
        }
      },
      { threshold: 0 },
    )
    io.observe(container)

    const onVisibility = () => {
      isPageVisible = !document.hidden
      if (isPageVisible) {
        tryStart()
      } else {
        tryStop()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    // A lost context (background tab, GPU pressure) blanks the canvas:
    // stop the loop and drop the dead canvas so the CSS gradient shows.
    // No restore attempt — remount (revisit) recreates a fresh context.
    const onContextLost = (e: Event) => {
      e.preventDefault()
      tryStop()
      try {
        container.removeChild(canvas)
      } catch {
        // Already detached — nothing to do.
      }
    }
    canvas.addEventListener('webglcontextlost', onContextLost)

    tryStart()

    return () => {
      tryStop()
      ro.disconnect()
      io.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      if (mouseInteraction) {
        canvas.removeEventListener('mousemove', onMouseMove)
        canvas.removeEventListener('mouseleave', onMouseLeave)
      }
      try {
        container.removeChild(canvas)
      } catch {
        // Already detached — nothing to do.
      }
      const lose = gl.getExtension('WEBGL_lose_context') as { loseContext(): void } | null
      lose?.loseContext()
    }
    // Props are mount-time configuration (uniform values, not reactive).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={containerRef} className={`topography-container ${className}`.trim()} data-testid="topography" />
}
