import { useEffect, useState } from 'react'
import { api } from '../api.js'
import Toast from '../components/Toast.jsx'

export default function Purchases() {
  const [suppliers, setSuppliers] = useState([])
  const [orders, setOrders] = useState([])
  const [toast, setToast] = useState(null)
  const [form, setForm] = useState({ supplier_id: '', material_name: '', grade: '', quantity: '', unit: 'kg', rate: '', expected_date: '', notes: '' })

  const load = () => { api.purchaseOrders().then(setOrders) }
  useEffect(() => { load(); api.suppliers().then(setSuppliers) }, [])

  const submit = async (e) => {
    e.preventDefault()
    try {
      const res = await api.addPurchaseOrder({ ...form, supplier_id: form.supplier_id || null })
      setToast({ message: `Created ${res.po_no}`, type: 'success' })
      setForm({ supplier_id: '', material_name: '', grade: '', quantity: '', unit: 'kg', rate: '', expected_date: '', notes: '' })
      load()
    } catch (err) {
      setToast({ message: err.message, type: 'error' })
    }
  }

  const receive = async (id) => {
    try {
      const res = await api.receivePurchaseOrder(id)
      setToast({ message: `Received as ${res.qr_code}`, type: 'success' })
      load()
    } catch (err) {
      setToast({ message: err.message, type: 'error' })
    }
  }

  return (
    <div>
      <h2>Purchase Management</h2>
      <div className="grid cols-2">
        <div className="card">
          <h3>New Purchase Order</h3>
          <form onSubmit={submit}>
            <label>Supplier</label>
            <select value={form.supplier_id} onChange={e => setForm({ ...form, supplier_id: e.target.value })}>
              <option value="" disabled>Select supplier</option>
              {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <label>Material Name</label>
            <input required value={form.material_name} onChange={e => setForm({ ...form, material_name: e.target.value })} placeholder="Steel Rod 20mm" />
            <label>Grade</label>
            <input value={form.grade} onChange={e => setForm({ ...form, grade: e.target.value })} />
            <div className="row">
              <div style={{ flex: 1 }}>
                <label>Quantity</label>
                <input required type="number" step="any" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} />
              </div>
              <div style={{ flex: 1 }}>
                <label>Unit</label>
                <input value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })} />
              </div>
              <div style={{ flex: 1 }}>
                <label>Rate</label>
                <input type="number" step="any" value={form.rate} onChange={e => setForm({ ...form, rate: e.target.value })} />
              </div>
            </div>
            <label>Expected Date</label>
            <input type="date" value={form.expected_date} onChange={e => setForm({ ...form, expected_date: e.target.value })} />
            <label>Notes</label>
            <input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
            <div style={{ marginTop: 14 }}>
              <button className="btn" type="submit">Create PO</button>
            </div>
          </form>
        </div>

        <div className="card">
          <h3>Purchase Orders ({orders.length})</h3>
          <div style={{ maxHeight: 480, overflow: 'auto' }}>
            <table>
              <thead><tr><th>PO No</th><th>Material</th><th>Supplier</th><th>Qty</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {orders.map(o => (
                  <tr key={o.id}>
                    <td>{o.po_no}</td>
                    <td>{o.material_name}</td>
                    <td>{o.supplier_name || '-'}</td>
                    <td>{o.quantity} {o.unit}</td>
                    <td><span className={`badge ${o.status === 'received' ? 'accepted' : 'pending'}`}>{o.status}</span></td>
                    <td>{o.status !== 'received' && <button className="btn secondary" onClick={() => receive(o.id)}>Mark Received</button>}</td>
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
