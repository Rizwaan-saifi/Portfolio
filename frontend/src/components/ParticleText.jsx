import { useEffect, useRef } from 'react'

/**
 * Canvas text made of particles. Particles get pushed away from the cursor
 * and spring back into place. Props are the same knobs as the original.
 */
export default function ParticleText({
  text,
  label,
  color = '#FFFFFF',
  activeColor = '#9DB4FF',
  radius = 110, // how far the cursor reaches
  push = 2.4, // how hard particles are pushed
  ease = 0.06, // spring speed back to place
  friction = 0.86, // 0-1, lower stops sooner
}) {
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)

  useEffect(() => {
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    if (!wrap || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const FONT_FAMILY = '"Bricolage Grotesque", "Inter", system-ui, -apple-system, "Segoe UI", sans-serif'

    let count = 0
    let x = new Float32Array(0)
    let y = new Float32Array(0)
    let vx = new Float32Array(0)
    let vy = new Float32Array(0)
    let ox = new Float32Array(0)
    let oy = new Float32Array(0)

    let w = 0
    let h = 0
    let dpr = 1
    let size = 2
    let raf = 0
    let visible = true
    const mouse = { x: -9999, y: -9999 }

    const build = () => {
      const rect = wrap.getBoundingClientRect()
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = rect.width
      h = rect.height
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`

      // 1) draw the text on an offscreen canvas
      const off = document.createElement('canvas')
      off.width = Math.floor(w)
      off.height = Math.floor(h)
      const octx = off.getContext('2d', { willReadFrequently: true })
      if (!octx) return

      const base = 100
      octx.font = `800 ${base}px ${FONT_FAMILY}`
      const measured = octx.measureText(text).width
      const fontSize = Math.min((w * 0.92 * base) / measured, h * 0.8)
      octx.font = `800 ${fontSize}px ${FONT_FAMILY}`
      octx.textAlign = 'center'
      octx.textBaseline = 'middle'
      octx.fillStyle = '#fff'
      octx.fillText(text, w / 2, h / 2 + fontSize * 0.04)

      // 2) sample pixels into particles
      const gap = Math.max(2, Math.round(fontSize / 55))
      size = Math.max(1.2, gap * 0.78)
      const data = octx.getImageData(0, 0, off.width, off.height).data

      const px = []
      const py = []
      for (let yy = 0; yy < off.height; yy += gap) {
        for (let xx = 0; xx < off.width; xx += gap) {
          if (data[(yy * off.width + xx) * 4 + 3] > 128) {
            px.push(xx)
            py.push(yy)
          }
        }
      }

      count = px.length
      x = new Float32Array(count)
      y = new Float32Array(count)
      vx = new Float32Array(count)
      vy = new Float32Array(count)
      ox = Float32Array.from(px)
      oy = Float32Array.from(py)

      for (let i = 0; i < count; i++) {
        if (reduceMotion) {
          x[i] = ox[i]
          y[i] = oy[i]
        } else {
          // intro: particles fly in from random spots to form the text
          x[i] = Math.random() * w
          y[i] = Math.random() * h
        }
      }
    }

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      const r2 = radius * radius
      const calm = new Path2D()
      const active = new Path2D()

      for (let i = 0; i < count; i++) {
        if (!reduceMotion) {
          const dx = x[i] - mouse.x
          const dy = y[i] - mouse.y
          const d2 = dx * dx + dy * dy
          if (d2 < r2 && d2 > 0.01) {
            const d = Math.sqrt(d2)
            const f = 1 - d / radius
            vx[i] += (dx / d) * f * push * 3
            vy[i] += (dy / d) * f * push * 3
          }
          vx[i] += (ox[i] - x[i]) * ease
          vy[i] += (oy[i] - y[i]) * ease
          vx[i] *= friction
          vy[i] *= friction
          x[i] += vx[i]
          y[i] += vy[i]
        }

        const away = Math.abs(x[i] - ox[i]) + Math.abs(y[i] - oy[i])
        ;(away > 6 ? active : calm).rect(x[i], y[i], size, size)
      }

      ctx.fillStyle = color
      ctx.fill(calm)
      ctx.fillStyle = activeColor
      ctx.fill(active)
    }

    const loop = () => {
      if (visible) draw()
      raf = requestAnimationFrame(loop)
    }

    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect()
      mouse.x = e.clientX - rect.left
      mouse.y = e.clientY - rect.top
    }
    const onLeave = () => {
      mouse.x = -9999
      mouse.y = -9999
    }

    const start = () => {
      build()
      draw()
      if (!reduceMotion) raf = requestAnimationFrame(loop)
    }

    // build after the font loads, otherwise a fallback font gets sampled
    let cancelled = false
    const fontReady = document.fonts?.load
      ? Promise.race([
          document.fonts.load('800 100px "Bricolage Grotesque"'),
          new Promise((r) => setTimeout(r, 800)),
        ])
      : Promise.resolve()
    fontReady.finally(() => {
      if (!cancelled) start()
    })

    let resizeTimer = 0
    const ro = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        if (count > 0) {
          build()
          draw()
        }
      }, 120)
    })
    ro.observe(wrap)

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
    })
    io.observe(wrap)

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerleave', onLeave)
    window.addEventListener('blur', onLeave)

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      window.clearTimeout(resizeTimer)
      ro.disconnect()
      io.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('blur', onLeave)
    }
  }, [text, color, activeColor, radius, push, ease, friction])

  return (
    <div ref={wrapRef} className="particle-wrap">
      {/* real text for screen readers */}
      <span className="visually-hidden">{label || text}</span>
      <canvas ref={canvasRef} aria-hidden="true" className="particle-canvas" />
    </div>
  )
}
