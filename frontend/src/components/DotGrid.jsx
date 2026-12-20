import { useEffect, useRef } from 'react'

/**
 * Grid of dots that bend away from the cursor and grow brighter near it.
 * It fills its parent element, so the parent needs position: relative.
 */
export default function DotGrid({
  dotSize = 1.6,
  spacing = 28,
  dotColor = '120,135,160', // "r,g,b"
  radius = 140, // distortion radius
  strength = 38, // distortion strength
  speed = 0.12, // 0.01 - 0.3 (higher = faster)
}) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const parent = canvas?.parentElement
    if (!canvas || !parent) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const isMobile = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches

    let dots = []
    let w = 0
    let h = 0
    let dpr = 1
    const mouse = { x: -9999, y: -9999 }
    let raf = 0
    let visible = true
    let settled = true

    const build = () => {
      const rect = parent.getBoundingClientRect()
      dpr = isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
      w = rect.width
      h = rect.height
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      dots = []
      const step = isMobile ? Math.round(spacing * 1.25) : spacing
      const cols = Math.ceil(w / step) + 1
      const rows = Math.ceil(h / step) + 1
      const offX = (w - (cols - 1) * step) / 2
      const offY = (h - (rows - 1) * step) / 2
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          dots.push({ x: offX + c * step, y: offY + r * step, ox: 0, oy: 0, k: 0 })
        }
      }
    }

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      const mouseActive = !isMobile && mouse.x > -9000
      let moving = false

      if (!mouseActive && !reduceMotion) {
        // Fast single-path static draw when idle
        ctx.fillStyle = `rgba(${dotColor},0.28)`
        ctx.beginPath()
        for (const d of dots) {
          if (Math.abs(d.ox) > 0.05 || Math.abs(d.oy) > 0.05 || d.k > 0.01) {
            moving = true
            break
          }
          ctx.moveTo(d.x + dotSize, d.y)
          ctx.arc(d.x, d.y, dotSize, 0, Math.PI * 2)
        }
        if (!moving) {
          ctx.fill()
          settled = true
          return
        }
      }

      for (const d of dots) {
        let tx = 0
        let ty = 0
        let tk = 0

        if (mouseActive) {
          const dx = d.x - mouse.x
          const dy = d.y - mouse.y
          const dist = Math.hypot(dx, dy)
          if (dist < radius && dist > 0.001) {
            const f = Math.pow(1 - dist / radius, 2)
            tx = (dx / dist) * strength * f
            ty = (dy / dist) * strength * f
            tk = f
          }
        }

        d.ox += (tx - d.ox) * speed
        d.oy += (ty - d.oy) * speed
        d.k += (tk - d.k) * speed

        if (Math.abs(tx - d.ox) + Math.abs(ty - d.oy) > 0.08 || Math.abs(tk - d.k) > 0.01) {
          moving = true
        } else {
          d.ox = tx
          d.oy = ty
          d.k = tk
        }

        const alpha = 0.28 + d.k * 0.6
        const size = dotSize + d.k * 1.8
        ctx.beginPath()
        ctx.arc(d.x + d.ox, d.y + d.oy, size, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${dotColor},${alpha})`
        ctx.fill()
      }

      settled = !moving && !mouseActive
    }

    const startLoop = () => {
      if (reduceMotion || isMobile || raf || !visible || document.hidden || settled) return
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
      const rect = parent.getBoundingClientRect()
      mouse.x = e.clientX - rect.left
      mouse.y = e.clientY - rect.top
      settled = false
      startLoop()
    }
    const onLeave = () => {
      mouse.x = -9999
      mouse.y = -9999
      settled = false
      startLoop()
    }

    build()
    draw()

    let resizeTimer = 0
    const ro = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        build()
        draw()
      }, 150)
    })
    ro.observe(parent)

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) startLoop()
      else stopLoop()
    })
    io.observe(parent)

    if (!reduceMotion && !isMobile) {
      parent.addEventListener('pointermove', onMove, { passive: true })
      parent.addEventListener('pointerleave', onLeave)
    }

    return () => {
      stopLoop()
      window.clearTimeout(resizeTimer)
      ro.disconnect()
      io.disconnect()
      parent.removeEventListener('pointermove', onMove)
      parent.removeEventListener('pointerleave', onLeave)
    }
  }, [dotSize, spacing, dotColor, radius, strength, speed])

  return <canvas ref={canvasRef} aria-hidden="true" className="dot-canvas" />
}
