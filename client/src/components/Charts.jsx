// Lightweight inline-SVG charts — no charting dependency.

export function Sparkline({ data = [], color = 'var(--accent)', width = 120, height = 36 }) {
  if (!data.length) return null
  const pad = 3
  const max = Math.max(...data, 1)
  const min = Math.min(...data, 0)
  const range = max - min || 1
  const stepX = width / Math.max(data.length - 1, 1)
  const pts = data.map((v, i) => [i * stepX, height - ((v - min) / range) * (height - pad * 2) - pad])

  // Smooth the polyline with a Catmull-Rom → cubic-bezier conversion.
  let line = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] || p2
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    line += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`
  }
  const area = `${line} L${width},${height} L0,${height} Z`
  const id = 'spark-' + Math.random().toString(36).slice(2, 8)
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: 'block' }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.2" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Donut({ segments = [], size = 180, thickness = 26, centerLabel, centerSub }) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1
  const r = (size - thickness) / 2
  const cx = size / 2
  const cy = size / 2
  const circ = 2 * Math.PI * r
  let offset = 0
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--panel2)" strokeWidth={thickness} />
      {segments.map((seg, i) => {
        const frac = seg.value / total
        const len = frac * circ
        const dash = `${len} ${circ - len}`
        const el = (
          <circle
            key={i} cx={cx} cy={cy} r={r} fill="none"
            stroke={seg.color} strokeWidth={thickness}
            strokeDasharray={dash} strokeDashoffset={-offset}
            transform={`rotate(-90 ${cx} ${cy})`}
            strokeLinecap="butt"
          />
        )
        offset += len
        return el
      })}
      {centerLabel !== undefined && (
        <>
          <text x={cx} y={cy - 2} textAnchor="middle" dominantBaseline="middle"
            fontSize="30" fontWeight="800" fill="var(--text)">{centerLabel}</text>
          <text x={cx} y={cy + 20} textAnchor="middle" dominantBaseline="middle"
            fontSize="12" fill="var(--muted)">{centerSub}</text>
        </>
      )}
    </svg>
  )
}
