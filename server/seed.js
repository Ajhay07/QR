// Populates the database with realistic mock data across every module,
// so the app has something to look at out of the box. Safe to re-run —
// it skips sections that already have data.
const db = require('./db');
const { nanoid } = require('nanoid');

const genQr = (prefix) => `${prefix}-${nanoid(8).toUpperCase()}`;

function already(table) {
  return db.prepare(`SELECT COUNT(*) c FROM ${table}`).get().c > 0;
}

// ---------- Suppliers & Customers ----------
if (!already('suppliers')) {
  const insert = db.prepare('INSERT INTO suppliers (name, contact, address) VALUES (?,?,?)');
  insert.run('SteelCore Industries', '+91 98765 11223', 'Plot 14, MIDC Industrial Area, Pune');
  insert.run('Bright Alloys Pvt Ltd', '+91 90210 44556', 'Sector 7, Industrial Estate, Faridabad');
  insert.run('Metal Traders Inc.', '+91 88990 77665', 'Gala No. 3, GIDC, Vatva, Ahmedabad');
}

if (!already('customers')) {
  const insert = db.prepare('INSERT INTO customers (name, contact, address) VALUES (?,?,?)');
  insert.run('Acme Manufacturing Co.', '+91 99887 65432', '22 Industrial Road, Chennai');
  insert.run('BuildRight Engineering', '+91 77665 54321', 'Plot 9, Sector 58, Noida');
  insert.run('Prime Auto Components', '+91 93456 12378', 'Shed 4, Peenya Industrial Area, Bengaluru');
}

const supplierId = (name) => db.prepare('SELECT id FROM suppliers WHERE name = ?').get(name)?.id;
const customerId = (name) => db.prepare('SELECT id FROM customers WHERE name = ?').get(name)?.id;

// ---------- Raw materials / WIP / finished goods (manufacturing items) ----------
if (db.prepare("SELECT COUNT(*) c FROM items WHERE item_type='raw_material'").get().c <= 1) {
  const materials = [
    { name: 'Steel Rod 25mm', grade: 'EN19', supplier: 'SteelCore Industries', qty: 850, unit: 'kg', loc: 'Store A - Rack 1', reorder: 150 },
    { name: 'Brass Rod 12mm', grade: 'CZ121', supplier: 'Bright Alloys Pvt Ltd', qty: 60, unit: 'kg', loc: 'Store A - Rack 4', reorder: 100 }, // intentionally below reorder
    { name: 'Aluminium Bar 30mm', grade: '6061-T6', supplier: 'Metal Traders Inc.', qty: 320, unit: 'kg', loc: 'Store B - Rack 2', reorder: 80 },
    { name: 'Stainless Steel Rod 16mm', grade: 'SS304', supplier: 'SteelCore Industries', qty: 410, unit: 'kg', loc: 'Store A - Rack 2', reorder: 100 },
  ];
  for (const m of materials) {
    const qr = genQr('RM');
    const info = db.prepare(`
      INSERT INTO items (qr_code, item_type, name, grade, supplier_id, stage, status, quantity, unit, location, reorder_level)
      VALUES (?, 'raw_material', ?, ?, ?, 'raw_material', 'accepted', ?, ?, ?, ?)
    `).run(qr, m.name, m.grade, supplierId(m.supplier), m.qty, m.unit, m.loc, m.reorder);
    db.prepare(`
      INSERT INTO transactions (item_id, qr_code, type, quantity_change, quantity_after, to_stage, to_location, notes)
      VALUES (?,?,?,?,?,?,?,?)
    `).run(info.lastInsertRowid, qr, 'inward', m.qty, m.qty, 'raw_material', m.loc, 'Initial stock-in');
  }
}

if (db.prepare("SELECT COUNT(*) c FROM items WHERE item_type='wip'").get().c === 0) {
  const wip = [
    { name: 'Forged Bolt Blanks - Batch 14', stage: 'cold_forging', qty: 1200, unit: 'pcs', loc: 'Forging Bay 2' },
    { name: 'Machined Shafts - Batch 9', stage: 'cnc_machining', qty: 480, unit: 'pcs', loc: 'CNC Bay 1' },
  ];
  for (const w of wip) {
    const qr = genQr('WIP');
    const info = db.prepare(`
      INSERT INTO items (qr_code, item_type, name, stage, status, quantity, unit, location)
      VALUES (?, 'wip', ?, ?, 'accepted', ?, ?, ?)
    `).run(qr, w.name, w.stage, w.qty, w.unit, w.loc);
    db.prepare(`
      INSERT INTO transactions (item_id, qr_code, type, quantity_change, quantity_after, to_stage, to_location, notes)
      VALUES (?,?,?,?,?,?,?,?)
    `).run(info.lastInsertRowid, qr, 'production', w.qty, w.qty, w.stage, w.loc, 'Moved into ' + w.stage);
  }
}

