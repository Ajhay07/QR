import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import Toast from '../components/Toast.jsx'

export default function FinishedGoods() {
  const [items, setItems] = useState([])
  const [toast, setToast] = useState(null)
  const [form, setForm] = useState({ name: '', quantity: '', unit: 'pcs', location: '', reorder_level: '' })

  const load = () => { api.items({ item_type: 'finished_good' }).then(setItems) }
  useEffect(() => { load() }, [])

  const submit = async (e) => {
    e.preventDefault()
    try {
      const created = await api.addItem({ item_type: 'finished_good', ...form })
      setToast({ message: `Created ${created.qr_code}`, type: 'success' })
      setForm({ name: '', quantity: '', unit: 'pcs', location: '', reorder_level: '' })
      load()
    } catch (err) {
      setToast({ message: err.message, type: 'error' })
    }
  }

  return (
    <div>
      <h2>Finished Goods</h2>
      <div className="grid cols-2">
        <div className="card">
          <h3>Package Finished Goods Box</h3>
          <form onSubmit={submit}>
            <label>Product Name</label>
            <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="M10 Hex Bolt Grade 8.8" />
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
            <label>Warehouse Location</label>
            <input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="FG Warehouse - Bay 2" />
            <label>Reorder Level</label>
            <input type="number" step="any" value={form.reorder_level} onChange={e => setForm({ ...form, reorder_level: e.target.value })} />
            <div style={{ marginTop: 14 }}>
              <button className="btn" type="submit">Create & Generate QR</button>
            </div>
          </form>
        </div>

        <div className="card">
          <h3>Finished Goods Boxes ({items.length})</h3>
          <div style={{ maxHeight: 480, overflow: 'auto' }}>
            <table>
              <thead><tr><th>QR</th><th>Product</th><th>Qty</th><th>Location</th></tr></thead>
              <tbody>
                {items.map(i => (
                  <tr key={i.id}>
                    <td><Link to={`/item/${i.qr_code}`}>{i.qr_code}</Link></td>
                    <td>{i.name}</td>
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
