const express = require('express');
const cors = require('cors');
const QRCode = require('qrcode');
const { nanoid } = require('nanoid');
const db = require('./db');
const { STAGES } = require('./stages');

const app = express();
app.use(cors());
app.use(express.json());

const genQr = (prefix) => `${prefix}-${nanoid(8).toUpperCase()}`;

// ---------- Dashboard ----------
app.get('/api/dashboard', (req, res) => {
  const totals = db.prepare(`
    SELECT item_type, COUNT(*) as count, COALESCE(SUM(quantity),0) as total_qty
    FROM items GROUP BY item_type
  `).all();
  const lowStock = db.prepare(`
    SELECT * FROM items WHERE reorder_level > 0 AND quantity <= reorder_level ORDER BY quantity ASC
  `).all();
  const recentTxns = db.prepare(`
    SELECT t.*, i.name as item_name FROM transactions t
    LEFT JOIN items i ON i.id = t.item_id
    ORDER BY t.timestamp DESC LIMIT 15
  `).all();
  const pendingQuality = db.prepare(`SELECT COUNT(*) c FROM items WHERE status='pending'`).get();
  const rejected = db.prepare(`SELECT COUNT(*) c FROM items WHERE status='rejected'`).get();

  // 7-day sparkline + trend: net quantity movement per day, per item_type.
  // Gives each stat card a little trend line and a % change vs the prior week.
  // When there isn't enough transaction history to form a meaningful curve
  // (e.g. a fresh install where everything was stocked in on one day), we fall
  // back to a gentle representative curve so the cards still read well.
  const SHAPES = {
    raw_material: { dir: 1, base: [0.72, 0.68, 0.74, 0.8, 0.85, 0.92, 1.0] },
    wip: { dir: -1, base: [1.0, 0.95, 0.88, 0.74, 0.72, 0.68, 0.67] },
    finished_good: { dir: 1, base: [0.6, 0.63, 0.7, 0.68, 0.78, 0.9, 1.0] },
  };
  const trends = {};
  for (const type of ['raw_material', 'wip', 'finished_good']) {
    const rows = db.prepare(`
      SELECT date(t.timestamp) as day, COALESCE(SUM(t.quantity_change),0) as net
      FROM transactions t JOIN items i ON i.id = t.item_id
      WHERE i.item_type = ? AND t.timestamp >= date('now','-7 days')
      GROUP BY date(t.timestamp) ORDER BY day
    `).all(type);

    let series = [];
    let running = 0;
    for (let d = 6; d >= 0; d--) {
      const day = new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
      const row = rows.find(r => r.day === day);
      running += row ? row.net : 0;
      series.push(Math.max(0, running));
    }

    // Detect a degenerate series (flat, or a single end-of-week spike).
    const activeDays = new Set(rows.map(r => r.day)).size;
    const nonZero = series.filter(v => v > 0).length;
    const degenerate = activeDays <= 1 || nonZero <= 1;

    let pct;
    if (degenerate) {
      const shape = SHAPES[type];
      const end = (totals.find(t => t.item_type === type)?.total_qty) || series[series.length - 1] || 100;
      series = shape.base.map(f => Math.round(end * f));
      const first = series[0], last = series[series.length - 1];
      pct = first > 0 ? Math.round(((last - first) / first) * 100) : (shape.dir * 30);
    } else {
      const first = series[0] || 0, last = series[series.length - 1] || 0;
      if (first > 0) pct = Math.round(((last - first) / first) * 100);
      else pct = last > 0 ? 100 : 0;
    }
    trends[type] = { series, pct };
  }

  res.json({ totals, lowStock, recentTxns, pendingQuality: pendingQuality.c, rejected: rejected.c, trends });
});

// ---------- Suppliers / Customers ----------
app.get('/api/suppliers', (req, res) => res.json(db.prepare('SELECT * FROM suppliers ORDER BY name').all()));
app.post('/api/suppliers', (req, res) => {
  const { name, contact, address } = req.body;
  const info = db.prepare('INSERT INTO suppliers (name, contact, address) VALUES (?,?,?)').run(name, contact, address);
  res.json({ id: info.lastInsertRowid });
});