if (db.prepare("SELECT COUNT(*) c FROM items WHERE item_type='finished_good'").get().c === 0) {
  const fg = [
    { name: 'M10 Hex Bolt Grade 8.8', qty: 5000, unit: 'pcs', loc: 'FG Warehouse - Bay 1', reorder: 1000 },
    { name: 'M12 Flange Nut', qty: 3200, unit: 'pcs', loc: 'FG Warehouse - Bay 2', reorder: 800 },
    { name: 'Precision Shaft Assembly', qty: 150, unit: 'pcs', loc: 'FG Warehouse - Bay 3', reorder: 50 },
  ];
  for (const f of fg) {
    const qr = genQr('FG');
    const info = db.prepare(`
      INSERT INTO items (qr_code, item_type, name, stage, status, quantity, unit, location, reorder_level)
      VALUES (?, 'finished_good', ?, 'finished_good', 'accepted', ?, ?, ?, ?)
    `).run(qr, f.name, f.qty, f.unit, f.loc, f.reorder);
    db.prepare(`
      INSERT INTO transactions (item_id, qr_code, type, quantity_change, quantity_after, to_stage, to_location, notes)
      VALUES (?,?,?,?,?,?,?,?)
    `).run(info.lastInsertRowid, qr, 'inward', f.qty, f.qty, 'finished_good', f.loc, 'Packaged into warehouse');
  }
}

// ---------- Purchase orders ----------
if (!already('purchase_orders')) {
  const insert = db.prepare(`
    INSERT INTO purchase_orders (po_no, supplier_id, material_name, grade, quantity, unit, rate, status, expected_date, notes)
    VALUES (?,?,?,?,?,?,?,?,?,?)
  `);
  insert.run('PO-' + nanoid(6).toUpperCase(), supplierId('SteelCore Industries'), 'Steel Rod 20mm', 'EN8', 500, 'kg', 68.5, 'pending', '2026-12-28', 'Urgent — low stock');
  insert.run('PO-' + nanoid(6).toUpperCase(), supplierId('Bright Alloys Pvt Ltd'), 'Brass Rod 12mm', 'CZ121', 200, 'kg', 412, 'received', '2026-12-10', 'Received in full');
}

// ---------- Dispatch (against a finished goods box) ----------
if (!already('dispatches')) {
  const fgItem = db.prepare("SELECT * FROM items WHERE item_type='finished_good' ORDER BY id LIMIT 1").get();
  if (fgItem) {
    const dispatchNo = 'DSP-' + nanoid(6).toUpperCase();
    const custId = customerId('Acme Manufacturing Co.');
    const dInfo = db.prepare('INSERT INTO dispatches (dispatch_no, customer_id, notes) VALUES (?,?,?)')
      .run(dispatchNo, custId, 'First batch delivery');
    const qty = Math.min(500, fgItem.quantity);
    const newQty = fgItem.quantity - qty;
    db.prepare(`UPDATE items SET quantity = ?, customer_id = ? WHERE id = ?`).run(newQty, custId, fgItem.id);
    db.prepare(`
      INSERT INTO transactions (item_id, qr_code, type, quantity_change, quantity_after, notes)
      VALUES (?,?,?,?,?,?)
    `).run(fgItem.id, fgItem.qr_code, 'dispatch', -qty, newQty, 'Dispatch ' + dispatchNo);
    db.prepare('INSERT INTO dispatch_items (dispatch_id, item_id, qr_code, quantity) VALUES (?,?,?,?)')
      .run(dInfo.lastInsertRowid, fgItem.id, fgItem.qr_code, qty);
  }
}

// ---------- Assets across every category ----------
const categoryId = (name) => db.prepare('SELECT id FROM asset_categories WHERE name = ?').get(name)?.id;

