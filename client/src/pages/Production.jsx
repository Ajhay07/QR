import { useEffect, useState } from 'react'
import { api } from '../api.js'
import Toast from '../components/Toast.jsx'

const STAGE_LABELS = {
  raw_material: 'Raw Material',
  circular_sawing: 'Circular Sawing',
  cold_forging: 'Cold Forging',
  annealing: 'Annealing',
  cnc_machining: 'CNC Machining',
  surface_treatment: 'Surface Treatment',
  finished_good: 'Finished Good',
}

export default function Production() {
  const [stages, setStages] = useState([])
  const [items, setItems] = useState([])
  const [toast, setToast] = useState(null)
  const [form, setForm] = useState({ qr_code: '', to_stage: '', accepted_qty: '', rejected_qty: '', operator: '', notes: '' })

  useEffect(() => { api.stages().then(setStages) }, [])

  const refreshItems = () => {
    Promise.all([api.items({ item_type: 'raw_material' }), api.items({ item_type: 'wip' })])
      .then(([a, b]) => setItems([...a, ...b]))
  }
  useEffect(refreshItems, [])

  const submit = async (e) => {
    e.preventDefault()
    try {
      await api.moveProduction({
        qr_code: form.qr_code,
        to_stage: form.to_stage,
        accepted_qty: Number(form.accepted_qty) || 0,
        rejected_qty: Number(form.rejected_qty) || 0,
        operator: form.operator,
        notes: form.notes,
      })
      setToast({ message: `Moved ${form.qr_code} to ${STAGE_LABELS[form.to_stage]}`, type: 'success' })
      setForm({ qr_code: '', to_stage: '', accepted_qty: '', rejected_qty: '', operator: '', notes: '' })
      refreshItems()
    } catch (err) {
      setToast({ message: err.message, type: 'error' })
    }
  }

  const inProgress = items.filter(i => i.stage !== 'finished_good')

  return (
    <div>
      <h2>Production Stage Tracking</h2>
      <p style={{ color: 'var(--muted)' }}>
        Circular Sawing → Cold Forging → Annealing → CNC Machining → Surface Treatment → Finished Goods
      </p>

      <div className="grid cols-2">
        <div className="card">
          <h3>Record Stage Move / Quality Result</h3>
          <form onSubmit={submit}>
            <label>Scan or Enter QR Code</label>
            <input required value={form.qr_code} onChange={e => setForm({ ...form, qr_code: e.target.value })} placeholder="RM-XXXXXXXX" />
            <label>Move To Stage</label>
            <select required value={form.to_stage} onChange={e => setForm({ ...form, to_stage: e.target.value })}>
              <option value="" disabled>Select stage</option>
              {stages.map(s => <option key={s} value={s}>{STAGE_LABELS[s]}</option>)}
            </select>
            <div className="row">
              <div style={{ flex: 1 }}>
                <label>Accepted Qty</label>
                <input type="number" step="any" value={form.accepted_qty} onChange={e => setForm({ ...form, accepted_qty: e.target.value })} />
              </div>
              <div style={{ flex: 1 }}>
                <label>Rejected Qty</label>
                <input type="number" step="any" value={form.rejected_qty} onChange={e => setForm({ ...form, rejected_qty: e.target.value })} />
              </div>
            </div>
            <label>Operator</label>
            <input value={form.operator} onChange={e => setForm({ ...form, operator: e.target.value })} />
            <label>Notes</label>
            <input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
            <div style={{ marginTop: 14 }}>
              <button className="btn" type="submit">Record Move</button>
            </div>
          </form>
        </div>

        <div className="card">
          <h3>Items In Process ({inProgress.length})</h3>
          <div style={{ maxHeight: 480, overflow: 'auto' }}>
            <table>
              <thead><tr><th>QR</th><th>Name</th><th>Stage</th><th>Status</th><th>Qty</th></tr></thead>
              <tbody>
                {inProgress.map(i => (
                  <tr key={i.id}>
                    <td>{i.qr_code}</td>
                    <td>{i.name}</td>
                    <td>{STAGE_LABELS[i.stage]}</td>
                    <td><span className={`badge ${i.status}`}>{i.status}</span></td>
                    <td>{i.quantity} {i.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <Toast {...toast} onClose={() => setToast(null)} />
    </div>
  )
}
