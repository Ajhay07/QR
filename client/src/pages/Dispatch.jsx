import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { api } from '../api.js'
import Toast from '../components/Toast.jsx'

export default function Dispatch() {
  const [customers, setCustomers] = useState([])
  const [dispatches, setDispatches] = useState([])
  const [toast, setToast] = useState(null)
  const [customerId, setCustomerId] = useState('')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState([{ qr_code: '', quantity: '' }])

  const load = () => {
    api.customers().then(setCustomers)
    api.dispatches().then(setDispatches)
  }
  useEffect(load, [])

  const updateLine = (idx, field, value) => {
    setLines(prev => prev.map((l, i) => i === idx ? { ...l, [field]: value } : l))
  }
  const addLine = () => setLines(prev => [...prev, { qr_code: '', quantity: '' }])
  const removeLine = (idx) => setLines(prev => prev.filter((_, i) => i !== idx))

  const submit = async (e) => {
    e.preventDefault()
    try {
      const items = lines.filter(l => l.qr_code).map(l => ({ qr_code: l.qr_code.trim(), quantity: Number(l.quantity) }))
      const res = await api.addDispatch({ customer_id: customerId || null, items, notes })
      setToast({ message: `Dispatch ${res.dispatch_no} created`, type: 'success' })
      setLines([{ qr_code: '', quantity: '' }])
      setNotes('')
      load()
    } catch (err) {
      setToast({ message: err.message, type: 'error' })
    }
  }

  return (
    <div>
      <h2>Customer-wise Dispatch</h2>
      <div className="grid cols-2">
        <div className="card">
          <h3>New Dispatch</h3>
          <form onSubmit={submit}>
            <label>Customer</label>
            <select value={customerId} onChange={e => setCustomerId(e.target.value)}>
              <option value="" disabled>Select customer</option>
              {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>

            {lines.map((l, idx) => (
              <div className="row" key={idx} style={{ marginTop: 10 }}>
                <div style={{ flex: 2 }}>
                  <label>QR Code</label>
                  <input value={l.qr_code} onChange={e => updateLine(idx, 'qr_code', e.target.value)} placeholder="FG-XXXXXXXX" />
                </div>
                <div style={{ flex: 1 }}>
                  <label>Quantity</label>
                  <input type="number" step="any" value={l.quantity} onChange={e => updateLine(idx, 'quantity', e.target.value)} />
                </div>
                {lines.length > 1 && (
                  <button type="button" className="btn secondary" style={{ marginTop: 18 }} onClick={() => removeLine(idx)}><X size={14} /></button>
                )}
              </div>
            ))}
            <button type="button" className="btn secondary" style={{ marginTop: 10 }} onClick={addLine}>+ Add Item</button>

            <label>Notes</label>
            <input value={notes} onChange={e => setNotes(e.target.value)} />

            <div style={{ marginTop: 14 }}>
              <button className="btn" type="submit">Create Dispatch</button>
            </div>
          </form>
        </div>

        <div className="card">
          <h3>Dispatch History ({dispatches.length})</h3>
          <div style={{ maxHeight: 480, overflow: 'auto' }}>
            {dispatches.map(d => (
              <div key={d.id} className="card" style={{ marginBottom: 10, background: 'var(--panel2)' }}>
                <div className="row between">
                  <strong>{d.dispatch_no}</strong>
                  <span style={{ color: 'var(--muted)', fontSize: 12 }}>{d.dispatch_date}</span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--muted)' }}>{d.customer_name || 'Walk-in / unspecified'}</div>
                <table style={{ marginTop: 8 }}>
                  <tbody>
                    {d.items.map(it => (
                      <tr key={it.id}><td>{it.qr_code}</td><td>{it.quantity}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </div>
      </div>
      <Toast {...toast} onClose={() => setToast(null)} />
    </div>
  )
}
