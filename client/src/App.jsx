import { NavLink, Routes, Route, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { Search, Plus, Bell, HelpCircle, ChevronRight } from 'lucide-react'
import Logo from './components/Logo.jsx'
import Dashboard from './pages/Dashboard.jsx'
import RawMaterials from './pages/RawMaterials.jsx'
import Production from './pages/Production.jsx'
import FinishedGoods from './pages/FinishedGoods.jsx'
import ScanQR from './pages/ScanQR.jsx'
import Dispatch from './pages/Dispatch.jsx'
import Purchases from './pages/Purchases.jsx'
import Partners from './pages/Partners.jsx'
import History from './pages/History.jsx'
import ItemDetail from './pages/ItemDetail.jsx'
import Assets from './pages/Assets.jsx'
import AssetDetail from './pages/AssetDetail.jsx'
import ThemeToggle from './components/ThemeToggle.jsx'
import Icon from './components/Icon.jsx'

const overviewLinks = [
  { to: '/', label: 'Dashboard', end: true, ic: 'dashboard' },
  { to: '/assets', label: 'Asset Register', end: true, ic: 'assets' },
]

const operationsLinks = [
  { to: '/raw-materials', label: 'Raw Materials', ic: 'raw_materials' },
  { to: '/production', label: 'Production', ic: 'production' },
  { to: '/finished-goods', label: 'Finished Goods', ic: 'finished_goods' },
  { to: '/dispatch', label: 'Dispatch', ic: 'dispatch' },
  { to: '/purchases', label: 'Purchase Orders', ic: 'purchases' },
]

const systemLinks = [
  { to: '/scan', label: 'Scan QR', ic: 'scan' },
  { to: '/partners', label: 'Suppliers & Customers', ic: 'partners' },
  { to: '/history', label: 'Transaction History', ic: 'history' },
]

function NavLinks({ links }) {
  return links.map((l) => (
    <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => isActive ? 'active' : ''}>
      <span className="ic"><Icon name={l.ic} size={18} strokeWidth={1.9} /></span>{l.label}
    </NavLink>
  ))
}

function TopBar() {
  const [q, setQ] = useState('')
  const navigate = useNavigate()
  const submit = (e) => {
    e.preventDefault()
    if (q.trim()) navigate(`/asset/${encodeURIComponent(q.trim())}`)
  }
  return (
    <div className="topbar">
      <form className="search" onSubmit={submit}>
        <Search size={17} className="search-ic" />
        <input placeholder="Search asset UID / QR code..." value={q} onChange={e => setQ(e.target.value)} />
        <kbd className="search-kbd">⌘ K</kbd>
      </form>
      <div className="topbar-actions">
        <ThemeToggle />
        <button className="icon-btn" title="Notifications">
          <Bell size={19} />
          <span className="notif-dot" />
        </button>
        <button className="icon-btn" title="Help">
          <HelpCircle size={19} />
        </button>
        <button className="btn" onClick={() => navigate('/assets')}>
          <Plus size={16} style={{ marginRight: 5, verticalAlign: -3 }} />New Asset
        </button>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand brand-wordmark">
          <Logo size={30} />
          <div className="sub">Inventory & Asset Management</div>
        </div>
        <nav>
          <div className="nav-group-label">Overview</div>
          <NavLinks links={overviewLinks} />
          <div className="nav-group-label">Operations</div>
          <NavLinks links={operationsLinks} />
          <div className="nav-group-label">System</div>
          <NavLinks links={systemLinks} />
        </nav>
        <button className="sidebar-user">
          <div className="avatar">OP</div>
          <div className="su-text">
            <div className="name">Operator</div>
            <div className="role">Floor Access</div>
          </div>
          <ChevronRight size={18} className="su-chevron" />
        </button>
      </aside>
      <main className="main">
        <TopBar />
        <div className="content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/scan" element={<ScanQR />} />
            <Route path="/assets" element={<Assets />} />
            <Route path="/asset/:code" element={<AssetDetail />} />
            <Route path="/raw-materials" element={<RawMaterials />} />
            <Route path="/production" element={<Production />} />
            <Route path="/finished-goods" element={<FinishedGoods />} />
            <Route path="/dispatch" element={<Dispatch />} />
            <Route path="/purchases" element={<Purchases />} />
            <Route path="/partners" element={<Partners />} />
            <Route path="/history" element={<History />} />
            <Route path="/item/:qr" element={<ItemDetail />} />
          </Routes>
        </div>
      </main>
    </div>
  )
}