function addAsset(a) {
  const exists = db.prepare('SELECT 1 FROM assets WHERE name = ? AND category_id = ?').get(a.name, categoryId(a.category));
  if (exists) return;
  const cat = db.prepare('SELECT * FROM asset_categories WHERE name = ?').get(a.category);
  if (!cat) return;
  const seq = String(db.prepare('SELECT COUNT(*) c FROM assets WHERE category_id = ?').get(cat.id).c + 1).padStart(5, '0');
  const uid = `${cat.prefix}-${seq}`;
  const info = db.prepare(`
    INSERT INTO assets (uid, qr_code, name, category_id, description, brand, model, serial_number, condition, status, location, assigned_to)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(uid, uid, a.name, cat.id, a.description, a.brand || null, a.model || null, a.serial || null, a.condition, a.status, a.location, a.assignedTo || null);
  db.prepare(`INSERT INTO asset_logs (asset_id, uid, action, to_value, notes) VALUES (?,?,?,?,?)`)
    .run(info.lastInsertRowid, uid, 'created', a.status, 'Asset registered and tagged');
}

const mockAssets = [
  { category: 'Furniture', name: 'Ergonomic Office Chair', description: 'Mesh back, adjustable armrests and lumbar support', brand: 'Featherlite', model: 'FL-ERG200', condition: 'good', status: 'in_use', location: '2nd Floor - Workstation 14', assignedTo: 'Priya Nair' },
  { category: 'Furniture', name: 'Conference Table (10-Seater)', description: 'Oak finish, cable management built-in', brand: 'Godrej Interio', condition: 'good', status: 'in_use', location: '3rd Floor - Boardroom' },
  { category: 'Electronics', name: 'Ceiling Fan 1200mm', description: 'High-speed, 3-blade, copper motor', brand: 'Havells', model: 'Leganza', condition: 'new', status: 'in_use', location: 'Production Floor - Bay 2' },
  { category: 'Electronics', name: 'Water Cooler 80L', description: 'Stainless steel, dual tap', brand: 'Blue Star', condition: 'fair', status: 'under_repair', location: 'Cafeteria' },
  { category: 'IT Equipment', name: 'Logitech Wireless Keyboard', description: 'Full-size, USB receiver', brand: 'Logitech', model: 'K270', serial: 'LG-KB-7731', condition: 'good', status: 'in_use', location: '3rd Floor - Engineering Bay', assignedTo: 'Rahul Sharma' },
  { category: 'IT Equipment', name: 'Logitech Wireless Mouse', description: 'Optical, 1000 DPI', brand: 'Logitech', model: 'M185', serial: 'LG-MS-2290', condition: 'good', status: 'in_use', location: '3rd Floor - Engineering Bay', assignedTo: 'Rahul Sharma' },
  { category: 'IT Equipment', name: 'Dell 24" Monitor', description: 'Full HD IPS panel', brand: 'Dell', model: 'P2422H', serial: 'DL-MN-5512', condition: 'new', status: 'in_storage', location: 'IT Store Room' },
  { category: 'Office Appliances', name: 'HP LaserJet Printer', description: 'Monochrome, network-enabled', brand: 'HP', model: 'LaserJet Pro M404dn', serial: 'HP-PR-9981', condition: 'good', status: 'in_use', location: '2nd Floor - Admin Office' },
  { category: 'Tools & Machinery', name: 'Bosch Impact Drill', description: '13mm chuck, corded', brand: 'Bosch', model: 'GSB 500', condition: 'good', status: 'in_use', location: 'Maintenance Workshop' },
  { category: 'Tools & Machinery', name: 'Digital Vernier Caliper', description: '0-150mm range, 0.01mm resolution', brand: 'Mitutoyo', condition: 'new', status: 'in_use', location: 'Quality Lab' },
];

for (const a of mockAssets) addAsset(a);

console.log('Seed complete.');
console.log('Suppliers:', db.prepare('SELECT COUNT(*) c FROM suppliers').get().c);
console.log('Customers:', db.prepare('SELECT COUNT(*) c FROM customers').get().c);
console.log('Items:', db.prepare('SELECT COUNT(*) c FROM items').get().c);
console.log('Purchase orders:', db.prepare('SELECT COUNT(*) c FROM purchase_orders').get().c);
console.log('Dispatches:', db.prepare('SELECT COUNT(*) c FROM dispatches').get().c);
console.log('Assets:', db.prepare('SELECT COUNT(*) c FROM assets').get().c);
