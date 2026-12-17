import { useEffect, useState } from 'react'
import { api } from '../api.js'
import Toast from '../components/Toast.jsx'

export default function Partners() {
  const [suppliers, setSuppliers] = useState([])
  const [customers, setCustomers] = useState([])
  const [toast, setToast] = useState(null)
  const [supForm, setSupForm] = useState({ name: '', contact: '', address: '' })
  const [custForm, setCustForm] = useState({ name: '', contact: '', address: '' })

  const load = () => { api.suppliers().then(setSuppliers); api.customers().then(setCustomers) }
  useEffect(load, [])

  const addSupplier = async (e) => {
    e.preventDefault()
    await api.addSupplier(supForm)
    setSupForm({ name: '', contact: '', address: '' })
    setToast({ message: 'Supplier added', type: 'success' })
    load()
  }
  const addCustomer = async (e) => {
    e.preventDefault()
    await api.addCustomer(custForm)
    setCustForm({ name: '', contact: '', address: '' })
    setToast({ message: 'Customer added', type: 'success' })
    load()
  }

  return (
    <div>
      <h2>Suppliers & Customers</h2>
      <div className="grid cols-2">
        <div className="card">
          <h3>Suppliers</h3>
          <form onSubmit={addSupplier} className="row" style={{ flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 150px' }}>
              <label>Name</label>
              <input required value={supForm.name} onChange={e => setSupForm({ ...supForm, name: e.target.value })} />
            </div>
            <div style={{ flex: '1 1 120px' }}>
              <label>Contact</label>
              <input value={supForm.contact} onChange={e => setSupForm({ ...supForm, contact: e.target.value })} />
            </div>
            <button className="btn" style={{ marginTop: 18 }} type="submit">Add</button>
          </form>
          <table style={{ marginTop: 14 }}>
            <thead><tr><th>Name</th><th>Contact</th></tr></thead>
            <tbody>{suppliers.map(s => <tr key={s.id}><td>{s.name}</td><td>{s.contact}</td></tr>)}</tbody>
          </table>
        </div>

        <div className="card">
          <h3>Customers</h3>
          <form onSubmit={addCustomer} className="row" style={{ flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 150px' }}>
              <label>Name</label>
              <input required value={custForm.name} onChange={e => setCustForm({ ...custForm, name: e.target.value })} />
            </div>
            <div style={{ flex: '1 1 120px' }}>
              <label>Contact</label>
              <input value={custForm.contact} onChange={e => setCustForm({ ...custForm, contact: e.target.value })} />
            </div>
            <button className="btn" style={{ marginTop: 18 }} type="submit">Add</button>
          </form>
          <table style={{ marginTop: 14 }}>
            <thead><tr><th>Name</th><th>Contact</th></tr></thead>
            <tbody>{customers.map(c => <tr key={c.id}><td>{c.name}</td><td>{c.contact}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
      <Toast {...toast} onClose={() => setToast(null)} />
    </div>
  )
}
