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

    let dots = []
    let w = 0
    let h = 0
    let dpr = 1
    const mouse = { x: -9999, y: -9999 }
    let raf = 0
    let visible = true

    const build = () => {
      const rect = parent.getBoundingClientRect()
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = rect.width
      h = rect.height
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      dots = []
      const cols = Math.ceil(w / spacing) + 1
      const rows = Math.ceil(h / spacing) + 1
      const offX = (w - (cols - 1) * spacing) / 2
      const offY = (h - (rows - 1) * spacing) / 2
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          dots.push({ x: offX + c * spacing, y: offY + r * spacing, ox: 0, oy: 0, k: 0 })
        }
      }
    }

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      for (const d of dots) {
        let tx = 0
        let ty = 0
        let tk = 0

        const dx = d.x - mouse.x
        const dy = d.y - mouse.y
        const dist = Math.hypot(dx, dy)
        if (dist < radius && dist > 0.001) {
          const f = Math.pow(1 - dist / radius, 2)
          tx = (dx / dist) * strength * f
          ty = (dy / dist) * strength * f
          tk = f
        }

        d.ox += (tx - d.ox) * speed
        d.oy += (ty - d.oy) * speed
        d.k += (tk - d.k) * speed

        const alpha = 0.28 + d.k * 0.6
        const size = dotSize + d.k * 1.8
        ctx.beginPath()
        ctx.arc(d.x + d.ox, d.y + d.oy, size, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${dotColor},${alpha})`
        ctx.fill()
      }
    }

    const loop = () => {
      if (visible) draw()
      raf = requestAnimationFrame(loop)
    }

    const onMove = (e) => {
      const rect = parent.getBoundingClientRect()
      mouse.x = e.clientX - rect.left
      mouse.y = e.clientY - rect.top
    }
    const onLeave = () => {
      mouse.x = -9999
      mouse.y = -9999
    }

    build()
    draw()

    const ro = new ResizeObserver(() => {
      build()
      draw()
    })
    ro.observe(parent)

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
    })
    io.observe(parent)

    if (!reduceMotion) {
      parent.addEventListener('pointermove', onMove)
      parent.addEventListener('pointerleave', onLeave)
      raf = requestAnimationFrame(loop)
    }

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      parent.removeEventListener('pointermove', onMove)
      parent.removeEventListener('pointerleave', onLeave)
    }
  }, [dotSize, spacing, dotColor, radius, strength, speed])

  return <canvas ref={canvasRef} aria-hidden="true" className="dot-canvas" />
}
