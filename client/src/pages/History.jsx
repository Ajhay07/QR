import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'

export default function History() {
  const [txns, setTxns] = useState([])
  const [type, setType] = useState('')

  useEffect(() => { api.transactions({ type, limit: 300 }).then(setTxns) }, [type])

  return (
    <div>
      <h2>Complete Transaction History</h2>
      <div className="card">
        <label>Filter by Type</label>
        <select value={type} onChange={e => setType(e.target.value)} style={{ maxWidth: 240 }}>
          <option value="">All</option>
          <option value="inward">Inward</option>
          <option value="outward">Outward</option>
          <option value="transfer">Transfer</option>
          <option value="consumption">Consumption</option>
          <option value="production">Production Move</option>
          <option value="rejection">Rejection</option>
          <option value="dispatch">Dispatch</option>
        </select>
        <table style={{ marginTop: 14 }}>
          <thead>
            <tr><th>Time</th><th>Type</th><th>Item</th><th>QR</th><th>Qty Change</th><th>Qty After</th><th>Stage</th><th>Notes</th></tr>
          </thead>
          <tbody>
            {txns.map(t => (
              <tr key={t.id}>
                <td>{t.timestamp}</td>
                <td>{t.type}</td>
                <td>{t.item_name}</td>
                <td><Link to={`/item/${t.qr_code}`}>{t.qr_code}</Link></td>
                <td>{t.quantity_change}</td>
                <td>{t.quantity_after}</td>
                <td>{t.from_stage && t.to_stage ? `${t.from_stage} → ${t.to_stage}` : (t.to_stage || '')}</td>
                <td>{t.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
