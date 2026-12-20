import { useEffect, useRef } from 'react'

/**
 * 3D starfield that flies towards the viewer, with cursor parallax.
 * Fills its parent element (parent needs position: relative).
 */
export default function StarField({
  count = 900, // number of stars
  speed = 0.9, // flight speed (negative = reverse)
  trail = 5, // trail length (0 = no trail)
  twinkle = 0.35, // 0 - 1
  parallax = 180, // cursor parallax strength (0 = off)
  maxSize = 2.1, // size of the nearest stars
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
    const DEPTH = 1400
    const SPREAD = DEPTH * 0.95

    let w = 0
    let h = 0
    let dpr = 1
    let focal = 800
    let n = count
    let raf = 0
    let visible = true
    let last = performance.now()

    let sx = new Float32Array(0)
    let sy = new Float32Array(0)
    let sz = new Float32Array(0)
    let ph = new Float32Array(0)
    let tint = new Uint8Array(0)

    const cam = { x: 0, y: 0, tx: 0, ty: 0 }

    const spawn = (i, anywhere) => {
      sx[i] = (Math.random() * 2 - 1) * SPREAD
      sy[i] = (Math.random() * 2 - 1) * SPREAD
      sz[i] = anywhere ? Math.random() * DEPTH + 1 : DEPTH
      ph[i] = Math.random() * Math.PI * 2
      const r = Math.random()
      tint[i] = r < 0.72 ? 0 : r < 0.92 ? 1 : 2
    }

    const build = () => {
      const rect = parent.getBoundingClientRect()
      dpr = isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
      w = rect.width
      h = rect.height
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      focal = Math.max(w, h) * 0.6

      n = isMobile ? Math.min(160, Math.round(count * 0.2)) : w < 900 ? Math.round(count * 0.55) : count
      sx = new Float32Array(n)
      sy = new Float32Array(n)
      sz = new Float32Array(n)
      ph = new Float32Array(n)
      tint = new Uint8Array(n)
      for (let i = 0; i < n; i++) spawn(i, true)
    }

    const COLORS = ['255,255,255', '170,195,255', '200,180,255']

    const draw = (now) => {
      const dt = Math.min((now - last) / 16.667, 3)
      last = now

      cam.x += (cam.tx - cam.x) * 0.04
      cam.y += (cam.ty - cam.y) * 0.04

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.lineCap = 'round'

      const cx = w / 2
      const cy = h / 2
      const step = speed * dt * 4
      const t = now * 0.001

      for (let i = 0; i < n; i++) {
        if (!reduceMotion) sz[i] -= step

        if (sz[i] <= 1 || sz[i] > DEPTH) {
          spawn(i, false)
          if (speed < 0) sz[i] = 2
        }

        const z = sz[i]
        const k = focal / z
        const px = cx + (sx[i] - cam.x) * k
        const py = cy + (sy[i] - cam.y) * k

        if (px < -20 || px > w + 20 || py < -20 || py > h + 20) {
          spawn(i, false)
          if (speed < 0) sz[i] = 2
          continue
        }

        const depthN = 1 - z / DEPTH // 0 far, 1 near
        const size = 0.25 + depthN * maxSize
        const fade = Math.min(1, depthN * 2.4)
        const tw = 1 - twinkle + twinkle * (0.5 + 0.5 * Math.sin(t * 2.2 + ph[i]))
        const alpha = Math.max(0, Math.min(1, fade * tw))
        const color = `rgba(${COLORS[tint[i]]},${alpha.toFixed(3)})`

        if (trail > 0 && !reduceMotion && !isMobile) {
          const z2 = z + step * trail * (0.6 + depthN)
          const k2 = focal / z2
          const qx = cx + (sx[i] - cam.x) * k2
          const qy = cy + (sy[i] - cam.y) * k2
          ctx.strokeStyle = color
          ctx.lineWidth = size
          ctx.beginPath()
          ctx.moveTo(qx, qy)
          ctx.lineTo(px, py)
          ctx.stroke()
        } else {
          ctx.fillStyle = color
          const r = size * (isMobile ? 1.1 : 1.2)
          ctx.fillRect(px - r * 0.5, py - r * 0.5, r, r)
        }
      }
    }

    const startLoop = () => {
      if (reduceMotion || raf || !visible || document.hidden) return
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
      draw(now)
      raf = requestAnimationFrame(loop)
    }

    const onMove = (e) => {
      if (!parallax) return
      const rect = parent.getBoundingClientRect()
      cam.tx = ((e.clientX - rect.left) / rect.width - 0.5) * parallax
      cam.ty = ((e.clientY - rect.top) / rect.height - 0.5) * parallax
    }

    const onVisibility = () => {
      if (document.hidden) stopLoop()
      else startLoop()
    }

    build()
    draw(performance.now())

    let resizeTimer = 0
    const ro = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        build()
        draw(performance.now())
      }, 150)
    })
    ro.observe(parent)

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) startLoop()
      else stopLoop()
    })
    io.observe(parent)

    if (!reduceMotion) {
      if (!isMobile) window.addEventListener('pointermove', onMove, { passive: true })
      document.addEventListener('visibilitychange', onVisibility)
      startLoop()
    }

    return () => {
      stopLoop()
      window.clearTimeout(resizeTimer)
      ro.disconnect()
      io.disconnect()
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [count, speed, trail, twinkle, parallax, maxSize])

  return <canvas ref={canvasRef} aria-hidden="true" className="star-canvas" />
}
