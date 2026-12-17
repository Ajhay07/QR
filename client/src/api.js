const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(BASE + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

export const api = {
  dashboard: () => request('/dashboard'),
  stages: () => request('/stages'),

  suppliers: () => request('/suppliers'),
  addSupplier: (data) => request('/suppliers', { method: 'POST', body: JSON.stringify(data) }),

  customers: () => request('/customers'),
  addCustomer: (data) => request('/customers', { method: 'POST', body: JSON.stringify(data) }),

  items: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request('/items' + (qs ? '?' + qs : ''));
  },
  itemByQr: (qr) => request('/items/qr/' + encodeURIComponent(qr)),
  addItem: (data) => request('/items', { method: 'POST', body: JSON.stringify(data) }),
  bulkItems: (data) => request('/items/bulk', { method: 'POST', body: JSON.stringify(data) }),
  qrPngUrl: (id) => BASE + '/items/' + id + '/qrcode.png',

  addTransaction: (data) => request('/transactions', { method: 'POST', body: JSON.stringify(data) }),
  transactions: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request('/transactions' + (qs ? '?' + qs : ''));
  },

  moveProduction: (data) => request('/production/move', { method: 'POST', body: JSON.stringify(data) }),

  purchaseOrders: () => request('/purchase-orders'),
  addPurchaseOrder: (data) => request('/purchase-orders', { method: 'POST', body: JSON.stringify(data) }),
  receivePurchaseOrder: (id) => request(`/purchase-orders/${id}/receive`, { method: 'POST' }),

  dispatches: () => request('/dispatches'),
  addDispatch: (data) => request('/dispatches', { method: 'POST', body: JSON.stringify(data) }),

  // Asset register
  assetCategories: () => request('/asset-categories'),
  addAssetCategory: (data) => request('/asset-categories', { method: 'POST', body: JSON.stringify(data) }),
  assets: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request('/assets' + (qs ? '?' + qs : ''));
  },
  addAsset: (data) => request('/assets', { method: 'POST', body: JSON.stringify(data) }),
  updateAsset: (id, data) => request(`/assets/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  assetLookup: (code) => request('/assets/lookup/' + encodeURIComponent(code)),
  assetQrPngUrl: (id) => BASE + '/assets/' + id + '/qrcode.png',
  assetStats: () => request('/asset-stats'),

  verifyPin: (pin) => request('/auth/verify-pin', { method: 'POST', body: JSON.stringify({ pin }) }),
  changePin: (current_pin, new_pin) => request('/auth/change-pin', { method: 'POST', body: JSON.stringify({ current_pin, new_pin }) }),
};