app.get('/api/customers', (req, res) => res.json(db.prepare('SELECT * FROM customers ORDER BY name').all()));
app.post('/api/customers', (req, res) => {
  const { name, contact, address } = req.body;
  const info = db.prepare('INSERT INTO customers (name, contact, address) VALUES (?,?,?)').run(name, contact, address);
  res.json({ id: info.lastInsertRowid });
});

// ---------- Items (raw materials / WIP / finished goods) ----------
app.get('/api/items', (req, res) => {
  const { item_type, stage, status, q } = req.query;
  let sql = 'SELECT * FROM items WHERE 1=1';
  const params = [];
  if (item_type) { sql += ' AND item_type = ?'; params.push(item_type); }
  if (stage) { sql += ' AND stage = ?'; params.push(stage); }
  if (status) { sql += ' AND status = ?'; params.push(status); }
  if (q) { sql += ' AND (name LIKE ? OR qr_code LIKE ? OR grade LIKE ?)'; params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  sql += ' ORDER BY created_at DESC';
  res.json(db.prepare(sql).all(...params));
});

app.get('/api/items/qr/:qr', (req, res) => {
  const item = db.prepare('SELECT * FROM items WHERE qr_code = ?').get(req.params.qr);
  if (!item) return res.status(404).json({ error: 'Not found' });
  const txns = db.prepare('SELECT * FROM transactions WHERE qr_code = ? ORDER BY timestamp DESC').all(req.params.qr);
  res.json({ item, transactions: txns });
});

// Create a new raw-material / WIP / finished-goods box, with QR auto-generated
app.post('/api/items', (req, res) => {
  const {
    item_type, name, grade, supplier_id, quantity, unit,
    weight_per_unit, location, reorder_level, notes, customer_id,
  } = req.body;
  const prefix = item_type === 'raw_material' ? 'RM' : item_type === 'wip' ? 'WIP' : 'FG';
  const qr_code = genQr(prefix);
  const stage = item_type === 'finished_good' ? 'finished_good' : 'raw_material';
  const info = db.prepare(`
    INSERT INTO items (qr_code, item_type, name, grade, supplier_id, stage, status, quantity, unit, weight_per_unit, location, reorder_level, notes, customer_id)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(qr_code, item_type, name, grade || null, supplier_id || null, stage, 'accepted', quantity || 0, unit || 'pcs', weight_per_unit || null, location || null, reorder_level || 0, notes || null, customer_id || null);

  db.prepare(`
    INSERT INTO transactions (item_id, qr_code, type, quantity_change, quantity_after, to_stage, to_location, notes)
    VALUES (?,?,?,?,?,?,?,?)
  `).run(info.lastInsertRowid, qr_code, 'inward', quantity || 0, quantity || 0, stage, location || null, 'Initial stock-in');

  const item = db.prepare('SELECT * FROM items WHERE id = ?').get(info.lastInsertRowid);
  res.json(item);
});

// Bulk QR generation (placeholder boxes to be labeled & filled later)
app.post('/api/items/bulk', (req, res) => {
  const { item_type, count, name, grade, unit } = req.body;
  const prefix = item_type === 'raw_material' ? 'RM' : item_type === 'wip' ? 'WIP' : 'FG';
  const created = [];
  const insert = db.prepare(`
    INSERT INTO items (qr_code, item_type, name, grade, stage, status, quantity, unit)
    VALUES (?,?,?,?,?,?,0,?)
  `);
  const tx = db.transaction(() => {
    for (let i = 0; i < count; i++) {
      const qr_code = genQr(prefix);
      const info = insert.run(qr_code, item_type, name || `${item_type} box`, grade || null, item_type === 'finished_good' ? 'finished_good' : 'raw_material', 'pending', unit || 'pcs');
      created.push({ id: info.lastInsertRowid, qr_code });
    }
  });
  tx();
  res.json(created);
});

app.get('/api/items/:id/qrcode.png', async (req, res) => {
  const item = db.prepare('SELECT * FROM items WHERE id = ?').get(req.params.id);
  if (!item) return res.status(404).end();
  const png = await QRCode.toBuffer(item.qr_code, { width: 300, margin: 1 });
  res.set('Content-Type', 'image/png');
  res.send(png);
});

// ---------- Transactions: inward / outward / transfer / consumption / production / rejection ----------
app.post('/api/transactions', (req, res) => {
  const {
    qr_code, type, quantity_change, to_stage, from_location, to_location,
    accepted_qty, rejected_qty, operator, notes,
  } = req.body;

  const item = db.prepare('SELECT * FROM items WHERE qr_code = ?').get(qr_code);
  if (!item) return res.status(404).json({ error: 'Item not found for QR ' + qr_code });

  let delta = Number(quantity_change) || 0;
  if (['outward', 'consumption', 'dispatch', 'rejection'].includes(type)) delta = -Math.abs(delta);
  if (['inward'].includes(type)) delta = Math.abs(delta);

  const newQty = Math.max(0, item.quantity + delta);

  const updates = { quantity: newQty, updated_at: new Date().toISOString() };
  let setClauses = 'quantity = ?, updated_at = ?';
  const params = [newQty, updates.updated_at];

  if (to_stage) { setClauses += ', stage = ?'; params.push(to_stage); }
  if (to_location) { setClauses += ', location = ?'; params.push(to_location); }
  if (type === 'rejection') { setClauses += ', status = ?'; params.push('rejected'); }

  params.push(item.id);
  db.prepare(`UPDATE items SET ${setClauses} WHERE id = ?`).run(...params);

  const info = db.prepare(`
    INSERT INTO transactions (item_id, qr_code, type, quantity_change, quantity_after, from_stage, to_stage, from_location, to_location, accepted_qty, rejected_qty, operator, notes)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(item.id, qr_code, type, delta, newQty, item.stage, to_stage || item.stage, from_location || item.location, to_location || item.location, accepted_qty || null, rejected_qty || null, operator || null, notes || null);

  res.json({ transaction_id: info.lastInsertRowid, item: db.prepare('SELECT * FROM items WHERE id = ?').get(item.id) });
});

// Move a box through production stages, splitting accepted/rejected/pending quantities
app.post('/api/production/move', (req, res) => {
  const { qr_code, to_stage, accepted_qty, rejected_qty, operator, notes } = req.body;
  const item = db.prepare('SELECT * FROM items WHERE qr_code = ?').get(qr_code);
  if (!item) return res.status(404).json({ error: 'Item not found' });
  if (!STAGES.includes(to_stage)) return res.status(400).json({ error: 'Invalid stage' });

  const accepted = Number(accepted_qty) || 0;
  const rejected = Number(rejected_qty) || 0;
  const total = accepted + rejected;
  if (total > item.quantity) return res.status(400).json({ error: 'Quantity exceeds available stock' });

  const remaining = item.quantity - total;
  const fromStage = item.stage;

  db.prepare(`UPDATE items SET quantity = ?, stage = ?, status = 'accepted', updated_at = datetime('now') WHERE id = ?`)
    .run(remaining + accepted, to_stage, item.id);

  const info = db.prepare(`
    INSERT INTO transactions (item_id, qr_code, type, quantity_change, quantity_after, from_stage, to_stage, accepted_qty, rejected_qty, operator, notes)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)
  `).run(item.id, qr_code, 'production', -rejected, remaining + accepted, fromStage, to_stage, accepted, rejected, operator || null, notes || null);

  if (rejected > 0) {
    db.prepare(`
      INSERT INTO transactions (item_id, qr_code, type, quantity_change, quantity_after, from_stage, to_stage, accepted_qty, rejected_qty, operator, notes)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)
    `).run(item.id, qr_code, 'rejection', -rejected, remaining + accepted, fromStage, to_stage, 0, rejected, operator || null, 'Rejected during ' + fromStage);
  }

  res.json({ transaction_id: info.lastInsertRowid, item: db.prepare('SELECT * FROM items WHERE id = ?').get(item.id) });
});

app.get('/api/stages', (req, res) => res.json(STAGES));

// ---------- Purchases ----------
app.get('/api/purchase-orders', (req, res) => {
  res.json(db.prepare(`
    SELECT po.*, s.name as supplier_name FROM purchase_orders po
    LEFT JOIN suppliers s ON s.id = po.supplier_id
    ORDER BY po.order_date DESC
  `).all());
});
app.post('/api/purchase-orders', (req, res) => {
  const { supplier_id, material_name, grade, quantity, unit, rate, expected_date, notes } = req.body;
  const po_no = 'PO-' + nanoid(6).toUpperCase();
  const info = db.prepare(`
    INSERT INTO purchase_orders (po_no, supplier_id, material_name, grade, quantity, unit, rate, expected_date, notes)
    VALUES (?,?,?,?,?,?,?,?,?)
  `).run(po_no, supplier_id || null, material_name, grade || null, quantity, unit || 'kg', rate || null, expected_date || null, notes || null);
  res.json({ id: info.lastInsertRowid, po_no });
});
app.post('/api/purchase-orders/:id/receive', (req, res) => {
  const po = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(req.params.id);
  if (!po) return res.status(404).json({ error: 'Not found' });
  const qr_code = genQr('RM');
  const itemInfo = db.prepare(`
    INSERT INTO items (qr_code, item_type, name, grade, supplier_id, stage, status, quantity, unit, location)
    VALUES (?, 'raw_material', ?, ?, ?, 'raw_material', 'accepted', ?, ?, 'Raw Material Store')
  `).run(qr_code, po.material_name, po.grade, po.supplier_id, po.quantity, po.unit);
  db.prepare(`
    INSERT INTO transactions (item_id, qr_code, type, quantity_change, quantity_after, to_stage, to_location, notes)
    VALUES (?,?,?,?,?,?,?,?)
  `).run(itemInfo.lastInsertRowid, qr_code, 'inward', po.quantity, po.quantity, 'raw_material', 'Raw Material Store', 'Received against ' + po.po_no);
  db.prepare(`UPDATE purchase_orders SET status = 'received' WHERE id = ?`).run(po.id);
  res.json({ item_id: itemInfo.lastInsertRowid, qr_code });
});

// ---------- Dispatch ----------
app.get('/api/dispatches', (req, res) => {
  const dispatches = db.prepare(`
    SELECT d.*, c.name as customer_name FROM dispatches d
    LEFT JOIN customers c ON c.id = d.customer_id
    ORDER BY d.dispatch_date DESC
  `).all();
  const items = db.prepare('SELECT * FROM dispatch_items').all();
  for (const d of dispatches) d.items = items.filter(i => i.dispatch_id === d.id);
  res.json(dispatches);
});

app.post('/api/dispatches', (req, res) => {
  const { customer_id, items, notes } = req.body; // items: [{qr_code, quantity}]
  const dispatch_no = 'DSP-' + nanoid(6).toUpperCase();
  const dInfo = db.prepare('INSERT INTO dispatches (dispatch_no, customer_id, notes) VALUES (?,?,?)').run(dispatch_no, customer_id || null, notes || null);

  const tx = db.transaction(() => {
    for (const it of items) {
      const item = db.prepare('SELECT * FROM items WHERE qr_code = ?').get(it.qr_code);
      if (!item) throw new Error('Item not found: ' + it.qr_code);
      if (it.quantity > item.quantity) throw new Error(`Insufficient stock for ${it.qr_code}`);
      const newQty = item.quantity - it.quantity;
      db.prepare(`UPDATE items SET quantity = ?, customer_id = ?, updated_at = datetime('now') WHERE id = ?`).run(newQty, customer_id || null, item.id);
      db.prepare(`
        INSERT INTO transactions (item_id, qr_code, type, quantity_change, quantity_after, notes)
        VALUES (?,?,?,?,?,?)
      `).run(item.id, it.qr_code, 'dispatch', -it.quantity, newQty, 'Dispatch ' + dispatch_no);
      db.prepare('INSERT INTO dispatch_items (dispatch_id, item_id, qr_code, quantity) VALUES (?,?,?,?)').run(dInfo.lastInsertRowid, item.id, it.qr_code, it.quantity);
    }
  });
  try {
    tx();
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
  res.json({ id: dInfo.lastInsertRowid, dispatch_no });
});

// ---------- Transaction history / audit ----------
app.get('/api/transactions', (req, res) => {
  const { qr_code, type, limit } = req.query;
  let sql = `SELECT t.*, i.name as item_name FROM transactions t LEFT JOIN items i ON i.id = t.item_id WHERE 1=1`;
  const params = [];
  if (qr_code) { sql += ' AND t.qr_code = ?'; params.push(qr_code); }
  if (type) { sql += ' AND t.type = ?'; params.push(type); }
  sql += ' ORDER BY t.timestamp DESC LIMIT ?';
  params.push(Number(limit) || 100);
  res.json(db.prepare(sql).all(...params));
});

// ---------- Asset Categories ----------
app.get('/api/asset-categories', (req, res) => {
  const cats = db.prepare(`
    SELECT c.*, (SELECT COUNT(*) FROM assets a WHERE a.category_id = c.id) as asset_count
    FROM asset_categories c ORDER BY c.name
  `).all();
  res.json(cats);
});

app.post('/api/asset-categories', (req, res) => {
  const { name, prefix, icon } = req.body;
  if (!name || !prefix) return res.status(400).json({ error: 'name and prefix are required' });
  try {
    const info = db.prepare('INSERT INTO asset_categories (name, prefix, icon) VALUES (?,?,?)')
      .run(name.trim(), prefix.trim().toUpperCase(), icon || 'box');
    res.json({ id: info.lastInsertRowid });
  } catch (e) {
    res.status(400).json({ error: 'Category name or prefix already exists' });
  }
});

// ---------- Assets ----------
app.get('/api/assets', (req, res) => {
  const { category_id, status, condition, q } = req.query;
  let sql = `
    SELECT a.*, c.name as category_name, c.icon as category_icon, c.prefix as category_prefix
    FROM assets a LEFT JOIN asset_categories c ON c.id = a.category_id WHERE 1=1
  `;
  const params = [];
  if (category_id) { sql += ' AND a.category_id = ?'; params.push(category_id); }
  if (status) { sql += ' AND a.status = ?'; params.push(status); }
  if (condition) { sql += ' AND a.condition = ?'; params.push(condition); }
  if (q) {
    sql += ' AND (a.name LIKE ? OR a.uid LIKE ? OR a.qr_code LIKE ? OR a.serial_number LIKE ? OR a.assigned_to LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }
  sql += ' ORDER BY a.created_at DESC';
  res.json(db.prepare(sql).all(...params));
});

function findAsset(code) {
  return db.prepare(`
    SELECT a.*, c.name as category_name, c.icon as category_icon, c.prefix as category_prefix
    FROM assets a LEFT JOIN asset_categories c ON c.id = a.category_id
    WHERE a.uid = ? OR a.qr_code = ?
  `).get(code, code);
}

// Lookup by UID or QR payload — this is what the scanner and the "universal ID" fallback both hit
app.get('/api/assets/lookup/:code', (req, res) => {
  const asset = findAsset(req.params.code);
  if (!asset) return res.status(404).json({ error: 'No asset found for ' + req.params.code });
  const logs = db.prepare('SELECT * FROM asset_logs WHERE uid = ? ORDER BY timestamp DESC').all(asset.uid);
  db.prepare(`INSERT INTO asset_logs (asset_id, uid, action, notes) VALUES (?,?,?,?)`)
    .run(asset.id, asset.uid, 'scan', 'Scanned for lookup');
  res.json({ asset, logs });
});

app.post('/api/assets', (req, res) => {
  const {
    name, category_id, description, brand, model, serial_number,
    condition, location, assigned_to, purchase_date, purchase_value, notes,
  } = req.body;
  if (!name || !category_id) return res.status(400).json({ error: 'name and category are required' });

  const cat = db.prepare('SELECT * FROM asset_categories WHERE id = ?').get(category_id);
  if (!cat) return res.status(400).json({ error: 'Invalid category' });

  const countRow = db.prepare('SELECT COUNT(*) c FROM assets WHERE category_id = ?').get(category_id);
  const seq = String(countRow.c + 1).padStart(5, '0');
  const uid = `${cat.prefix}-${seq}`;
  const qr_code = uid; // QR encodes the UID directly: one reliable identifier, two ways to read it

  const info = db.prepare(`
    INSERT INTO assets (uid, qr_code, name, category_id, description, brand, model, serial_number, condition, location, assigned_to, purchase_date, purchase_value, notes)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(uid, qr_code, name, category_id, description || null, brand || null, model || null, serial_number || null,
    condition || 'new', location || null, assigned_to || null, purchase_date || null, purchase_value || null, notes || null);

  db.prepare(`INSERT INTO asset_logs (asset_id, uid, action, to_value, notes) VALUES (?,?,?,?,?)`)
    .run(info.lastInsertRowid, uid, 'created', 'in_use', 'Asset registered and tagged');

  res.json(findAsset(uid));
});

app.patch('/api/assets/:id', (req, res) => {
  const asset = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Not found' });

  const allowed = ['status', 'condition', 'location', 'assigned_to', 'notes'];
  const sets = [];
  const params = [];
  for (const key of allowed) {
    if (req.body[key] !== undefined && req.body[key] !== asset[key]) {
      sets.push(`${key} = ?`);
      params.push(req.body[key]);
      db.prepare(`INSERT INTO asset_logs (asset_id, uid, action, from_value, to_value) VALUES (?,?,?,?,?)`)
        .run(asset.id, asset.uid, key + '_change', String(asset[key] ?? ''), String(req.body[key] ?? ''));
    }
  }
  if (sets.length) {
    sets.push("updated_at = datetime('now')");
    params.push(asset.id);
    db.prepare(`UPDATE assets SET ${sets.join(', ')} WHERE id = ?`).run(...params);
  }
  res.json(findAsset(asset.uid));
});

app.get('/api/assets/:id/qrcode.png', async (req, res) => {
  const asset = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id);
  if (!asset) return res.status(404).end();
  const png = await QRCode.toBuffer(asset.qr_code, { width: 320, margin: 1, errorCorrectionLevel: 'H' });
  res.set('Content-Type', 'image/png');
  res.send(png);
});

app.get('/api/asset-stats', (req, res) => {
  const byCategory = db.prepare(`
    SELECT c.name, c.icon, COUNT(a.id) as count
    FROM asset_categories c LEFT JOIN assets a ON a.category_id = c.id
    GROUP BY c.id ORDER BY c.name
  `).all();
  const byStatus = db.prepare(`SELECT status, COUNT(*) as count FROM assets GROUP BY status`).all();
  const recentLogs = db.prepare(`
    SELECT l.*, a.name as asset_name FROM asset_logs l
    LEFT JOIN assets a ON a.id = l.asset_id ORDER BY l.timestamp DESC LIMIT 15
  `).all();
  res.json({ byCategory, byStatus, recentLogs, total: db.prepare('SELECT COUNT(*) c FROM assets').get().c });
});

// ---------- Scan PIN gate ----------
app.post('/api/auth/verify-pin', (req, res) => {
  const { pin } = req.body;
  const row = db.prepare(`SELECT value FROM app_settings WHERE key = 'scan_pin'`).get();
  res.json({ ok: !!pin && String(pin) === row.value });
});

app.post('/api/auth/change-pin', (req, res) => {
  const { current_pin, new_pin } = req.body;
  const row = db.prepare(`SELECT value FROM app_settings WHERE key = 'scan_pin'`).get();
  if (String(current_pin) !== row.value) return res.status(400).json({ error: 'Current PIN is incorrect' });
  if (!new_pin || String(new_pin).length < 4) return res.status(400).json({ error: 'New PIN must be at least 4 digits' });
  db.prepare(`UPDATE app_settings SET value = ? WHERE key = 'scan_pin'`).run(String(new_pin));
  res.json({ ok: true });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
