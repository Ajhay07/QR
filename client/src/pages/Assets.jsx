import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Plus, Search, SlidersHorizontal, MoreHorizontal, ChevronLeft, ChevronRight, LayoutGrid } from 'lucide-react'
import { api } from '../api.js'
import Toast from '../components/Toast.jsx'
import Icon, { CATEGORY_ICONS } from '../components/Icon.jsx'

const CONDITIONS = ['new', 'good', 'fair', 'damaged', 'retired']
const ICON_KEYS = Object.keys(CATEGORY_ICONS)
const PAGE_SIZE = 7

export default function Assets() {
  const [categories, setCategories] = useState([])
  const [items, setItems] = useState([])
  const [activeCat, setActiveCat] = useState(null)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(new Set())
  const [toast, setToast] = useState(null)
  const [showNewCat, setShowNewCat] = useState(false)
  const [catForm, setCatForm] = useState({ name: '', prefix: '', icon: 'package' })
  const formRef = useRef(null)

  const [form, setForm] = useState({
    name: '', category_id: '', description: '', brand: '', model: '', serial_number: '',
    condition: 'new', location: '', assigned_to: '', purchase_date: '', purchase_value: '',
  })

  const loadCats = () => { api.assetCategories().then(setCategories) }
  const loadItems = () => {
    const params = {}
    if (activeCat) params.category_id = activeCat
    if (search) params.q = search
    api.assets(params).then(res => { setItems(res); setPage(1) })
  }

  useEffect(loadCats, [])
  useEffect(loadItems, [activeCat, search])

  const submitCat = async (e) => {
    e.preventDefault()
    try {
      await api.addAssetCategory(catForm)
      setCatForm({ name: '', prefix: '', icon: 'package' })
      setShowNewCat(false)
      setToast({ message: 'Category created', type: 'success' })
      loadCats()
    } catch (err) {
      setToast({ message: err.message, type: 'error' })
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    try {
      const asset = await api.addAsset({ ...form, purchase_value: form.purchase_value || null })
      setToast({ message: `Tagged as ${asset.uid}`, type: 'success' })
      setForm({ name: '', category_id: form.category_id, description: '', brand: '', model: '', serial_number: '', condition: 'new', location: '', assigned_to: '', purchase_date: '', purchase_value: '' })
      loadCats(); loadItems()
    } catch (err) {
      setToast({ message: err.message, type: 'error' })
    }
  }

  const exportCsv = () => {
    const cols = ['uid', 'name', 'category_name', 'brand', 'model', 'serial_number', 'condition', 'status', 'location', 'assigned_to']
    const head = ['UID', 'Name', 'Category', 'Brand', 'Model', 'Serial', 'Condition', 'Status', 'Location', 'Assigned To']
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const rows = items.map(a => cols.map(c => esc(a[c])).join(','))
    const csv = [head.join(','), ...rows].join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url; a.download = 'asset-register.csv'; a.click()
    URL.revokeObjectURL(url)
    setToast({ message: `Exported ${items.length} assets`, type: 'success' })
  }

  const focusForm = () => {
    formRef.current?.scrollIntoView({ behavior: 'smooth' })
    formRef.current?.querySelector('select,input')?.focus()
  }

  const toggleRow = (id) => {
    setSelected(prev => {
      const n = new Set(prev)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })
  }

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const pageItems = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const rangeStart = items.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(page * PAGE_SIZE, items.length)

  return (
    <div>
      <div className="page-head">
        <div>
          <h2 className="page-title">Asset Register</h2>
          <p className="page-sub" style={{ margin: '4px 0 0' }}>Tag, categorize and trace every physical asset with a scannable QR label and a permanent universal ID.</p>
        </div>
        <div className="row">
          <button className="btn secondary" onClick={exportCsv}>
            <Download size={16} style={{ marginRight: 6, verticalAlign: -3 }} />Export
          </button>
          <button className="btn" onClick={focusForm}>
            <Plus size={16} style={{ marginRight: 5, verticalAlign: -3 }} />Register Asset
          </button>
        </div>
      </div>

      <div className="cat-tabs">
        <button className={`cat-tab ${!activeCat ? 'active' : ''}`} onClick={() => setActiveCat(null)}>
          <LayoutGrid size={18} /><span>All Assets</span><span className="ct-count">{items.length}</span>
        </button>
        {categories.map(c => (
          <button key={c.id} className={`cat-tab ${activeCat === String(c.id) ? 'active' : ''}`} onClick={() => setActiveCat(String(c.id))}>
            <Icon name={c.icon} size={18} strokeWidth={1.9} /><span>{c.name}</span><span className="ct-count">{c.asset_count}</span>
          </button>
        ))}
        <button className="cat-tab add" onClick={() => setShowNewCat(v => !v)}>
          <Plus size={18} /><span>New Category</span>
        </button>
      </div>

      {showNewCat && (
        <form onSubmit={submitCat} className="card tight row wrap" style={{ marginBottom: 18, gap: 14 }}>
          <div style={{ flex: '1 1 160px' }}>
            <label>Category Name</label>
            <input required value={catForm.name} onChange={e => setCatForm({ ...catForm, name: e.target.value })} placeholder="e.g. Vehicles" />
          </div>
          <div style={{ flex: '0 1 100px' }}>
            <label>Prefix</label>
            <input required maxLength={4} value={catForm.prefix} onChange={e => setCatForm({ ...catForm, prefix: e.target.value.toUpperCase() })} placeholder="VEH" />
          </div>
          <div style={{ flex: '0 1 150px' }}>
            <label>Icon</label>
            <select value={catForm.icon} onChange={e => setCatForm({ ...catForm, icon: e.target.value })}>
              {ICON_KEYS.map(k => <option key={k} value={k}>{k}</option>)}
            </select>
          </div>
          <button className="btn" style={{ marginTop: 22 }} type="submit">Create</button>
        </form>
      )}

      <div className="asset-layout">
        <div className="card asset-form-card" ref={formRef}>
          <h3>Register New Asset</h3>
          <form onSubmit={submit}>
            <label>Category <span className="req">*</span></label>
            <select required value={form.category_id} onChange={e => setForm({ ...form, category_id: e.target.value })}>
              <option value="" disabled>Select category</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <label>Asset Name <span className="req">*</span></label>
            <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g., Office Chair, Dell Laptop, Ceiling Fan" />
            <label>Short Description</label>
            <textarea rows={2} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Ergonomic mesh chair, black, adjustable height" />
            <div className="row">
              <div style={{ flex: 1 }}>
                <label>Brand</label>
                <input value={form.brand} onChange={e => setForm({ ...form, brand: e.target.value })} placeholder="e.g., Dell" />
              </div>
              <div style={{ flex: 1 }}>
                <label>Model</label>
                <input value={form.model} onChange={e => setForm({ ...form, model: e.target.value })} placeholder="e.g., Latitude 5420" />
              </div>
            </div>
            <label>Serial Number</label>
            <input value={form.serial_number} onChange={e => setForm({ ...form, serial_number: e.target.value })} placeholder="e.g., CN12345" />
            <div className="row">
              <div style={{ flex: 1 }}>
                <label>Condition</label>
                <select value={form.condition} onChange={e => setForm({ ...form, condition: e.target.value })}>
                  {CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label>Location</label>
                <input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="3rd Floor - Room 302" />
              </div>
            </div>
            <label>Assigned To</label>
            <input value={form.assigned_to} onChange={e => setForm({ ...form, assigned_to: e.target.value })} placeholder="Employee name / department" />
            <button className="btn block" style={{ marginTop: 18 }} type="submit">Register Asset</button>
          </form>
        </div>

        <div className="card asset-table-card">
          <div className="row between" style={{ marginBottom: 16 }}>
            <h3 style={{ margin: 0 }}>Assets ({items.length})</h3>
            <div className="row" style={{ gap: 10 }}>
              <div className="table-search">
                <Search size={16} className="ts-ic" />
                <input placeholder="Search by name, UID, serial, assignee..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <button className="icon-btn square" title="Filters"><SlidersHorizontal size={18} /></button>
            </div>
          </div>

          {items.length === 0 ? (
            <div className="empty-state">No assets found. Register your first one.</div>
          ) : (
            <>
              <table className="asset-table">
                <thead>
                  <tr>
                    <th className="col-check"><input type="checkbox" disabled /></th>
                    <th>UID</th><th>Name</th><th>Category</th><th>Condition</th><th>Status</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map(a => (
                    <tr key={a.id}>
                      <td className="col-check"><input type="checkbox" checked={selected.has(a.id)} onChange={() => toggleRow(a.id)} /></td>
                      <td><Link to={`/asset/${a.uid}`} className="uid-link">{a.uid}</Link></td>
                      <td className="cell-name">{a.name}</td>
                      <td><span className="cell-cat"><Icon name={a.category_icon} size={17} strokeWidth={1.9} /> {a.category_name}</span></td>
                      <td><span className={`badge ${a.condition}`}>{a.condition}</span></td>
                      <td><span className={`badge ${a.status}`}>{a.status.replace('_', ' ')}</span></td>
                      <td><Link to={`/asset/${a.uid}`} className="icon-btn square sm" title="View"><MoreHorizontal size={18} /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="pagination">
                <span className="pg-info">Showing {rangeStart}–{rangeEnd} of {items.length} assets</span>
                <div className="pg-controls">
                  <button className="pg-btn" disabled={page === 1} onClick={() => setPage(p => p - 1)}><ChevronLeft size={18} /></button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                    <button key={p} className={`pg-btn ${p === page ? 'active' : ''}`} onClick={() => setPage(p)}>{p}</button>
                  ))}
                  <button className="pg-btn" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}><ChevronRight size={18} /></button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      <Toast {...toast} onClose={() => setToast(null)} />
    </div>
  )
}
