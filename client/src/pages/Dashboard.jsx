import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { TrendingUp, TrendingDown, Minus, Calendar, ChevronDown, Layers, Truck } from 'lucide-react'
import { api } from '../api.js'
import Icon from '../components/Icon.jsx'
import { Sparkline, Donut } from '../components/Charts.jsx'

const QUICK_ACTIONS = [
  { to: '/scan', ic: 'scan', label: 'Scan QR', desc: 'Inward, outward, transfer or consume stock' },
  { to: '/assets', ic: 'assets', label: 'Register Asset', desc: 'Tag a new chair, laptop, fan, or tool' },
  { to: '/raw-materials', ic: 'raw_materials', label: 'Add Raw Material', desc: 'Stock-in a new bundle with a QR code' },
  { to: '/dispatch', ic: 'dispatch', label: 'New Dispatch', desc: 'Ship finished goods to a customer' },
]

// Monochrome green scale — darkest = most common status, lightest = least.
const STATUS_COLORS = {
  in_use: '#166534',
  in_storage: '#22c55e',
  under_repair: '#86efac',
  retired: '#bbf7d0',
  lost: '#dc2626',
}

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good Morning'
  if (h < 17) return 'Good Afternoon'
  return 'Good Evening'
}

function StatCard({ icon, label, value, trend }) {
  const pct = trend?.pct ?? 0
  const up = pct > 0, down = pct < 0
  const color = up ? 'var(--good)' : down ? 'var(--bad)' : 'var(--muted-dim)'
  const TrendIc = up ? TrendingUp : down ? TrendingDown : Minus
  const lineColor = up ? '#16a34a' : down ? '#dc2626' : '#9aa6a0'
  const series = trend ? trend.series : [3, 4, 3.4, 4.2, 3.8, 4.1, 4]
  return (
    <div className="card statcard">
      <div className="statcard-head">
        <span className="icon"><Icon name={icon} size={20} /></span>
        <span className="label">{label}</span>
      </div>
      <div className="statcard-body">
        <div className="statcard-left">
          <div className="value">{value}</div>
          <div className="trend" style={{ color }}>
            {trend ? (
              <>
                <TrendIc size={16} />
                <span>{pct > 0 ? '+' : ''}{pct}%</span>
              </>
            ) : (
              <span className="trend-nochange">No change</span>
            )}
          </div>
          <div className="trend-sub">vs. last 7 days</div>
        </div>
        <Sparkline data={series} color={lineColor} width={130} height={48} />
      </div>
    </div>
  )
}

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [assetStats, setAssetStats] = useState(null)
  const navigate = useNavigate()

  useEffect(() => {
    api.dashboard().then(setData)
    api.assetStats().then(setAssetStats)
  }, [])

  if (!data) return <p>Loading…</p>

  const totalsByType = Object.fromEntries(data.totals.map(t => [t.item_type, t]))
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

  const donutSegments = (assetStats?.byStatus || [])
    .filter(s => s.count > 0)
    .map(s => ({
      label: s.status.replace('_', ' '),
      value: s.count,
      color: STATUS_COLORS[s.status] || '#94a3b8',
    }))
    .sort((a, b) => b.value - a.value)

  return (
    <div>
      <div className="row between" style={{ alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <div className="greeting">{greeting()}, Operator</div>
          <h2 className="page-title" style={{ margin: 0 }}>Dashboard</h2>
          <p className="page-sub" style={{ margin: '4px 0 0' }}>Live overview across manufacturing inventory and the asset register.</p>
        </div>
        <div className="date-pill">
          <Calendar size={16} className="dp-cal" />
          <span>{today}</span>
          <ChevronDown size={16} className="dp-chev" />
        </div>
      </div>

      <div className="grid stats">
        <StatCard icon="raw_materials" label="Raw Material Boxes" value={totalsByType.raw_material?.count || 0} trend={data.trends?.raw_material} />
        <StatCard icon="production" label="WIP Containers" value={totalsByType.wip?.count || 0} trend={data.trends?.wip} />
        <StatCard icon="finished_goods" label="Finished Goods Boxes" value={totalsByType.finished_good?.count || 0} trend={data.trends?.finished_good} />
        <StatCard icon="clock" label="Pending Quality Check" value={data.pendingQuality} trend={null} />
      </div>

      <div className="grid cols-2" style={{ marginTop: 18 }}>
        <div className="card infocard">
          <h3 className="card-title"><span className="ct-ic"><Layers size={18} /></span>Assets by Category</h3>
          {!assetStats || assetStats.total === 0 ? (
            <div className="empty-state">No assets registered yet. <Link to="/assets">Register your first one</Link></div>
          ) : (
            <table className="cat-table">
              <thead><tr><th>Category</th><th style={{ textAlign: 'right' }}>Count</th></tr></thead>
              <tbody>
                {assetStats.byCategory.map(c => (
                  <tr key={c.name}>
                    <td className="row" style={{ gap: 12 }}>
                      <Icon name={c.icon} size={18} strokeWidth={1.9} className="cat-row-ic" /> {c.name}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{c.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="card infocard">
          <h3 className="card-title"><span className="ct-ic"><Truck size={18} /></span>Assets by Status</h3>
          {!assetStats || assetStats.total === 0 ? (
            <div className="empty-state">Nothing to show yet.</div>
          ) : (
            <div className="donut-row">
              <Donut segments={donutSegments} size={200} thickness={30} centerLabel={assetStats.total} centerSub="Total Assets" />
              <div className="donut-legend">
                {donutSegments.map(s => (
                  <div key={s.label} className="legend-item">
                    <span className="swatch" style={{ background: s.color }} />
                    <span className="legend-label">{s.label}</span>
                    <span className="legend-value">{s.value}</span>
                    <span className="legend-pct">{Math.round((s.value / assetStats.total) * 100)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="section-title">Quick Actions</div>
      <div className="grid stats" style={{ marginBottom: 6 }}>
        {QUICK_ACTIONS.map(a => (
          <button key={a.to} className="action-tile" onClick={() => navigate(a.to)}>
            <span className="ic"><Icon name={a.ic} size={22} strokeWidth={1.75} /></span>
            <span className="lbl">{a.label}</span>
            <span className="desc">{a.desc}</span>
          </button>
        ))}
      </div>

      <div className="section-title">Low Stock Alerts</div>
      <div className="card">
        {data.lowStock.length === 0 ? <p style={{ color: 'var(--muted)' }}>No alerts — all stock above reorder level.</p> : (
          <table>
            <thead><tr><th>Item</th><th>QR</th><th>Qty</th><th>Reorder Level</th><th>Location</th></tr></thead>
            <tbody>
              {data.lowStock.map(i => (
                <tr key={i.id}>
                  <td>{i.name}</td>
                  <td><Link to={`/item/${i.qr_code}`} className="mono">{i.qr_code}</Link></td>
                  <td><span className="badge pending">{i.quantity} {i.unit}</span></td>
                  <td>{i.reorder_level} {i.unit}</td>
                  <td>{i.location || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="section-title">Recent Activity</div>
      <div className="card">
        <table>
          <thead><tr><th>Time</th><th>Type</th><th>Item</th><th>QR</th><th>Qty Change</th><th>Notes</th></tr></thead>
          <tbody>
            {data.recentTxns.map(t => (
              <tr key={t.id}>
                <td>{t.timestamp}</td>
                <td style={{ textTransform: 'capitalize' }}>{t.type}</td>
                <td>{t.item_name}</td>
                <td><Link to={`/item/${t.qr_code}`} className="mono">{t.qr_code}</Link></td>
                <td style={{ color: t.quantity_change < 0 ? 'var(--bad)' : 'var(--good)', fontWeight: 600 }}>
                  {t.quantity_change > 0 ? '+' : ''}{t.quantity_change}
                </td>
                <td>{t.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
