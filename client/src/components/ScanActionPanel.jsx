import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { api } from '../api.js'
import Toast from './Toast.jsx'
import Icon from './Icon.jsx'

const ACTIONS = [
  { key: 'inward', label: 'Inward', ic: 'inward', desc: 'Add stock — material received into this box', color: 'var(--good)' },
  { key: 'outward', label: 'Outward', ic: 'outward', desc: 'Remove stock — issued out for work', color: 'var(--bad)' },
  { key: 'transfer', label: 'Transfer', ic: 'transfer', desc: 'Move this box to a different storage location', color: 'var(--warn)' },
  { key: 'consumption', label: 'Production Consumption', ic: 'consumption', desc: 'Record how much was used in production', color: 'var(--accent)' },
]

export default function ScanActionPanel({ qrCode, onClose, onChanged }) {
  const [item, setItem] = useState(null)
  const [error, setError] = useState('')
  const [authorized, setAuthorized] = useState(false)
  const [pin, setPin] = useState('')
  const [pinError, setPinError] = useState('')
  const [action, setAction] = useState(null)
  const [stages, setStages] = useState([])
  const [form, setForm] = useState({ quantity: '', to_location: '', to_stage: '', operator: '', notes: '' })
  const [toast, setToast] = useState(null)
  const [busy, setBusy] = useState(false)

  const loadItem = () => {
    api.itemByQr(qrCode).then(res => setItem(res.item)).catch(err => setError(err.message))
  }

  useEffect(() => { loadItem(); api.stages().then(setStages) }, [qrCode])

  const submitPin = async (e) => {
    e.preventDefault()
    setPinError('')
    const res = await api.verifyPin(pin)
    if (res.ok) setAuthorized(true)
    else setPinError('Incorrect PIN. Try again.')
  }

  const chooseAction = (key) => {
    setAction(key)
    setForm({ quantity: '', to_location: item.location || '', to_stage: item.stage, operator: '', notes: '' })
  }

  const submitAction = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      if (action === 'transfer') {
        await api.addTransaction({
          qr_code: qrCode, type: 'transfer', quantity_change: 0,
          to_location: form.to_location, operator: form.operator, notes: form.notes || `Transferred to ${form.to_location}`,
        })
      } else if (action === 'consumption') {
        await api.addTransaction({
          qr_code: qrCode, type: 'consumption', quantity_change: Number(form.quantity) || 0,
          to_stage: form.to_stage, operator: form.operator, notes: form.notes || 'Consumed for production',
        })
      } else {
        await api.addTransaction({
          qr_code: qrCode, type: action, quantity_change: Number(form.quantity) || 0,
          operator: form.operator, notes: form.notes,
        })
      }
      setToast({ message: `${ACTIONS.find(a => a.key === action).label} recorded`, type: 'success' })
      setAction(null)
      loadItem()
      if (onChanged) onChanged()
    } catch (err) {
      setToast({ message: err.message, type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  if (error) return <div className="card"><p style={{ color: 'var(--bad)' }}>{error}</p></div>
  if (!item) return <p>Loading item…</p>

  return (
    <div className="card scan-panel">
      <div className="row between">
        <div>
          <div style={{ fontSize: 12, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>Scanned Item</div>
          <h3 style={{ margin: '4px 0 0' }}>{item.name} <span className="mono" style={{ color: 'var(--muted)', fontWeight: 500 }}>· {item.qr_code}</span></h3>
        </div>
        <div className="row">
          <span className="chip">{item.quantity} {item.unit} in stock</span>
          <Link to={`/item/${item.qr_code}`} className="btn ghost sm">Full History</Link>
          {onClose && <button className="btn secondary sm" onClick={onClose}><Icon name="close" size={14} /></button>}
        </div>
      </div>

      {!authorized ? (
        <div className="pin-gate">
          <div className="pin-icon"><Icon name="lock" size={30} strokeWidth={1.5} /></div>
          <h3 style={{ margin: '14px 0 4px' }}>Enter Operator PIN</h3>
          <p style={{ color: 'var(--muted)', fontSize: 13, margin: '0 0 16px' }}>Authorize to record a stock transaction on this item.</p>
          <form onSubmit={submitPin} style={{ maxWidth: 260, margin: '0 auto' }}>
            <input
              type="password" inputMode="numeric" autoFocus value={pin}
              onChange={e => setPin(e.target.value)} placeholder="••••"
              style={{ textAlign: 'center', fontSize: 20, letterSpacing: '0.3em' }}
            />
            {pinError && <p style={{ color: 'var(--bad)', fontSize: 12, marginTop: 8 }}>{pinError}</p>}
            <button className="btn block" style={{ marginTop: 14 }} type="submit">Unlock</button>
          </form>
          <p style={{ color: 'var(--muted-dim)', fontSize: 11, marginTop: 14 }}>Default demo PIN: 1234</p>
        </div>
      ) : !action ? (
        <div className="action-grid">
          {ACTIONS.map(a => (
            <button key={a.key} className="action-tile" onClick={() => chooseAction(a.key)} style={{ '--tile-color': a.color }}>
              <span className="ic"><Icon name={a.ic} size={22} strokeWidth={1.75} /></span>
              <span className="lbl">{a.label}</span>
              <span className="desc">{a.desc}</span>
            </button>
          ))}
        </div>
      ) : (
        <form onSubmit={submitAction} className="action-form">
          <div className="row between">
            <h3 style={{ margin: 0 }}>{ACTIONS.find(a => a.key === action).label}</h3>
            <button type="button" className="btn ghost sm" onClick={() => setAction(null)}>
              <ChevronLeft size={14} style={{ verticalAlign: -2, marginRight: 2 }} />Back
            </button>
          </div>

          {action === 'transfer' ? (
            <>
              <label>Transfer To (New Location)</label>
              <input required value={form.to_location} onChange={e => setForm({ ...form, to_location: e.target.value })} placeholder="e.g. Store B - Rack 2" />
            </>
          ) : (
            <>
              <label>Quantity {action === 'consumption' ? 'Consumed' : ''}</label>
              <input required type="number" step="any" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} />
            </>
          )}

          {action === 'consumption' && (
            <>
              <label>Production Stage</label>
              <select value={form.to_stage} onChange={e => setForm({ ...form, to_stage: e.target.value })}>
                {stages.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
              </select>
            </>
          )}

          <label>Operator</label>
          <input value={form.operator} onChange={e => setForm({ ...form, operator: e.target.value })} placeholder="Your name" />
          <label>Notes</label>
          <input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />

          <button className="btn block" style={{ marginTop: 16 }} type="submit" disabled={busy}>
            {busy ? 'Saving…' : `Confirm ${ACTIONS.find(a => a.key === action).label}`}
          </button>
        </form>
      )}

      <Toast {...toast} onClose={() => setToast(null)} />
    </div>
  )
}
