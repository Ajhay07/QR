import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../api.js'
import Toast from '../components/Toast.jsx'
import Icon from '../components/Icon.jsx'

const STATUSES = ['in_use', 'in_storage', 'under_repair', 'retired', 'lost']
const CONDITIONS = ['new', 'good', 'fair', 'damaged', 'retired']

export default function AssetDetail() {
  const { code } = useParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)
  const [edit, setEdit] = useState({ status: '', condition: '', location: '', assigned_to: '', notes: '' })

  const load = () => {
    api.assetLookup(code)
      .then(res => {
        setData(res)
        setEdit({
          status: res.asset.status, condition: res.asset.condition,
          location: res.asset.location || '', assigned_to: res.asset.assigned_to || '', notes: res.asset.notes || '',
        })
      })
      .catch(err => setError(err.message))
  }
  useEffect(() => { load() }, [code])

  const saveEdit = async (e) => {
    e.preventDefault()
    try {
      await api.updateAsset(data.asset.id, edit)
      setToast({ message: 'Asset updated', type: 'success' })
      load()
    } catch (err) {
      setToast({ message: err.message, type: 'error' })
    }
  }

  if (error) return <div className="card"><p style={{ color: 'var(--bad)' }}>{error}</p></div>
  if (!data) return <p>Loading…</p>
  const { asset, logs } = data

  return (
    <div>
      <h2 className="page-title">{asset.name}</h2>
      <p className="page-sub row" style={{ gap: 6, display: 'inline-flex' }}>
        <Icon name={asset.category_icon} size={15} /> {asset.category_name} · Registered {asset.created_at}
      </p>

      <div className="id-card no-print">
        <img src={api.assetQrPngUrl(asset.id)} alt={asset.uid} />
        <div style={{ flex: 1 }}>
          <div className="uid-tag mono">{asset.uid}</div>
          <p style={{ color: 'var(--muted)', margin: '10px 0 14px', fontSize: 13 }}>{asset.description || 'No description provided.'}</p>
          <div className="row wrap">
            <span className={`badge ${asset.status}`}>{asset.status.replace('_', ' ')}</span>
            <span className={`badge ${asset.condition}`}>{asset.condition}</span>
            {asset.location && <span className="chip"><Icon name="location" size={13} /> {asset.location}</span>}
            {asset.assigned_to && <span className="chip"><Icon name="person" size={13} /> {asset.assigned_to}</span>}
          </div>
        </div>
      </div>

      <div className="grid cols-2" style={{ marginTop: 20 }}>
        <div className="card">
          <h3>Details</h3>
          <table>
            <tbody>
              <tr><td>Brand</td><td>{asset.brand || '-'}</td></tr>
              <tr><td>Model</td><td>{asset.model || '-'}</td></tr>
              <tr><td>Serial Number</td><td className="mono">{asset.serial_number || '-'}</td></tr>
              <tr><td>Purchase Date</td><td>{asset.purchase_date || '-'}</td></tr>
              <tr><td>Purchase Value</td><td>{asset.purchase_value ? `₹${asset.purchase_value}` : '-'}</td></tr>
              <tr><td>Universal ID</td><td className="mono"><strong>{asset.uid}</strong></td></tr>
            </tbody>
          </table>

          <h3 style={{ marginTop: 22 }}>Update Status / Assignment</h3>
          <form onSubmit={saveEdit}>
            <div className="row">
              <div style={{ flex: 1 }}>
                <label>Status</label>
                <select value={edit.status} onChange={e => setEdit({ ...edit, status: e.target.value })}>
                  {STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label>Condition</label>
                <select value={edit.condition} onChange={e => setEdit({ ...edit, condition: e.target.value })}>
                  {CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <label>Location</label>
            <input value={edit.location} onChange={e => setEdit({ ...edit, location: e.target.value })} />
            <label>Assigned To</label>
            <input value={edit.assigned_to} onChange={e => setEdit({ ...edit, assigned_to: e.target.value })} />
            <label>Notes</label>
            <input value={edit.notes} onChange={e => setEdit({ ...edit, notes: e.target.value })} />
            <div style={{ marginTop: 14 }}>
              <button className="btn" type="submit">Save Changes</button>
            </div>
          </form>
        </div>

        <div className="card no-print">
          <div className="row between">
            <h3 style={{ margin: 0 }}>Printable QR Label</h3>
            <button className="btn secondary sm" onClick={() => window.print()}>Print</button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', padding: '20px 0' }}>
            <div className="asset-label">
              <div className="tag-head">
                <span className="org">ClickField Assets</span>
                <span className="cat"><Icon name={asset.category_icon} size={11} /> {asset.category_name}</span>
              </div>
              <div className="tag-body">
                <img src={api.assetQrPngUrl(asset.id)} alt={asset.uid} />
                <div className="tag-info">
                  <div className="name">{asset.name}</div>
                  <div className="desc">{(asset.description || `${asset.brand || ''} ${asset.model || ''}`).slice(0, 90)}</div>
                  <div className="tag-uid">{asset.uid}</div>
                </div>
              </div>
              <div className="tag-foot">Scan to verify · if unreadable, quote ID {asset.uid}</div>
            </div>
          </div>

          <h3 style={{ marginTop: 10 }}>Activity Log</h3>
          <div style={{ maxHeight: 260, overflow: 'auto' }}>
            <table>
              <thead><tr><th>Time</th><th>Action</th><th>Change</th></tr></thead>
              <tbody>
                {logs.map(l => (
                  <tr key={l.id}>
                    <td>{l.timestamp}</td>
                    <td>{l.action}</td>
                    <td>{l.from_value && l.to_value ? `${l.from_value} → ${l.to_value}` : (l.to_value || l.notes || '-')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <div className="print-only">
        <div className="asset-label">
          <div className="tag-head">
            <span className="org">ClickField Assets</span>
            <span className="cat"><Icon name={asset.category_icon} size={11} /> {asset.category_name}</span>
          </div>
          <div className="tag-body">
            <img src={api.assetQrPngUrl(asset.id)} alt={asset.uid} />
            <div className="tag-info">
              <div className="name">{asset.name}</div>
              <div className="desc">{(asset.description || `${asset.brand || ''} ${asset.model || ''}`).slice(0, 90)}</div>
              <div className="tag-uid">{asset.uid}</div>
            </div>
          </div>
          <div className="tag-foot">Scan to verify · if unreadable, quote ID {asset.uid}</div>
        </div>
      </div>

      <Toast {...toast} onClose={() => setToast(null)} />
    </div>
  )
}
