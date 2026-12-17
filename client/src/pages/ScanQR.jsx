import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Html5Qrcode } from 'html5-qrcode'
import { api } from '../api.js'
import ScanActionPanel from '../components/ScanActionPanel.jsx'

export default function ScanQR() {
  const [manual, setManual] = useState('')
  const [scanning, setScanning] = useState(false)
  const [error, setError] = useState('')
  const [activeQr, setActiveQr] = useState(null)
  const scannerRef = useRef(null)
  const navigate = useNavigate()

  // A code could be a general asset UID/QR, or a manufacturing item QR.
  // Assets go straight to their profile page; manufacturing items open the
  // PIN-gated inward/outward/transfer/consumption action panel right here.
  const goTo = async (raw) => {
    const code = raw?.trim()
    if (!code) return
    setError('')
    try {
      await api.assetLookup(code)
      navigate(`/asset/${code}`)
      return
    } catch {}
    try {
      await api.itemByQr(code)
      setActiveQr(code)
      return
    } catch {}
    setError(`No asset or inventory item found for "${code}"`)
  }

  const startScan = async () => {
    setError('')
    setScanning(true)
    try {
      const html5Qr = new Html5Qrcode('qr-reader')
      scannerRef.current = html5Qr
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: 250 },
        (decodedText) => {
          stopScan()
          goTo(decodedText)
        },
        () => {},
      )
    } catch (e) {
      setError('Could not access camera: ' + e.message)
      setScanning(false)
    }
  }

  const stopScan = async () => {
    if (scannerRef.current) {
      try { await scannerRef.current.stop(); await scannerRef.current.clear() } catch {}
    }
    setScanning(false)
  }

  useEffect(() => () => { stopScan() }, [])

  if (activeQr) {
    return (
      <div>
        <h2>Scan QR Code</h2>
        <ScanActionPanel qrCode={activeQr} onClose={() => { setActiveQr(null); setManual('') }} />
      </div>
    )
  }

  return (
    <div>
      <h2>Scan QR Code</h2>
      <p className="page-sub">Scan a manufacturing item to inward, outward, transfer or log production consumption — all from one code, protected by an operator PIN.</p>
      <div className="grid cols-2">
        <div className="card scanner-box">
          <h3>Camera Scan</h3>
          <div id="qr-reader" style={{ width: '100%' }}></div>
          <div style={{ marginTop: 12 }}>
            {!scanning ? (
              <button className="btn" onClick={startScan}>Start Camera</button>
            ) : (
              <button className="btn secondary" onClick={stopScan}>Stop Camera</button>
            )}
          </div>
          {error && <p style={{ color: 'var(--bad)' }}>{error}</p>}
        </div>

        <div className="card">
          <h3>Manual / Barcode Scanner Entry</h3>
          <p style={{ color: 'var(--muted)', fontSize: 13 }}>
            Works with USB handheld scanners too — they type the code and press Enter.
          </p>
          <form onSubmit={(e) => { e.preventDefault(); goTo(manual) }}>
            <label>QR / Item Code</label>
            <input autoFocus value={manual} onChange={e => setManual(e.target.value)} placeholder="RM-XXXXXXXX or ITE-00001" />
            <div style={{ marginTop: 14 }}>
              <button className="btn" type="submit">Go</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
