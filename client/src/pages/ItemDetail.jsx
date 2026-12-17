import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../api.js'
import Toast from '../components/Toast.jsx'
import ScanActionPanel from '../components/ScanActionPanel.jsx'

export default function ItemDetail() {
  const { qr } = useParams()
  const [data, setData] = useState(null)
  const [toast, setToast] = useState(null)

  const load = () => { api.itemByQr(qr).then(setData).catch(err => setToast({ message: err.message, type: 'error' })) }
  useEffect(() => { load() }, [qr])

  if (!data) return <p>Loading…</p>
  const { item, transactions } = data

  return (
    <div>
      <h2 className="page-title">{item.name}</h2>
      <p className="page-sub">{item.item_type.replace('_', ' ')} · {item.qr_code}</p>
      <div className="grid cols-2">
        <div className="card">
          <div className="qr-box">
            <img src={api.qrPngUrl(item.id)} alt={item.qr_code} width={200} />
            <p><strong>{item.qr_code}</strong></p>
          </div>
          <table>
            <tbody>
              <tr><td>Type</td><td>{item.item_type}</td></tr>
              <tr><td>Grade</td><td>{item.grade || '-'}</td></tr>
              <tr><td>Stage</td><td>{item.stage}</td></tr>
              <tr><td>Status</td><td><span className={`badge ${item.status}`}>{item.status}</span></td></tr>
              <tr><td>Quantity</td><td>{item.quantity} {item.unit}</td></tr>
              <tr><td>Location</td><td>{item.location || '-'}</td></tr>
              <tr><td>Reorder Level</td><td>{item.reorder_level} {item.unit}</td></tr>
            </tbody>
          </table>
          <button className="btn secondary" style={{ marginTop: 10 }} onClick={() => window.print()}>Print Label</button>
        </div>

        <div className="card">
          <h3>Transaction History</h3>
          <div style={{ maxHeight: 420, overflow: 'auto' }}>
            <table>
              <thead><tr><th>Time</th><th>Type</th><th>Change</th><th>After</th><th>Notes</th></tr></thead>
              <tbody>
                {transactions.map(t => (
                  <tr key={t.id}>
                    <td>{t.timestamp}</td>
                    <td>{t.type}</td>
                    <td>{t.quantity_change}</td>
                    <td>{t.quantity_after}</td>
                    <td>{t.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="section-title">Record a Transaction on This Item</div>
      <ScanActionPanel qrCode={qr} onClose={null} onChanged={load} />

      <Toast {...toast} onClose={() => setToast(null)} />
    </div>
  )
}
