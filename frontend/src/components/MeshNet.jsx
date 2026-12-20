import { useEffect, useRef } from 'react'

// seeded random so the mesh keeps the same shape on resize
function mulberry32(seed) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Faint triangle mesh that lights up and bends away around the cursor.
 * It fills its parent element, so the parent needs position: relative.
 */
export default function MeshNet({
  color = '120,150,255', // "r,g,b" of the mesh lines
  gridSize = 60, // distance between points (smaller = denser)
  distortion = 0.3, // 0 - 0.5, how irregular the mesh is
  radius = 230, // reveal radius around the cursor
  push = 28, // how far nodes are pushed away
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

    let w = 0
    let h = 0
    let dpr = 1
    let cols = 0
    let rows = 0
    let bx = new Float32Array(0) // base x
    let by = new Float32Array(0) // base y
    let ox = new Float32Array(0) // offset x
    let oy = new Float32Array(0) // offset y
    let edges = new Uint32Array(0) // [a, b, a, b, ...]
    let raf = 0
    let visible = true
    let settled = true

    const mouse = { x: -9999, y: -9999, sx: -9999, sy: -9999, active: false }

    const build = () => {
      const rect = parent.getBoundingClientRect()
      dpr = isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
      w = rect.width
      h = rect.height
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`

      const s = isMobile ? gridSize * 1.15 : w < 640 ? gridSize * 0.9 : gridSize
      const rowH = s * 0.866 // triangular grid
      cols = Math.ceil(w / s) + 2
      rows = Math.ceil(h / rowH) + 2

      const n = cols * rows
      bx = new Float32Array(n)
      by = new Float32Array(n)
      ox = new Float32Array(n)
      oy = new Float32Array(n)

      const rand = mulberry32(1337)
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c
          const shift = r % 2 === 1 ? s / 2 : 0
          bx[i] = (c - 1) * s + shift + (rand() - 0.5) * s * distortion * 2
          by[i] = (r - 1) * rowH + (rand() - 0.5) * s * distortion * 2
        }
      }

      // triangle mesh edges
      const list = []
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c
          if (c + 1 < cols) list.push(i, i + 1) // right
          if (r + 1 < rows) {
            const odd = r % 2 === 1
            const dl = odd ? c : c - 1 // lower-left
            const dr = odd ? c + 1 : c // lower-right
            if (dl >= 0 && dl < cols) list.push(i, (r + 1) * cols + dl)
            if (dr >= 0 && dr < cols) list.push(i, (r + 1) * cols + dr)
          }
        }
      }
      edges = Uint32Array.from(list)
    }

    const BASE_ALPHA = 0.045

    const draw = () => {
      // smooth cursor follow
      if (mouse.active) {
        if (mouse.sx < -999) {
          mouse.sx = mouse.x
          mouse.sy = mouse.y
        }
        mouse.sx += (mouse.x - mouse.sx) * 0.18
        mouse.sy += (mouse.y - mouse.sy) * 0.18
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      const n = cols * rows
      const r2 = radius * radius

      // 1) push nodes away from the cursor (spring)
      let moving = false
      for (let i = 0; i < n; i++) {
        let tx = 0
        let ty = 0
        if (mouse.active) {
          const dx = bx[i] - mouse.sx
          const dy = by[i] - mouse.sy
          const d2 = dx * dx + dy * dy
          if (d2 < r2 && d2 > 0.01) {
            const d = Math.sqrt(d2)
            const f = Math.pow(1 - d / radius, 2)
            tx = (dx / d) * push * f
            ty = (dy / d) * push * f
          }
        }
        ox[i] += (tx - ox[i]) * 0.14
        oy[i] += (ty - oy[i]) * 0.14
        if (Math.abs(tx - ox[i]) + Math.abs(ty - oy[i]) > 0.08) moving = true
        else {
          ox[i] = tx
          oy[i] = ty
        }
      }
      settled = !moving && !mouse.active

      // 2) faint base mesh in one path
      const base = new Path2D()
      const revealed = [] // edges near the cursor

      for (let e = 0; e < edges.length; e += 2) {
        const a = edges[e]
        const b = edges[e + 1]
        const ax = bx[a] + ox[a]
        const ay = by[a] + oy[a]
        const bxp = bx[b] + ox[b]
        const byp = by[b] + oy[b]

        let near = false
        if (mouse.active) {
          const mx = (ax + bxp) / 2 - mouse.sx
          const my = (ay + byp) / 2 - mouse.sy
          near = mx * mx + my * my < r2
        }

        if (near) {
          revealed.push(e)
        } else {
          base.moveTo(ax, ay)
          base.lineTo(bxp, byp)
        }
      }

      ctx.lineWidth = 1
      ctx.strokeStyle = `rgba(${color},${BASE_ALPHA})`
      ctx.stroke(base)

      // 3) brighter mesh near the cursor
      for (let k = 0; k < revealed.length; k++) {
        const e = revealed[k]
        const a = edges[e]
        const b = edges[e + 1]
        const ax = bx[a] + ox[a]
        const ay = by[a] + oy[a]
        const bxp = bx[b] + ox[b]
        const byp = by[b] + oy[b]

        const mx = (ax + bxp) / 2 - mouse.sx
        const my = (ay + byp) / 2 - mouse.sy
        const d = Math.sqrt(mx * mx + my * my)
        const rv = Math.max(0, 1 - d / radius)
        const alpha = BASE_ALPHA + Math.pow(rv, 1.6) * 0.5

        ctx.strokeStyle = `rgba(${color},${alpha.toFixed(3)})`
        ctx.beginPath()
        ctx.moveTo(ax, ay)
        ctx.lineTo(bxp, byp)
        ctx.stroke()
      }

      // 4) small dots on nodes near the cursor
      if (mouse.active) {
        for (let i = 0; i < n; i++) {
          const px = bx[i] + ox[i]
          const py = by[i] + oy[i]
          const dx = px - mouse.sx
          const dy = py - mouse.sy
          const d2 = dx * dx + dy * dy
          if (d2 < r2) {
            const rv = 1 - Math.sqrt(d2) / radius
            ctx.fillStyle = `rgba(190,210,255,${(rv * 0.75).toFixed(3)})`
            ctx.beginPath()
            ctx.arc(px, py, 1 + rv * 1.3, 0, Math.PI * 2)
            ctx.fill()
          }
        }
      }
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
      mouse.active = true
      settled = false
      startLoop()
    }
    const onLeave = () => {
      mouse.active = false
      mouse.sx = -9999
      mouse.sy = -9999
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

    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting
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
  }, [color, gridSize, distortion, radius, push])

  return <canvas ref={canvasRef} aria-hidden="true" className="mesh-canvas" />
}
