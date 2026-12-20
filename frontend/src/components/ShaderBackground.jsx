import { useEffect, useRef, useState } from 'react'

const VERT = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`

// Domain-warped fbm noise -> flowing, silky gradient in brand colours.
const FRAG = `
precision mediump float;
uniform vec2  u_res;
uniform float u_time;
uniform vec2  u_mouse;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.02 + vec2(17.0, 9.0);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float aspect = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * aspect, uv.y) * 1.5;
  float t = u_time * 0.07;

  vec2 m = u_mouse;
  float d = distance(uv * vec2(aspect, 1.0), m * vec2(aspect, 1.0));
  float glow = exp(-d * d * 7.0);
  p += (m - uv) * glow * 0.6;

  vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(
    fbm(p + 3.0 * q + vec2(1.7, 9.2) + 0.5 * t),
    fbm(p + 3.0 * q + vec2(8.3, 2.8) - 0.4 * t)
  );
  float f = fbm(p + 3.0 * r);

  vec3 base   = vec3(0.043, 0.063, 0.102); // #0B101A
  vec3 indigo = vec3(0.22, 0.28, 0.85);
  vec3 cyan   = vec3(0.08, 0.62, 0.78);
  vec3 violet = vec3(0.48, 0.28, 0.88);

  vec3 col = base;
  col = mix(col, indigo, clamp(f * f * 2.4, 0.0, 1.0));
  col = mix(col, cyan,   clamp(length(q) * 0.55, 0.0, 1.0) * 0.55);
  col = mix(col, violet, clamp(r.x * 0.9, 0.0, 1.0) * 0.40);
  col *= 0.35 + f * 0.95;
  col += cyan * glow * 0.22;

  float fade = 1.0 - smoothstep(0.15, 1.0, uv.y);
  col = mix(base, col, fade);

  col += (hash(gl_FragCoord.xy + u_time) - 0.5) * 0.025;

  gl_FragColor = vec4(col, 1.0);
}
`

function compile(gl, type, src) {
  const s = gl.createShader(type)
  if (!s) return null
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s)
    return null
  }
  return s
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return reduced
}

/**
 * Animated WebGL gradient that reacts to the mouse. Falls back to a CSS
 * gradient without WebGL, and draws one still frame with "reduce motion".
 * `hostSelector` is the element whose pointer movement the shader follows.
 */
export default function ShaderBackground({ hostSelector = '.contact' }) {
  const reduced = usePrefersReducedMotion()
  const canvasRef = useRef(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    // Skip expensive WebGL shader loop on mobile/touch screens; CSS gradient fallback stays silky at 60fps
    const isMobile = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches
    if (isMobile) return

    const gl = canvas.getContext('webgl', {
      antialias: false,
      alpha: false,
      powerPreference: 'low-power',
    })
    if (!gl) return // CSS gradient fallback stays visible

    const vs = compile(gl, gl.VERTEX_SHADER, VERT)
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG)
    const program = gl.createProgram()
    if (!vs || !fs || !program) return

    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
    gl.useProgram(program)

    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const aPos = gl.getAttribLocation(program, 'a_pos')
    gl.enableVertexAttribArray(aPos)
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

    const uRes = gl.getUniformLocation(program, 'u_res')
    const uTime = gl.getUniformLocation(program, 'u_time')
    const uMouse = gl.getUniformLocation(program, 'u_mouse')

    const mouse = { x: 0.7, y: 0.25, tx: 0.7, ty: 0.25 }
    let time = 4 // start at a nice-looking moment
    let raf = 0
    let visible = true
    let last = performance.now()
    let firstFrame = true

    const draw = () => {
      mouse.x += (mouse.tx - mouse.x) * 0.06
      mouse.y += (mouse.ty - mouse.y) * 0.06
      gl.uniform2f(uRes, canvas.width, canvas.height)
      gl.uniform1f(uTime, time)
      gl.uniform2f(uMouse, mouse.x, mouse.y)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      if (firstFrame) {
        firstFrame = false
        setReady(true)
      }
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25)
      // render below native resolution: the gradient is smooth, so it costs nothing visually
      const w = Math.max(2, Math.floor(canvas.clientWidth * dpr * 0.55))
      const h = Math.max(2, Math.floor(canvas.clientHeight * dpr * 0.55))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
      }
      if (reduced) draw()
    }

    const startLoop = () => {
      if (reduced || raf || !visible || document.hidden) return
      last = performance.now()
      raf = requestAnimationFrame(loop)
    }

    const stopLoop = () => {
      if (!raf) return
      cancelAnimationFrame(raf)
      raf = 0
    }

    const loop = (now) => {
      if (!visible || document.hidden) {
        raf = 0
        return
      }
      const dt = Math.min(now - last, 64)
      last = now
      time += dt * 0.001
      draw()
      raf = requestAnimationFrame(loop)
    }

    resize()
    draw()

    let resizeTimer = 0
    const ro = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(resize, 150)
    })
    ro.observe(canvas)

    // the background layer ignores the pointer, so follow the whole section instead
    const host = canvas.closest(hostSelector) || canvas.parentElement
    const onMove = (e) => {
      const r = canvas.getBoundingClientRect()
      mouse.tx = (e.clientX - r.left) / r.width
      mouse.ty = 1 - (e.clientY - r.top) / r.height
    }
    const onVisibility = () => {
      if (document.hidden) stopLoop()
      else startLoop()
    }

    let io
    if (!reduced) {
      host?.addEventListener('pointermove', onMove, { passive: true })
      document.addEventListener('visibilitychange', onVisibility)
      io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting
        if (visible) startLoop()
        else stopLoop()
      })
      io.observe(canvas)
      startLoop()
    }

    const onLost = (e) => e.preventDefault()
    canvas.addEventListener('webglcontextlost', onLost)

    return () => {
      stopLoop()
      window.clearTimeout(resizeTimer)
      ro.disconnect()
      io?.disconnect()
      host?.removeEventListener('pointermove', onMove)
      document.removeEventListener('visibilitychange', onVisibility)
      canvas.removeEventListener('webglcontextlost', onLost)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    }
  }, [reduced, hostSelector])

  return (
    <div aria-hidden="true" className="shader-bg">
      <div className="shader-fallback" />
      <canvas ref={canvasRef} className="shader-canvas" style={{ opacity: ready ? 1 : 0 }} />
      <div className="shader-overlay" />
    </div>
  )
}
