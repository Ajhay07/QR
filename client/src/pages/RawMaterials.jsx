import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import Toast from '../components/Toast.jsx'

export default function RawMaterials() {
  const [items, setItems] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [toast, setToast] = useState(null)
  const [form, setForm] = useState({ name: '', grade: '', supplier_id: '', quantity: '', unit: 'kg', location: '', reorder_level: '' })

  const load = () => { api.items({ item_type: 'raw_material' }).then(setItems) }

  useEffect(() => { load(); api.suppliers().then(setSuppliers) }, [])

  const submit = async (e) => {
    e.preventDefault()
    try {
      const created = await api.addItem({ item_type: 'raw_material', ...form, supplier_id: form.supplier_id || null })
      setToast({ message: `Created ${created.qr_code}`, type: 'success' })
      setForm({ name: '', grade: '', supplier_id: '', quantity: '', unit: 'kg', location: '', reorder_level: '' })
      load()
    } catch (err) {
      setToast({ message: err.message, type: 'error' })
    }
  }

  return (
    <div>
      <h2>Raw Materials</h2>
      <div className="grid cols-2">
        <div className="card">
          <h3>Add Raw Material Bundle</h3>
          <form onSubmit={submit}>
            <label>Material Name</label>
            <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Steel Rod 20mm" />
            <label>Grade</label>
            <input value={form.grade} onChange={e => setForm({ ...form, grade: e.target.value })} placeholder="EN8" />
            <label>Supplier</label>
            <select value={form.supplier_id} onChange={e => setForm({ ...form, supplier_id: e.target.value })}>
              <option value="">No supplier</option>
              {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <div className="row">
              <div style={{ flex: 1 }}>
                <label>Quantity</label>
                <input required type="number" step="any" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} />
              </div>
              <div style={{ flex: 1 }}>
                <label>Unit</label>
                <input value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })} />
              </div>
            </div>
            <label>Storage Location</label>
            <input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="Store A - Rack 3" />
            <label>Reorder Level</label>
            <input type="number" step="any" value={form.reorder_level} onChange={e => setForm({ ...form, reorder_level: e.target.value })} />
            <div style={{ marginTop: 14 }}>
              <button className="btn" type="submit">Create & Generate QR</button>
            </div>
          </form>
        </div>

        <div className="card">
          <h3>All Raw Material Boxes ({items.length})</h3>
          <div style={{ maxHeight: 480, overflow: 'auto' }}>
            <table>
              <thead><tr><th>QR</th><th>Name</th><th>Grade</th><th>Qty</th><th>Location</th></tr></thead>
              <tbody>
                {items.map(i => (
                  <tr key={i.id}>
                    <td><Link to={`/item/${i.qr_code}`}>{i.qr_code}</Link></td>
                    <td>{i.name}</td>
                    <td>{i.grade}</td>
                    <td>{i.quantity} {i.unit}</td>
                    <td>{i.location}</td>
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
