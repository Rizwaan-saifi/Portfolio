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
    const isMobile = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches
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
    let settled = false
    const mouse = { x: -9999, y: -9999 }

    const build = () => {
      const rect = wrap.getBoundingClientRect()
      dpr = isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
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

      // 2) sample pixels into particles (coarser on mobile for crisp 60fps)
      const gap = Math.max(isMobile ? 3 : 2, Math.round(fontSize / (isMobile ? 34 : 52)))
      size = Math.max(1.4, gap * 0.8)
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
      settled = reduceMotion
    }

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      const r2 = radius * radius
      const mouseActive = !isMobile && mouse.x > -9000
      let moving = false

      ctx.fillStyle = color
      ctx.beginPath()
      const activeIdx = []

      for (let i = 0; i < count; i++) {
        if (!reduceMotion) {
          if (mouseActive) {
            const dx = x[i] - mouse.x
            const dy = y[i] - mouse.y
            const d2 = dx * dx + dy * dy
            if (d2 < r2 && d2 > 0.01) {
              const d = Math.sqrt(d2)
              const f = 1 - d / radius
              vx[i] += (dx / d) * f * push * 3
              vy[i] += (dy / d) * f * push * 3
            }
          }
          vx[i] += (ox[i] - x[i]) * ease
          vy[i] += (oy[i] - y[i]) * ease
          vx[i] *= friction
          vy[i] *= friction
          x[i] += vx[i]
          y[i] += vy[i]

          if (
            Math.abs(vx[i]) + Math.abs(vy[i]) > 0.08 ||
            Math.abs(ox[i] - x[i]) + Math.abs(oy[i] - y[i]) > 0.25
          ) {
            moving = true
          } else {
            x[i] = ox[i]
            y[i] = oy[i]
            vx[i] = 0
            vy[i] = 0
          }
        }

        const away = Math.abs(x[i] - ox[i]) + Math.abs(y[i] - oy[i])
        if (away > 6) activeIdx.push(i)
        else ctx.rect(x[i], y[i], size, size)
      }
      ctx.fill()

      if (activeIdx.length) {
        ctx.fillStyle = activeColor
        ctx.beginPath()
        for (let k = 0; k < activeIdx.length; k++) {
          const i = activeIdx[k]
          ctx.rect(x[i], y[i], size, size)
        }
        ctx.fill()
      }

      settled = !moving && !mouseActive
    }

    const startLoop = () => {
      if (reduceMotion || raf || !visible || document.hidden || settled) return
      raf = requestAnimationFrame(loop)
    }

    const stopLoop = () => {
      if (!raf) return
      cancelAnimationFrame(raf)
      raf = 0
    }

    const loop = () => {
      if (!visible || document.hidden) {
        raf = 0
        return
      }
      draw()
      if (settled) {
        raf = 0
        return
      }
      raf = requestAnimationFrame(loop)
    }

    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect()
      mouse.x = e.clientX - rect.left
      mouse.y = e.clientY - rect.top
      settled = false
      startLoop()
    }
    const onLeave = () => {
      mouse.x = -9999
      mouse.y = -9999
    }
    const onVisibility = () => {
      if (document.hidden) stopLoop()
      else startLoop()
    }

    const start = () => {
      build()
      draw()
      startLoop()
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
          startLoop()
        }
      }, 150)
    })
    ro.observe(wrap)

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) startLoop()
      else stopLoop()
    })
    io.observe(wrap)

    if (!isMobile) {
      window.addEventListener('pointermove', onMove, { passive: true })
      window.addEventListener('pointerleave', onLeave)
      window.addEventListener('blur', onLeave)
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      cancelled = true
      stopLoop()
      window.clearTimeout(resizeTimer)
      ro.disconnect()
      io.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('blur', onLeave)
      document.removeEventListener('visibilitychange', onVisibility)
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
