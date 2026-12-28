// The illustrations. One pool of squares (disk blocks) is rearranged from scene to scene; lines tie files to blocks.
// Everything is a function of u: whole part = section, .0 to .7 = its story, .7 to 1 = the way to the next one.
const TAU = Math.PI * 2,
  N = 978,
  HOLD = 0.7
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  lin = (x, a, b) => clamp((x - a) / (b - a)),
  ramp = (x, a, b) => {
    const t = lin(x, a, b)
    return t * t * (3 - 2 * t)
  }
const mix = (a, b, t) => a + (b - a) * t,
  mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)],
  hash = i => {
    const x = Math.sin(i * 127.1 + 11.7) * 43758.5453
    return x - Math.floor(x)
  }
const back = t => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2)
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const RED = hex('#d5082b'),
  HOT = hex('#ff3350'),
  WINE = hex('#2b0613'),
  DEEP = hex('#1c030b'),
  INK = hex('#26040f'),
  WHITE = [255, 255, 255],
  GREY = hex('#a9a2a6'),
  DIM = hex('#6d4350'),
  PINK = hex('#ffc2ca'),
  ROOT = hex('#e8a9b4')
const LEAF = ['#0a7a55', '#0f9468', '#38b587'].map(hex),
  MINT = ['#7fe3b8', '#a5efcf', '#5fce9f'].map(hex),
  PALE = ['#ffffff', '#ffe0e4', '#ffc9d0'].map(hex)
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`

export function stage(canvas) {
  const g = canvas.getContext('2d')
  let W = 1,
    H = 1,
    S = [],
    dpr = 1,
    ground = 1e5,
    vis = 1,
    pairs = []

  // ---------- drawing kit
  const trace = p => {
    const l = [0]
    for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))
    return { p, l, len: l[l.length - 1] }
  }
  const curve = (x0, y0, x1, y1, k = 0.5, n = 20) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n,
        s = 1 - t,
        m = (y1 - y0) * k
      return [
        s * s * s * x0 + 3 * s * s * t * x0 + 3 * s * t * t * x1 + t * t * t * x1,
        s * s * s * y0 + 3 * s * s * t * (y0 + m) + 3 * s * t * t * (y1 - m) + t * t * t * y1,
      ]
    })
  const at = (r, f) => {
    const d = clamp(f) * r.len
    let i = 1
    while (i < r.l.length - 1 && r.l[i] < d) i++
    const t = (d - r.l[i - 1]) / (r.l[i] - r.l[i - 1] || 1)
    return [mix(r.p[i - 1][0], r.p[i][0], t), mix(r.p[i - 1][1], r.p[i][1], t)]
  }
  const line = (r, a, b, w, c, al = 1) => {
    a = clamp(a)
    b = clamp(b)
    if (vis < 1) {
      al = vis > 0 ? clamp(al / vis) : 0
      b = Math.min(b, a + (b - a) * vis)
    }
    if (b <= a || al <= 0) return
    g.beginPath()
    g.moveTo(...at(r, a))
    for (let i = 0; i < r.p.length; i++) if (r.l[i] > a * r.len && r.l[i] < b * r.len) g.lineTo(...r.p[i])
    g.lineTo(...at(r, b))
    g.lineWidth = w
    g.lineCap = 'round'
    g.lineJoin = 'round'
    if (c === INK || c === RED) {
      const k = g.createLinearGradient(0, ground - 0.5, 0, ground + 0.5)
      k.addColorStop(0, css(c, al))
      k.addColorStop(1, css(c === INK ? ROOT : HOT, al))
      g.strokeStyle = k
    } else g.strokeStyle = css(c, al)
    g.stroke()
  }
  const pulse = (r, f, w, c, al = 1, tail = 0.09) => f > 0 && f < 1 + tail && line(r, f - tail, f, w, c, al)
  const box = (x, y, w, h, r, c, al = 1, edge, ew = 1.5) => {
    if (al <= 0 || w <= 0 || h <= 0) return
    g.beginPath()
    g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2))
    if (c) {
      g.fillStyle = css(c, al)
      g.fill()
    }
    if (edge) {
      g.lineWidth = ew
      g.strokeStyle = css(edge, al)
      g.stroke()
    }
  }
  const dot = (x, y, r, c, al = 1, edge, ew = 2) => {
    if (r <= 0 || al <= 0) return
    g.beginPath()
    g.arc(x, y, r, 0, TAU)
    if (c) {
      g.fillStyle = css(c, al)
      g.fill()
    }
    if (edge) {
      g.lineWidth = ew
      g.strokeStyle = css(edge, al)
      g.stroke()
    }
  }
  const FONT = {
    sans: '"Funnel Sans",system-ui,sans-serif',
    big: '"Funnel Display",system-ui,sans-serif',
    mono: '"Martian Mono",ui-monospace,Menlo,monospace',
  }
  const text = (s, x, y, size, c, { f = 'sans', w = 500, al = 1, to = 'left', max } = {}) => {
    if (al <= 0) return 0
    g.font = `${w} ${size}px ${FONT[f]}`
    g.textAlign = to
    g.textBaseline = 'alphabetic'
    g.fillStyle = css(c, al)
    if (max) {
      const m = g.measureText(s).width
      if (m > max) g.font = `${w} ${(size * max) / m}px ${FONT[f]}`
    }
    g.fillText(s, x, y)
    return g.measureText(s).width
  }
  const pill = (s, x, y, size, bg, fg, al = 1, to = 'center', f = 'mono') => {
    g.font = `500 ${size}px ${FONT[f]}`
    const w = g.measureText(s).width + size * 1.5,
      h = size * 2.1,
      l = to === 'center' ? x - w / 2 : to === 'right' ? x - w : x
    box(l, y - h / 2, w, h, h / 2.6, bg, al)
    text(s, l + size * 0.75, y + size * 0.36, size, fg, { f, al })
    return w
  }
  const tick = (x, y, r, al, c = LEAF[0]) => {
    dot(x, y, r, c, al)
    g.beginPath()
    g.moveTo(x - r * 0.42, y + r * 0.02)
    g.lineTo(x - r * 0.1, y + r * 0.34)
    g.lineTo(x + r * 0.46, y - r * 0.32)
    g.lineWidth = r * 0.24
    g.strokeStyle = css(WHITE, al)
    g.lineCap = g.lineJoin = 'round'
    g.stroke()
  }

  // ---------- the tree: a bundle of lines, one per tip, and rows of blocks for a crown
  const arc = (cx, cy, rx, ry, n) => {
    const m = 160,
      p = [],
      l = [0],
      pad = 0.03
    for (let i = 0; i <= m; i++) {
      const a = Math.PI * (1 + pad) - (i / m) * Math.PI * (1 + 2 * pad)
      p.push([Math.cos(a) * rx, -Math.sin(a) * ry, Math.atan2(-Math.sin(a) * rx, Math.cos(a) * ry)])
      if (i) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))
    }
    let j = 1
    return Array.from({ length: n }, (_, k) => {
      const d = ((k + 0.5) / n) * l[m]
      while (l[j] < d) j++
      return { x: cx + p[j][0], y: cy + p[j][1], rot: p[j][2] + Math.PI / 2 }
    })
  }
  const arcLen = (rx, ry) => Math.PI * Math.sqrt((rx * rx + ry * ry) / 2)
  function crown(cx, cy, R, rows, sz, inner = 0.7) {
    const L = []
    for (let k = 0; k < rows; k++) {
      const f = rows > 1 ? k / (rows - 1) : 1,
        rx = R * mix(inner, 1, f),
        ry = R * mix(inner * 0.5, 0.82, f),
        n = Math.max(3, Math.round(arcLen(rx, ry) / (sz * 1.34)))
      for (const p of arc(cx, cy, rx, ry, n)) L.push({ ...p, s: sz, f })
    }
    return L
  }
  function tree({ cx, base, H, R, n = 9, lw = 4, gap = lw * 1.75, rows = 6, sz = R * 0.066, roots, from }) {
    const cy = base - H,
      lines = []
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (1 - (i + 0.5) / n),
        tx = cx + Math.cos(a) * R * 0.66,
        ty = cy - Math.sin(a) * R * 0.3,
        bx = (from ? from.x : cx) + (i - (n - 1) / 2) * gap,
        foot = from ? from.y : base,
        yf = Math.min(foot, ty + Math.abs(tx - bx) * 0.8 + R * 0.22),
        p = []
      if (roots) {
        const r = roots(i, bx)
        if (r) p.push(...curve(r[0], r[1], bx, base, 0.55).slice(0, -1))
      }
      p.push([bx, foot])
      if (yf < foot - 1) p.push([bx, yf])
      p.push(...curve(bx, Math.min(yf, foot), tx, ty, 0.5).slice(1))
      lines.push(trace(p))
    }
    return { lines, crown: crown(cx, cy, R, rows, sz), cx, cy, R, lw }
  }
  const grown = (T, v, c, al = 1, node = c) => {
    for (const r of T.lines) {
      line(r, 0, v * 1.02, T.lw, c, al)
      if (v > 0.97) dot(...r.p[r.p.length - 1], T.lw * 0.95, node, al)
    }
  }
  const sap = (T, time, c, speed = 0.16, al = 1) =>
    T.lines.forEach((r, i) => pulse(r, (time * speed + hash(i + r.len) * 1.7) % 1.7, T.lw * 0.72, c, al))

  // ---------- squares: every scene fills a list of N; the ones it doesn't need hide behind the ones it does
  const sq = (x, y, s, c, o = {}) => ({ x, y, s, c, rot: 0, r: 0.24, a: 1, ...o })
  const fill = L => {
    const n = L.length
    return Array.from({ length: N }, (_, i) => (i < n ? L[i] : { ...L[(i * 7) % n], a: 0 }))
  }
  const tone = (set, i) => set[hash(i) < 0.5 ? 0 : hash(i + 9) < 0.6 ? 1 : 2]

  const scenes = [
    // 0. one trunk, warm branches, one disk
    (A, small) => {
      const base = A.y + A.h * (small ? 0.74 : 0.79),
        R = Math.min(A.w * 0.3, A.h * (small ? 0.33 : 0.31), (A.h * 0.74 - 34) / 2.28),
        cx = A.x + A.w * 0.5,
        lw = Math.max(2, R * 0.017),
        c = Math.max(9, R * 0.098),
        cols = Math.floor(Math.min(A.w * 0.98, R * 3.7) / (c * 1.28)),
        x0 = cx - (cols - 1) * c * 0.64,
        y0 = base + Math.max(34, A.h * 0.075)
      const main = tree({
        cx,
        base,
        H: R * 1.46,
        R,
        n: 11,
        lw,
        sz: R * 0.064,
        roots: i => [x0 + Math.round(mix(1, cols - 2, i / 10)) * c * 1.28, y0 - c * 0.55],
      })
      const kid = side =>
          tree({
            cx: cx + side * R * 1.2,
            base: base - R * 0.22,
            H: R * 0.42,
            R: R * 0.43,
            n: 5,
            lw: lw * 0.95,
            rows: 4,
            sz: R * 0.058,
            from: { x: cx + side * lw * 6.5, y: base },
          }),
        kids = [kid(-1), kid(1)]
      const L = main.crown.map((p, i) => sq(p.x, p.y, p.s, tone(PALE, i), { rot: p.rot, pop: 0.52 + 0.42 * hash(i) * 0.6 + 0.15 * p.f })),
        m = L.length
      kids.forEach((k, j) =>
        k.crown.forEach((p, i) =>
          L.push(
            sq(p.x, p.y, p.s, hash(i * 3 + j * 50) > 0.9 ? INK : tone(PALE, i + 5), { rot: p.rot, pop: 1.25 + j * 0.22 + 0.3 * hash(i) }),
          ),
        ),
      )
      for (let r = 0; r < 3; r++)
        for (let i = 0; i < cols; i++)
          L.push(
            sq(x0 + i * c * 1.28, y0 + r * c * 1.28, c, mixc(RED, HOT, hash(i + r * 40)), { pop: 0.05 + 0.3 * hash(i + r * 9), disk: 1 }),
          )
      return {
        sky: RED,
        fg: WHITE,
        soil: [0, base, W, H + 40, 0],
        sq: fill(L),
        at: (o, i, t, time, intro) => {
          const p = back(lin(intro, o.pop, o.pop + 0.2))
          o.s *= p * (o.disk ? 1 : 1 + 0.05 * Math.sin(time * 1.3 + o.x * 0.02 + o.y * 0.013))
        },
        art(t, v, time, intro) {
          for (const [j, k] of kids.entries()) {
            grown(k, ramp(intro, 1 + j * 0.22, 1.4 + j * 0.22), WHITE, v)
            if (intro > 2) sap(k, time, RED, 0.22, v)
          }
          grown(main, ramp(intro, 0, 0.8), INK, v, INK)
          if (intro > 1) sap(main, time, HOT, 0.15, v)
          const q = ramp(intro, 1.7, 2) * v,
            f = small ? 12 : 14
          pill('main', cx, main.cy - R * 0.82 - f * 2.1, f, INK, WHITE, ramp(intro, 0.8, 1.1) * v)
          kids.forEach((k, j) => pill(j ? 'dark-mode' : 'fix-login', k.cx, k.cy + R * 0.13 + f * 1.4, f, WHITE, INK, q))
          text('one set of blocks on disk, three folders', cx, y0 + c * 3.55 + f, f + 1, PINK, { to: 'center', al: q, max: A.w })
        },
      }
    },

    // 1. six copies against six branches, on the same scale: a square is 10 MB
    (A, small) => {
      const base = A.y + A.h * (small ? 0.43 : 0.5),
        lw = A.w * (small ? 0.6 : 0.56),
        pw = lw / 7,
        top = small ? 13 : 15,
        deep = A.y + A.h - base - 16,
        [cell, C, RW] = [2, 3, 4, 5]
          .map(c => [Math.min((pw * 0.82) / c, deep / (Math.ceil(52 / c) + 0.6)), c, Math.ceil(52 / c)])
          .sort((a, b) => b[0] - a[0])[0],
        rx = A.x + lw + A.w * 0.05,
        rw = A.x + A.w - rx,
        cx = rx + rw * 0.53,
        mr = Math.min(pw * 0.43, A.h * 0.085),
        th = A.h * (small ? 0.12 : 0.15),
        L = []
      const plain = Array.from({ length: 6 }, (_, j) =>
        tree({ cx: A.x + pw * (j + 1.6), base, H: th, R: mr, n: 3, lw: small ? 1.6 : 3, rows: 2, sz: mr * 0.25 }),
      )
      const old = tree({ cx: A.x + pw * 0.5, base, H: th * 1.12, R: mr * 1.12, n: 3, lw: small ? 1.6 : 3, rows: 2, sz: mr * 0.26 }),
        step = rw / 7.0,
        big = Math.min(step * 1.25, A.h * 0.1),
        kr = Math.min(step * 0.5, mr * 1.1),
        main = tree({ cx, base, H: A.h * (small ? 0.19 : 0.235), R: big, n: 5, lw: small ? 1.6 : 3, rows: 3, sz: big * 0.15 })
      const kids = Array.from({ length: 6 }, (_, j) => {
        const s = j % 2 ? 1 : -1,
          k = 3 - (j >> 1)
        return tree({
          cx: cx + s * k * step,
          base: base - A.h * 0.02,
          H: A.h * [0, 0.045, 0.125, 0.07][k],
          R: kr,
          n: 3,
          lw: small ? 1.4 : 2.6,
          rows: 2,
          sz: kr * 0.25,
          from: { x: cx + s * (small ? 6 : 12) * (1 + k * 0.35), y: base },
        })
      })
      plain.forEach((T, j) => {
        for (let i = 0; i < 52; i++)
          L.push(
            sq(T.cx + ((i % C) - (C - 1) / 2) * cell, base + 12 + cell * 0.5 + (RW - 1 - ((i / C) | 0)) * cell, cell * 0.84, GREY, {
              j,
              k: 'fall',
              q: i / 52,
              r: 0.2,
            }),
          )
      })
      for (const x of [old.cx, cx])
        for (let i = 0; i < 52; i++)
          L.push(
            sq(
              x + ((i % C) - (C - 1) / 2) * cell,
              base + 12 + cell * 0.5 + (RW - 1 - ((i / C) | 0)) * cell,
              cell * 0.84,
              MINT[hash(i) < 0.6 ? 0 : 1],
              { r: 0.2 },
            ),
          )
      old.crown.forEach((p, i) => L.push(sq(p.x, p.y, p.s, tone(LEAF, i), { rot: p.rot })))
      const ox = cx + cell * (C / 2 + 1.6)
      for (let i = 0; i < 5; i++)
        L.push(sq(ox + (i % 2) * cell, base + 12 + cell * 0.5 + (RW - 1 - (i >> 1)) * cell, cell * 0.84, HOT, { k: 'own', q: i, r: 0.2 }))
      plain.forEach((T, j) => T.crown.forEach((p, i) => L.push(sq(p.x, p.y, p.s, GREY, { rot: p.rot, j, k: 'leaf', q: hash(i) }))))
      main.crown.forEach((p, i) => L.push(sq(p.x, p.y, p.s, tone(LEAF, i), { rot: p.rot })))
      kids.forEach((T, j) => T.crown.forEach((p, i) => L.push(sq(p.x, p.y, p.s, tone(LEAF, i), { rot: p.rot, j, k: 'leaf', q: hash(i) }))))
      const p = (t, j) => clamp(((t - 0.04) / 0.8) * 6 - j)
      return {
        sky: WHITE,
        fg: INK,
        soil: [0, base, W, H + 40, 0],
        sq: fill(L),
        at(o, i, t) {
          if (o.k === 'fall') {
            const e = lin(p(t, o.j), 0.3 + o.q * 0.5, 0.5 + o.q * 0.5)
            o.y -= (1 - e * e) * A.h * 0.1
            o.a *= e > 0 ? 1 : 0
          } else if (o.k === 'leaf') o.s *= back(lin(p(t, o.j), 0.25 + o.q * 0.3, 0.5 + o.q * 0.3))
          else if (o.k === 'own') {
            let n = 0
            for (let j = 0; j < 6; j++) n += lin(p(t, j), 0.5, 0.9)
            const f = clamp(n * 0.733 - o.q)
            o.w = f
            o.a *= f > 0 ? 1 : 0
          }
        },
        art(t, v) {
          let a = 0,
            b = 0
          for (let j = 0; j < 6; j++) {
            const q = p(t, j)
            grown(plain[j], ramp(q, 0, 0.4), GREY, v)
            grown(kids[j], ramp(q, 0, 0.5), RED, v)
            a += lin(q, 0.3, 1)
            b += lin(q, 0.5, 0.9)
          }
          grown(main, 1, INK, v)
          grown(old, 1, INK, v)
          const f = small ? 12 : 15,
            B = small ? 30 : 56,
            gb = 521 * a,
            y = A.y + (small ? 12 : 16),
            n = Math.round(a),
            of = ` for ${n} worktree${n === 1 ? '' : 's'}`
          text('git worktree add', A.x, y, f, INK, { f: 'mono', al: v })
          const w = text(gb >= 1000 ? (gb / 1000).toFixed(1) + ' GB' : Math.round(gb) + ' MB', A.x - 2, y + B, B, INK, {
            f: 'big',
            w: 800,
            al: v,
          })
          if (!small) text(of, A.x + w + 4, y + B, f + 1, INK, { al: v })
          text('bloodtree new', rx, y, f, INK, { f: 'mono', al: v })
          const w2 = text(Math.round(7.33 * b) + ' MB', rx - 2, y + B, B, RED, { f: 'big', w: 800, al: v })
          if (!small) text(of, rx + w2 + 4, y + B, f + 1, INK, { al: v })
          const lx = ox + cell * 2.1,
            ly = base + 12 + cell * (RW - 0.4),
            room = A.x + A.w - lx
          if (small) text('new disk, one square is 10 MB', A.x, y + B + 20, 13, INK, { al: v })
          else {
            text('all 6 branches', lx, ly, f + 1, WHITE, { al: v, w: 600, max: room })
            text('one square', lx, base + 34, f, PINK, { al: v, max: room })
            text('is 10 MB', lx, base + 34 + f * 1.4, f, PINK, { al: v, max: room })
            text('main,', cx - cell * 2.4, base + 34, f, PINK, { al: v, to: 'right' })
            text('already there', cx - cell * 2.4, base + 34 + f * 1.4, f, PINK, { al: v, to: 'right' })
          }
        },
      }
    },

    // 2. files are ends of lines; blocks are the other end
    (A, small) => {
      const cw = A.w * 0.475,
        ch = Math.min(A.h * 0.3, small ? 124 : 190),
        cy = A.y + (small ? 34 : 52),
        y0 = A.y + A.h * (small ? 0.6 : 0.61),
        bw = (A.w * 0.94) / 13,
        bs = Math.min(bw * 0.82, 62),
        by = y0 + (A.y + A.h - y0) * (small ? 0.46 : 0.42),
        files = [
          ['login.ts', 3],
          ['node_modules', 6],
          ['.next', 3],
        ],
        f = small ? 9.5 : 13
      const cards = [A.x, A.x + A.w - cw],
        bx = i => A.x + A.w * 0.03 + bw * (i + 0.5),
        L = [],
        owner = []
      let q = 0
      files.forEach(([, n], k) => {
        for (let i = 0; i < n; i++) owner[q++] = [k, i, n]
      })
      const ends = cards.map((x, c) =>
        owner.map(([k, i, n], b) => {
          const px = x + cw * (0.18 + 0.32 * k),
            sx = px + (i - (n - 1) / 2) * (small ? 3.4 : 8)
          return trace(curve(sx, cy + ch, bx(b) + (c ? 1 : -1) * bs * 0.16, by - bs / 2, 0.55, 26))
        }),
      )
      const own = trace(curve(cards[1] + cw * 0.18, cy + ch, bx(12), by - bs / 2, 0.55, 26)),
        rope = trace(
          curve(cards[0] + cw, 0, cards[1], 0).map((_, i, a) => [mix(cards[0] + cw, cards[1], i / (a.length - 1)), cy + ch * 0.5]),
        )
      for (let i = 0; i < 12; i++) L.push(sq(bx(i), by, bs, MINT[[1, 0, 2][owner[i][0]]], { r: 0.2, n: i }))
      L.push(sq(bx(12), by, bs, HOT, { r: 0.2, n: 12 }))
      return {
        sky: WHITE,
        fg: INK,
        soil: [small ? 0 : A.x - A.w * 0.02, y0, small ? W : W + 40, H + 40, small ? 0 : 36],
        sq: fill(L),
        at(o, i, t) {
          if (o.n === 12) {
            const e = ramp(t, 0.44, 0.56)
            o.x = mix(bx(1), bx(12), e)
            o.y = by - Math.sin(e * Math.PI) * bs * 1.5
            o.s *= e > 0 ? 1 : 0
            o.a *= t > 0.43 ? 1 : 0
          } else if (t < 0.28) o.s *= 1 + 0.12 * Math.sin(Math.PI * lin(t, 0.12 + o.n * 0.008, 0.22 + o.n * 0.008))
        },
        art(t, v, time) {
          const grow = ramp(t, 0.03, 0.16),
            wrote = ramp(t, 0.44, 0.56),
            cut = lin(t, 0.72, 0.95),
            shake = cut > 0.25 && cut < 0.5 ? Math.sin(cut * 90) * 4 : 0
          ends[0].forEach((r, b) => {
            line(r, 0, v, small ? 1.4 : 2.6, INK, v * 0.85)
          })
          const cg = ramp(t, 0.12, 0.28)
          ends[1].forEach((r, b) => {
            const lost = b === 1 ? 1 - wrote : 1
            line(r, 0, cg * lost, small ? 1.4 : 2.6, b === 1 && t > 0.36 ? HOT : RED, v * (cut > 0.25 && b < 3 ? 0.5 : 1))
          })
          if (wrote > 0) line(own, 0, wrote, small ? 2.4 : 4.5, HOT, v)
          line(rope, 0, grow, small ? 2.5 : 5, RED, v)
          const card = (x, name, c, al, hot) => {
            box(x, cy, cw, ch, small ? 9 : 16, WHITE, al, c, small ? 1.6 : 2.6)
            box(x, cy, cw, small ? 22 : 38, small ? 9 : 16, c, al)
            g.fillStyle = css(c, al)
            g.fillRect(x, cy + (small ? 12 : 20), cw, small ? 10 : 18)
            text(name, x + (small ? 9 : 16), cy + (small ? 15 : 25), small ? 11 : 15, WHITE, { f: 'mono', al })
            files.forEach(([n, k], i) => {
              const px = x + cw * (0.18 + 0.32 * i),
                pw = cw * 0.285,
                py = cy + (small ? 32 : 56),
                ph = ch - (small ? 40 : 72),
                on = hot && i === 0
              box(px - pw / 2, py, pw, ph, small ? 5 : 9, on ? PINK : [247, 241, 243], al, on ? RED : null)
              text(n, px, py + ph - (small ? 7 : 12), f, on ? RED : INK, { f: 'mono', to: 'center', al, max: pw * 0.9 })
              if (i === 0)
                for (let l = 0; l < 4; l++) {
                  const w = [0.62, 0.42, 0.7, 0.34][l] * pw * 0.9,
                    ed = on && l === 1
                  box(
                    px - pw * 0.38,
                    py + ph * (0.12 + l * 0.13),
                    ed ? w * mix(0.3, 1.6, ramp(t, 0.37, 0.46)) : w,
                    Math.max(2, ph * 0.06),
                    3,
                    ed ? RED : mixc(INK, WHITE, 0.55),
                    al,
                  )
                }
              else
                for (let l = 0; l < 9; l++)
                  box(
                    px - pw * 0.3 + (l % 3) * pw * 0.22,
                    py + ph * 0.1 + ((l / 3) | 0) * pw * 0.2,
                    pw * 0.15,
                    pw * 0.15,
                    2,
                    LEAF[(l + i) % 3],
                    al,
                  )
            })
          }
          card(cards[0], 'main', INK, v)
          g.save()
          g.translate(shake, 0)
          card(cards[1] + (1 - grow) * 26, 'fix-login', RED, v * grow, t > 0.36)
          g.restore()
          const note =
            t < 0.36
              ? ['12 blocks, two folders, 0 new', PINK]
              : t < 0.72
                ? ['1 new block. main keeps the old one', WHITE]
                : ['this block exists nowhere else', WHITE]
          text(note[0], A.x + A.w * 0.03, by + bs * 0.5 + (small ? 24 : 46), small ? 14 : 23, note[1], { al: v, w: 600 })
          text('disk', A.x + A.w * 0.03, y0 + (small ? 18 : 30), small ? 12 : 15, PINK, { al: v })
          if (cut > 0) {
            const cx = cards[1] + cw / 2
            pill('bloodtree rm fix-login', cx, cy - (small ? 16 : 26), small ? 9.5 : 13, INK, WHITE, v * ramp(cut, 0, 0.1))
            const s = back(lin(cut, 0.45, 0.62))
            if (s > 0) {
              g.save()
              g.translate(cx, cy + ch * 0.56)
              g.rotate(-0.07)
              g.scale(s, s)
              box(-cw * 0.36, small ? -17 : -31, cw * 0.72, small ? 34 : 62, 8, RED, v, WHITE, 3)
              text('refused', 0, small ? 7 : 12, small ? 20 : 36, WHITE, { f: 'big', w: 800, to: 'center', al: v })
              g.restore()
            }
            const z = (time * 0.9) % 1
            dot(bx(12), by, bs * mix(0.6, 1.05, z), null, v * (1 - z) * ramp(cut, 0.45, 0.6), HOT, 3)
          }
        },
      }
    },

    // 3. the scroll is the clock: 434 packages one by one, or all at once
    (A, small) => {
      const col = 31,
        row = 14,
        tall = A.w / A.h < 1.35,
        bw = tall ? A.w : A.w * 0.465,
        c = Math.min(bw / col, (tall ? A.h / 2 - 106 : A.h - 170) / row),
        gw = c * col,
        off = tall ? 30 : 44 + Math.max(0, A.h - 170 - c * row) * 0.45,
        spots = tall
          ? [
              [A.x, A.y + off],
              [A.x, A.y + A.h * 0.5 + off],
            ]
          : [
              [A.x, A.y + off],
              [A.x + A.w - gw, A.y + off],
            ],
        L = [],
        T = t => lin(t, 0.05, 0.92) * 10.6,
        f = small ? 12.5 : 16
      spots.forEach(([x, y], b) => {
        for (let i = 0; i < 434; i++)
          L.push(
            sq(x + ((i % col) + 0.5) * c, y + (((i / col) | 0) + 0.5) * c, c * 0.8, b ? MINT[hash(i) < 0.6 ? 0 : 1] : PINK, { b, n: i }),
          )
      })
      const order = Array.from({ length: 434 }, (_, i) => i).sort((a, b) => hash(a) - hash(b)),
        rank = []
      order.forEach((i, k) => (rank[i] = k / 434))
      const lanes = [
        [
          'git worktree add',
          [
            ['npm ci', 5.3],
            ['next build', 4.9],
          ],
          '10 s',
        ],
        [
          'bloodtree new',
          [
            ['clone', 0.7],
            ['next build', 5.3],
          ],
          '6.1 s',
        ],
      ]
      return {
        sky: WINE,
        fg: WHITE,
        soil: [0, -30, W, H + 40, 0],
        sq: fill(L),
        at(o, i, t) {
          const s = T(t),
            y = o.y
          if (o.b === 0) {
            const e = lin(s, rank[o.n] * 4.9, rank[o.n] * 4.9 + 0.45)
            o.y -= (1 - e) * (1 - e) * (small ? 60 : 130)
            o.a *= e
            if (s > 5.3) wave(o, (s - 5.3) / 4.9)
          } else {
            const e = ramp(s, (o.n % 31) * 0.008, 0.35 + (o.n % 31) * 0.011)
            o.c = mixc(DIM, o.c, e)
            o.s *= 1 + 0.25 * Math.sin(e * Math.PI)
            if (s > 0.7) wave(o, (s - 0.7) / 5.3)
          }
        },
        art(t, v) {
          const s = T(t)
          lanes.forEach(([name, parts, total], b) => {
            const [x, y] = spots[b],
              by = y + c * row + (small ? 12 : 24),
              k = gw / 10.3,
              bh = small ? 12 : 26
            box(x - 6, y - 6, gw + 12, c * row + 12, 9, DEEP, v)
            for (let i = 0; i < 434; i++)
              if (b === 0 || s < 0.4) {
                g.fillStyle = css(DIM, v * 0.28)
                const q = c * 0.22
                g.fillRect(x + ((i % col) + 0.5) * c - q / 2, y + (((i / col) | 0) + 0.5) * c - q / 2, q, q)
              }
            text(name, x, y - (small ? 13 : 20), f, WHITE, { f: 'mono', al: v })
            let e = 0
            for (const [i, [n, d]] of parts.entries()) {
              const g1 = clamp((s - e) / d),
                px = x + e * k
              box(px, by, d * k - 3, bh, 5, DEEP, v)
              box(px, by, (d * k - 3) * g1, bh, 5, i ? DIM : b ? MINT[0] : HOT, v)
              const wide = !b
              if (wide) text(`${n} ${d} s`, px, by + bh + f + 6, f - 1, WHITE, { al: v })
              e += d
            }
            if (b) text('clone 0.7 s, next build 5.3 s', x, by + bh + f + 6, f - 1, WHITE, { al: v })
            const got = Math.round(clamp(s / 5.3) * 434),
              say = b
                ? s < 0.05
                  ? 'already in main'
                  : s < 0.7
                    ? 'cloning the folder'
                    : s < 6
                      ? 'building'
                      : 'ready'
                : s < 5.3
                  ? `installing ${got} of 434`
                  : s < 10.2
                    ? 'building'
                    : 'ready'
            text(say, x + gw, by + bh + (gw < 540 ? 2.4 : 1) * f + 6, f - 1, say === 'ready' ? MINT[0] : PINK, {
              to: 'right',
              al: v,
              w: 600,
            })
            const end = e,
              dn = ramp(s, end, end + 0.25)
            text(
              dn > 0 ? total : Math.min(s, end).toFixed(1) + ' s',
              x + gw,
              y - (small ? 10 : 14),
              small ? 24 : 42,
              dn > 0 && b ? MINT[0] : WHITE,
              { f: 'big', w: 800, to: 'right', al: v },
            )
          })
        },
      }
      function wave(o, q) {
        if (q <= 0 || q >= 1) return
        const d = Math.abs((o.n % 31) / 31 - ((q * 3) % 1.15))
        if (d < 0.09) ((o.c = mixc(o.c, WHITE, 1 - d / 0.09)), (o.s *= 1.12))
      }
    },

    // 4. a cut trunk: 489 crates in rings
    (A, small) => {
      const col = A.w / A.h < 1.3,
        R = col ? Math.min(A.w * 0.28, A.h * 0.205) : Math.min((A.w / 2 - 128) / 2.5, A.h * 0.4),
        ys = col ? [A.y + A.h * 0.25, A.y + A.h * 0.75] : [A.y + A.h * 0.5, A.y + A.h * 0.5],
        xs = col ? [A.x + R * 1.2, A.x + R * 1.2] : [A.x + R * 1.14, A.x + A.w / 2 + R * 1.2 + 6],
        rings = Array.from({ length: 12 }, (_, k) => Math.round(6.27 * (k + 1)))
      rings[11] += 488 - rings.reduce((a, b) => a + b)
      const cells = [[0, 0, 0, 0]]
      rings.forEach((n, k) => {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + k * 0.7
          cells.push([a, (k + 1) / 12.6, k + 1, i / n])
        }
      })
      const wob = (a, k) => 1 + k * (0.028 * Math.sin(a * 3 + 1) + 0.018 * Math.sin(a * 5 + 2)),
        sz = (R / 12.6) * 0.74,
        L = [],
        T = t => lin(t, 0.05, 0.92) * 78,
        hot = cells.length - 22
      xs.forEach((x, b) =>
        cells.forEach(([a, r, k, w], i) =>
          L.push(
            sq(x + Math.cos(a) * r * R * wob(a, r), ys[b] + Math.sin(a) * r * R * wob(a, r), sz, b ? tone(LEAF, i) : [228, 220, 223], {
              rot: a,
              b,
              n: i,
              at: (r + w * 0.05) / 1.05,
            }),
          ),
        ),
      )
      return {
        sky: WHITE,
        fg: INK,
        soil: [0, H + 30, W, H + 60, 0],
        sq: fill(L),
        at(o, i, t) {
          const s = T(t)
          if (o.b === 0) {
            const d = s - o.at * 70
            if (d > 0) {
              o.c = d < 6 ? HOT : mixc(RED, INK, 0.15 + 0.25 * hash(i))
              o.s *= d < 6 ? 1.22 : 1
            }
          } else if (o.n === hot) {
            const on = s > 0 && s < 16
            o.c = s > 0 ? (on ? HOT : RED) : o.c
            o.s *= s > 0 ? (on ? 2.1 : 1.7) : 1
            o.top = 1
          }
        },
        art(t, v, time) {
          const s = T(t)
          xs.forEach((x, b) => {
            const cy = ys[b],
              total = b ? 16 : 74,
              q = clamp(s / total),
              RR = R * 1.17
            const ring = (k, c, w, al) => {
              g.beginPath()
              for (let i = 0; i <= 90; i++) {
                const a = (i / 90) * TAU
                g.lineTo(x + Math.cos(a) * R * k * wob(a, 1), cy + Math.sin(a) * R * k * wob(a, 1))
              }
              g.closePath()
              g.lineWidth = w
              g.strokeStyle = css(c, al)
              g.stroke()
            }
            ring(1.045, INK, R * 0.042, v)
            const start = -Math.PI / 2
            g.lineCap = 'round'
            g.beginPath()
            g.arc(x, cy, RR, 0, TAU)
            g.lineWidth = R * 0.022
            g.strokeStyle = css([238, 230, 233], v)
            g.stroke()
            if (s > 0) {
              g.beginPath()
              g.arc(x, cy, RR, start, start + (TAU * Math.min(s, total)) / 74.01)
              g.lineWidth = R * 0.045
              g.strokeStyle = css(b ? LEAF[1] : RED, v)
              g.stroke()
            }
            if (b && s > 0 && s < 16) {
              const c = cells[hot],
                z = (time * 1.1) % 1
              dot(x + Math.cos(c[0]) * c[1] * R, cy + Math.sin(c[0]) * c[1] * R, sz * mix(1, 4, z), null, v * (1 - z), HOT, 3)
            }
            const f = small ? 14 : 16,
              B = small ? 46 : 58,
              X = x + R * 1.26 + (col ? 8 : 0)
            if (col) text(b ? 'bloodtree new' : 'git worktree add', X, cy - 10 - B * 0.93, f, INK, { f: 'mono', al: v, max: A.x + A.w - X })
            else {
              text(b ? 'bloodtree' : 'git worktree', X, cy - 10 - B * 1.25, f, INK, { f: 'mono', al: v })
              text(b ? 'new' : 'add', X, cy - 10 - B * 0.93, f, INK, { f: 'mono', al: v })
            }
            text(Math.round(Math.min(s, total)) + ' s', X, cy - 10, B, b ? LEAF[0] : INK, { f: 'big', w: 800, al: v })
            text(b ? '1 crate' : '489 crates', X, cy + 22, f + 2, INK, { al: v, w: 600 })
            text(b ? '39 MB' : '4.3 GB', X, cy + 22 + f * 1.6, f + 2, INK, { al: v })
            const dn = ramp(s, total, total + 2)
            if (dn > 0) tick(x + RR * 0.73, cy - RR * 0.73, R * 0.1 * back(dn), v, b ? LEAF[1] : RED)
          })
        },
      }
    },

    // 5. what comes along, and what is tied to its old address
    (A, small) => {
      const items = [
          ['node_modules', 1],
          ['build/', 0, 'CMake'],
          ['.next', 1],
          ['target', 1],
          ['.venv', 0, 'Python'],
          ['.env', 1],
          ['.zig-cache', 1],
          ['.build', 0, 'SwiftPM'],
          ['.godot', 1],
        ],
        f = small ? 10 : 14,
        bs = Math.min(A.w * 0.021, A.h * 0.03),
        cw = bs * 1.2,
        gx = A.x + A.w * 0.5,
        wire = A.y + A.h * 0.33,
        floor = A.y + A.h * (small ? 0.87 : 0.86),
        L = [],
        hw = A.w * 0.13,
        vy = A.h * 0.2
      const grid = (side, k, n) => [
          A.x + A.w * (side ? 0.64 : 0.07) + (k % 2) * A.w * 0.235 + hw * 0.5,
          wire + ((k >> 1) - 1) * vy + vy * 0.12,
        ],
        put = []
      let good = 0,
        bad = 0
      items.forEach(([, ok], k) => {
        const c = k % 3,
          r = (k / 3) | 0,
          from = [A.x + A.w * (0.075 + c * 0.135), wire + (r - 1) * vy + vy * 0.12],
          to = ok ? grid(1, good++) : [A.x + A.w * (0.075 + bad++ * 0.155), floor - bs * 1.1 - f * 4]
        put.push({ from, to, ok })
      })
      const pos = (k, t) => {
        const p = put[k],
          s = 0.05 + k * 0.088,
          a = ramp(t, s, s + 0.08),
          b = ramp(t, s + 0.08, s + 0.17)
        if (p.ok) return [mix(mix(p.from[0], gx, a), p.to[0], b), mix(mix(p.from[1], wire, a), p.to[1], b), a, b]
        const d = lin(t, s + 0.1, s + 0.18)
        return [mix(mix(p.from[0], gx - A.w * 0.055, a), p.to[0], ramp(d, 0, 1)), mix(mix(p.from[1], wire, a), p.to[1], d * d), a, d]
      }
      items.forEach(([n, ok], k) => {
        for (let i = 0; i < 10; i++) L.push(sq(0, 0, bs, ok ? MINT[hash(i + k) < 0.6 ? 0 : 1] : GREY, { k, i, ok }))
      })
      return {
        sky: WINE,
        fg: WHITE,
        soil: [0, -30, W, H + 40, 0],
        sq: fill(L),
        at(o, i, t) {
          const [x, y, a, b] = pos(o.k, t)
          o.x = x + ((o.i % 5) - 2) * cw
          o.y = y + (((o.i / 5) | 0) - 0.5) * cw
          if (!o.ok) o.rot = b * 0.25
        },
        art(t, v, time) {
          box(small ? 0 : A.x - A.w * 0.02, floor + (1 - v) * 60, W, H, small ? 0 : 36, DEEP, v)
          const w = small ? 3 : 6,
            up = trace([
              [A.x, wire],
              [gx - A.w * 0.012, wire],
            ]),
            dn = trace([
              [gx + A.w * 0.012, wire],
              [A.x + A.w, wire],
            ])
          line(up, 0, 1, w, DIM, v)
          line(dn, 0, 1, w, DIM, v)
          pulse(up, (time * 0.35) % 1.4, w * 0.5, HOT, v)
          pulse(dn, (time * 0.35 + 0.4) % 1.4, w * 0.5, MINT[0], v)
          const gw = Math.max(5, A.w * 0.014),
            h = A.h * 0.27,
            gap = bs * 2.7
          box(gx - gw / 2, wire - h, gw, h - gap, gw / 2, HOT, v)
          box(gx - gw / 2, wire + gap, gw, floor - wire - gap, 0, HOT, v)
          g.beginPath()
          g.ellipse(gx, wire, gap * 0.62, gap, 0, 0, TAU)
          g.lineWidth = gw
          g.strokeStyle = css(HOT, v)
          g.stroke()
          pill('bloodtree new', gx, wire - h - f, f, HOT, WHITE, v)
          if (!small)
            text('comes along as a clone', A.x + A.w - 2, floor - 22, 17, MINT[0], { to: 'right', w: 600, al: v * ramp(t, 0.2, 0.3) })
          text('main', A.x + 2, A.y + (small ? 12 : 20), f + 3, WHITE, { f: 'mono', al: v })
          text('fix-login', A.x + A.w - 2, A.y + (small ? 12 : 20), f + 3, WHITE, { f: 'mono', to: 'right', al: v })
          items.forEach(([n, ok, who], k) => {
            const [x, y, a, b] = pos(k, t)
            text(n, x, y + bs * 1.5 + f, f, ok ? WHITE : mixc(WHITE, PINK, b), {
              f: 'mono',
              to: 'center',
              al: small ? v * lin(a, 0, 0.2) : v,
              max: A.w * 0.2,
            })
            if (!ok && b > 0) text(who, x, y + bs * 1.5 + f * (small ? 2.1 : 2.4), f, PINK, { to: 'center', al: v * b })
          })
          text(
            'left behind: they store the path of their old folder',
            A.x + (small ? 0 : A.w * 0.02),
            floor + (small ? 26 : (A.y + A.h - floor) * 0.5 + 8),
            small ? 12.5 : 21,
            WHITE,
            { w: 600, al: v * ramp(t, 0.2, 0.3), max: A.w * 0.98 },
          )
        },
      }
    },

    // 6. every agent keeps typing the same command; git hands it to bloodtree
    (A, small) => {
      const two = A.w / A.h < 1.5,
        names = [
          ['Claude Code', 'fix-login'],
          ['Codex', 'dark-mode'],
          ['Pi', 'new-api'],
          ['Antigravity', 'i18n'],
        ],
        gapx = two ? 12 : 22,
        ww = two ? (A.w - gapx) / 2 : (A.w - 3 * gapx) / 4,
        wh = two ? A.h * 0.27 : A.h * 0.5,
        hy = A.y + A.h * (two ? 0.75 : 0.74),
        base = A.y + A.h * (two ? 0.9 : 0.92),
        cx = A.x + A.w / 2,
        f = small ? 11 : Math.min(13, ww * 0.046),
        top = small ? 22 : 34,
        L = [],
        C = 14,
        ROWS = two ? 4 : 6,
        bs = Math.min((ww - 28) / C, (wh - top - f * 4.9) / ROWS)
      const win = names.map((_, j) => (two ? [A.x + (j % 2) * (ww + gapx), A.y + (j >> 1) * (wh + 14)] : [A.x + j * (ww + gapx), A.y])),
        wires = win.map(([x, y], j) =>
          trace(
            curve(
              x + ww * (two ? (j % 2 ? 0.12 : 0.88) : 0.5),
              y + wh,
              cx + (two ? [-14, 14, -5, 5][j] : (j - 1.5) * 13),
              hy,
              0.6,
              24,
            ).concat([[cx + (two ? [-14, 14, -5, 5][j] : (j - 1.5) * 13), base]]),
          ),
        ),
        hk = wires.map(r => (r.len - (base - hy)) / r.len)
      win.forEach(([x, y], j) => {
        for (let i = 0; i < C * ROWS; i++)
          L.push(
            sq(
              x + ww / 2 + ((i % C) - (C - 1) / 2) * bs,
              y + wh - 12 - (ROWS - 0.5 - ((i / C) | 0)) * bs,
              bs * 0.82,
              hash(i * 5 + j * 31) > 0.93 ? HOT : MINT[hash(i + j) < 0.6 ? 0 : 1],
              { j, n: i, own: hash(i * 5 + j * 31) > 0.93 },
            ),
          )
      })
      const s0 = j => 0.22 + j * 0.17
      return {
        sky: WHITE,
        fg: INK,
        soil: [0, base, W, H + 40, 0],
        sq: fill(L),
        at(o, i, t) {
          const q = t - s0(o.j)
          if (o.own) {
            const e = lin(q, 0.19 + hash(o.n) * 0.08, 0.21 + hash(o.n) * 0.08)
            o.c = mixc(MINT[0], HOT, e)
          }
          o.s *= back(lin(q, 0.12 + (o.n % 14) * 0.002, 0.16 + (o.n % 14) * 0.002))
        },
        art(t, v, time) {
          const w = small ? 2.4 : 5,
            on = ramp(t, 0.1, 0.18)
          wires.forEach((r, j) => {
            const q = t - s0(j)
            line(r, 0, 1, w, mixc([222, 212, 216], RED, ramp(q, 0.06, 0.13)), v)
            if (q > 0.05) {
              pulse(r, lin(q, 0.05, 0.1) * hk[j] * 1.05, w * 1.5, HOT, v, 0.2)
              const b = lin(q, 0.09, 0.14)
              if (b > 0 && b < 1) line(r, hk[j] * (1 - b), hk[j] * (1 - b) + 0.22, w * 1.5, LEAF[1], v)
            }
            if (q > 0.2) pulse(r, 1.1 - ((time * 0.3 + j * 0.27) % 1.3), w * 0.5, WHITE, v)
          })
          win.forEach(([x, y], j) => {
            const q = t - s0(j)
            box(x, y, ww, wh, small ? 9 : 14, INK, v)
            ;[HOT, DIM, DIM].forEach((c, k) => dot(x + 13 + k * (small ? 9 : 14), y + top / 2, small ? 2.6 : 4.2, c, v))
            text(names[j][0], x + ww - 12, y + top / 2 + f * 0.4, small ? 11.5 : 15, WHITE, { to: 'right', w: 600, al: v })
            const cmd = 'git worktree add' + (small ? '' : ` ../${names[j][1]}`),
              n = Math.floor(lin(q, 0, 0.05) * cmd.length)
            text('$', x + 13, y + top + f * 1.5, f, HOT, { f: 'mono', al: v })
            text(cmd.slice(0, n), x + 13 + f * 1.4, y + top + f * 1.5, f, WHITE, {
              f: 'mono',
              al: v,
              max: (ww - 26 - f * 1.4) * Math.max(0.05, n / cmd.length),
            })
            if (n < cmd.length && (time * 1.6) % 1 < 0.5) {
              g.fillStyle = css(HOT, v)
              g.fillRect(x + 13 + f * 1.4 + (q > 0 ? n * f * 0.66 : 0), y + top + f * 0.65, f * 0.55, f * 1.1)
            }
            text(q > 0.2 ? 'its own folder, already warm' : '', x + 13, y + top + f * 3.1, f + (small ? 1 : 1.5), MINT[1], {
              al: v * ramp(q, 0.13, 0.18),
              max: ww - 26,
            })
          })
          const cmd = 'bloodtree setup',
            n = Math.floor(lin(t, 0.02, 0.1) * cmd.length),
            hs = small ? 13 : 18,
            hw = small ? 178 : 270
          box(cx - hw / 2, hy - hs * 1.35, hw, hs * 2.7, hs * 0.9, mixc(INK, RED, on), v, WHITE, 5)
          text(cmd.slice(0, n) + (n < cmd.length ? '_' : ''), cx, hy + hs * 0.36, hs, WHITE, { f: 'mono', to: 'center', al: v })
          if (on > 0) tick(cx + hw / 2, hy - hs * 1.2, hs * 0.75 * back(on), v)
          text('main', cx + (small ? 40 : 60), base - 10, small ? 12 : 15, INK, { f: 'mono', al: v })
        },
      }
    },

    // 7. the soils it grows in
    (A, small) => {
      const groups = [
          [
            'macOS',
            [
              ['APFS', 1, 'Apple silicon'],
              ['HFS+', 0],
            ],
          ],
          [
            'Linux',
            [
              ['Btrfs', 1, 'grows'],
              ['XFS', 1, 'with reflink'],
              ['ext4', 0],
            ],
          ],
          [
            'Windows',
            [
              ['ReFS', 1, 'experimental'],
              ['Dev Drive', 1, 'experimental'],
              ['NTFS', 0],
            ],
          ],
        ],
        col = A.w / A.h < 1.3,
        pw = A.w / (col ? 4 : 8.6),
        strip = small ? 58 : 84,
        floor = col ? A.y + A.h - strip : A.y + A.h * 0.72,
        step = col ? A.h / 3 : 0,
        R = Math.min(pw * 0.47, col ? (step - strip) * 0.5 : A.h * 0.2),
        L = [],
        T = []
      let x = A.x
      groups.forEach(([os, list], gi) => {
        const base = floor - (2 - gi) * step,
          x0 = x
        if (col) x = A.x + pw
        for (const [name, ok, say] of list) {
          const c = x + pw / 2
          T.push({
            name,
            ok,
            say,
            c,
            base,
            tr: ok
              ? tree({
                  cx: c,
                  base,
                  H: Math.min(R * 3.2, col ? (step - strip) * 0.52 : A.h * 0.44),
                  R,
                  n: 5,
                  lw: Math.max(1.6, R * 0.05),
                  rows: 5,
                  sz: R * 0.105,
                })
              : null,
          })
          x += pw
        }
        T[T.length - 1].os = [os, x0, x]
        x += pw * 0.3
      })
      T.forEach(p => p.tr && p.tr.crown.forEach((q, i) => L.push(sq(q.x, q.y, q.s, tone(PALE, i), { rot: q.rot }))))
      return {
        sky: RED,
        fg: WHITE,
        soil: [0, floor, W, H + 40, 0],
        sq: fill(L),
        at(o, i, t, time) {
          o.s *= 1 + 0.05 * Math.sin(time * 1.3 + o.x * 0.02)
        },
        art(t, v, time) {
          const f = small ? 13 : 16
          if (col) for (const k of [2, 1]) box(0, floor - k * step, W, strip, 0, WINE, v)
          for (const p of T) {
            const base = p.base
            if (p.tr) {
              grown(p.tr, v, INK, v)
              sap(p.tr, time, HOT, 0.2, v)
            } else {
              g.setLineDash([4, 6])
              g.beginPath()
              g.moveTo(p.c, base)
              g.lineTo(p.c, base - R * 0.7)
              g.lineWidth = 3
              g.strokeStyle = css(PINK, v * 0.9)
              g.stroke()
              g.setLineDash([])
            }
            const y = base + (col ? strip * 0.43 : 34)
            text(p.name, p.c, y, f, p.ok ? WHITE : GREY, { f: 'mono', to: 'center', al: v, max: pw * 0.96 })
            text(p.ok ? p.say : "won't grow", p.c, y + f * 1.5, f, p.ok ? MINT[0] : GREY, { to: 'center', al: v, max: pw * 0.96 })
            if (p.os && col) text(p.os[0], A.x, y + f * 0.7, small ? 18 : 24, WHITE, { f: 'big', w: 800, al: v })
            else if (p.os) {
              const [os, a, b] = p.os
              box(a + 5, y + f * 2.6, b - a - 10, 2.5, 1, PINK, v * 0.7)
              text(os, (a + b) / 2, y + f * 4.3, f + 3, WHITE, { to: 'center', w: 600, al: v })
            }
          }
        },
      }
    },
  ]

  function size(w, h, d, rects) {
    W = w
    H = h
    dpr = d
    canvas.width = Math.round(w * d)
    canvas.height = Math.round(h * d)
    S = scenes.map((f, i) => f(rects[i], w < 900))
    // who becomes whom: both sides in reading order, so each step moves as one sweep
    const seen = (S, t) =>
      S.sq
        .map((q, k) => {
          const o = { ...q }
          if (q.a) S.at(o, k, t, 0, 9)
          return [k, o]
        })
        .filter(([k, o]) => S.sq[k].a && o.a > 0.01 && o.s > 0.5)
        .sort((a, b) => a[1].x + a[1].y * 0.35 - b[1].x - b[1].y * 0.35)
        .map(x => x[0])
    pairs = S.slice(1).map((B, i) => {
      const a = seen(S[i], 1),
        b = seen(B, 0),
        n = Math.max(a.length, b.length)
      return Array.from({ length: n }, (_, k) => [
        a.length ? a[Math.floor((k * a.length) / n)] : -1,
        b.length ? b[Math.floor((k * b.length) / n)] : -1,
      ])
    })
  }
  const O = {},
    Q = {},
    put = (o, b) => {
      for (const k in o) delete o[k]
      return Object.assign(o, b)
    }

  function draw(u, time, intro) {
    u = clamp(u, 0, S.length - 1 + HOLD)
    const i = Math.min(S.length - 1, Math.floor(u)),
      f = u - i,
      t = clamp(f / HOLD),
      m = i < S.length - 1 ? clamp((f - HOLD) / (1 - HOLD)) : 0,
      a = S[i],
      b = m > 0 ? S[i + 1] : null,
      e = ramp(m, 0.12, 0.9)
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    const s = b ? a.soil.map((x, k) => mix(x, b.soil[k], ramp(m, 0.1, 0.74))) : a.soil,
      paint = (c, y) => {
        g.fillStyle = css(c)
        if (y === undefined) return g.fillRect(0, 0, W, H)
        g.beginPath()
        g.moveTo(0, H)
        for (let x = 0; x <= W + 24; x += 24) g.lineTo(x, y + Math.sin(x * 0.009 + m * 9) * 16 + Math.sin(x * 0.021 - m * 13) * 7)
        g.lineTo(W + 24, H)
        g.fill()
      }
    let top = a.sky // the color behind the menu
    if (!b || a.sky === b.sky) paint(a.sky)
    else if (a.sky === RED) {
      const y = mix(-30, s[1] + 30, ramp(m, 0.06, 0.62))
      paint(b.sky)
      paint(RED, y)
      if (y > 40) top = b.sky
    } // the red drains into the ground
    else if (b.sky === RED) {
      const y = mix(s[1] + 30, -30, ramp(m, 0.28, 0.86))
      paint(a.sky)
      paint(RED, y)
      if (y < 40) top = RED
    } // and comes back up
    else paint(a.sky === WINE ? b.sky : a.sky)
    g.beginPath()
    g.roundRect(s[0], s[1], s[2] - s[0], Math.max(0, s[3] - s[1]), s[4])
    g.fillStyle = css(WINE)
    g.fill()
    ground = s[1]
    if (s[1] < 40 && s[0] < 140) top = WINE
    else if (top === WINE) top = b ? b.sky : a.sky
    vis = 1 - ramp(m, 0, 0.32)
    a.art(t, vis, time, intro)
    if (b) {
      vis = ramp(m, 0.54, 1)
      b.art(0, vis, time, intro)
    }
    vis = 1
    const late = [],
      one = o => {
        const w = o.w === undefined ? o.s : o.s * o.w
        if (o.a < 0.01 || o.s < 0.3) return
        g.fillStyle = css(o.c, o.a)
        if (o.rot) {
          g.save()
          g.translate(o.x, o.y)
          g.rotate(o.rot)
          g.beginPath()
          g.roundRect(-o.s / 2, -o.s / 2, w, o.s, o.s * o.r)
          g.fill()
          g.restore()
        } else {
          g.beginPath()
          g.roundRect(o.x - o.s / 2, o.y - o.s / 2, w, o.s, Math.min(w / 2, o.s * o.r))
          g.fill()
        }
      }
    if (!b)
      for (let k = 0; k < N; k++) {
        const A = a.sq[k]
        if (!A.a) break
        put(O, A)
        a.at(O, k, t, time, intro)
        if (O.top) late.push({ ...O })
        else one(O)
      }
    else {
      const P = pairs[i],
        n = P.length
      for (let k = 0; k < n; k++) {
        const [ka, kb] = P[k]
        if (ka >= 0) {
          put(O, a.sq[ka])
          a.at(O, ka, t, time, intro)
        }
        if (kb >= 0) {
          put(Q, b.sq[kb])
          b.at(Q, kb, 0, time, intro)
        }
        if (ka < 0) {
          put(O, Q)
          O.s = 0
        }
        if (kb < 0) {
          put(Q, O)
          Q.s = 2
          Q.x = W / 2
          Q.y = b.soil[1] - 20
        }
        const d = (k / n) * 0.3,
          q = ramp(m, 0.1 + d, 0.56 + d),
          lift = Math.sin(q * Math.PI) * Math.min(70, Math.hypot(Q.x - O.x, Q.y - O.y) * 0.18)
        O.w = O.w !== undefined || Q.w !== undefined ? mix(O.w ?? 1, Q.w ?? 1, q) : undefined
        O.x = mix(O.x, Q.x, q)
        O.y = mix(O.y, Q.y, q) - lift
        O.s = mix(O.s, Q.s, q)
        O.rot = mix(O.rot, Q.rot, q) + Math.sin(q * Math.PI) * 0.5
        O.r = mix(O.r, Q.r, q)
        O.a = 1
        O.c = mixc(O.c, Q.c, q)
        one(O)
      }
    }
    late.forEach(one)
    return { fg: top === WHITE ? INK : WHITE, i, t, m }
  }
  return { size, draw, fg: i => S[i].fg }
}
