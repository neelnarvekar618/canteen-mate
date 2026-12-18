export const menu = [
  ['Vada pav', 20, 'Snacks'], ['Poha', 30, 'Breakfast'],
  ['Masala dosa', 65, 'Breakfast'], ['Veg sandwich', 50, 'Snacks'],
  ['Idli sambar', 45, 'Breakfast'], ['Veg thali', 95, 'Lunch'],
  ['Lemon rice', 60, 'Lunch'], ['Masala chai', 15, 'Drinks'],
  ['Cold coffee', 45, 'Drinks'], ['Nimbu pani', 25, 'Drinks']
];
export const stages = ['Queued', 'Preparing', 'Ready', 'Collected'];
export const empty = () => ({next: 1, orders: []});
export const total = items => items.reduce((sum, item) => sum + item.price * item.qty, 0);
export function prepare(cart) {
  const items = [];
  for (const [key, qty] of Object.entries(cart)) {
    const item = menu[key];
    if (!Number.isInteger(Number(key)) || !item || !Number.isInteger(qty) || qty < 1 || qty > 99)
      throw Error('Check the selected items and quantities.');
    items.push({name: item[0], price: item[1], qty});
  }
  if (!items.length) throw Error('Choose an item first.');
  return items;
}
export function place(state, cart, now = Date.now()) {
  const order = {id: state.next, created: now, stage: 0, items: prepare(cart)};
  return {next: state.next + 1, orders: [...state.orders, order]};
}
export function transition(state, id, action) {
  const order = state.orders.find(o => o.id === id);
  if (!order || order.stage >= 3) throw Error('Order is no longer active.');
  const stage = action === 'cancel' ? 4 : action === 'advance' ? order.stage + 1 : -1;
  if (stage < 0) throw Error('Unknown action.');
  return {...state, orders: state.orders.map(o => o.id === id ? {...o, stage} : o)};
}
export function read(raw) {
  if (raw === null) return empty();
  const data = JSON.parse(raw);
  const seen = new Set();
  if (!Number.isSafeInteger(data?.next) || data.next < 1 || data.next >= Number.MAX_SAFE_INTEGER || !Array.isArray(data.orders))
    throw Error('Invalid queue.');
  for (const o of data.orders) {
    if (!Number.isSafeInteger(o.id) || o.id < 1 || o.id >= data.next || seen.has(o.id)
        || !Number.isInteger(o.stage) || o.stage < 0 || o.stage > 4
        || !Number.isFinite(o.created) || !Number.isFinite(new Date(o.created).valueOf())
        || !Array.isArray(o.items) || !o.items.length || o.items.length > 100
        || o.items.some(i => typeof i.name !== 'string' || !i.name.trim() || i.name.length > 100 || !Number.isSafeInteger(i.price) || i.price > 1000000
          || i.price < 0 || !Number.isInteger(i.qty) || i.qty < 1 || i.qty > 99))
      throw Error('Invalid order.');
    seen.add(o.id);
  }
  return data;
}

export function restoreBackup(current, text) {
  if (current.orders.length) throw Error('Restore requires an empty counter.');
  const backup = JSON.parse(text);
  if (backup?.format !== 'canteen-mate/v1' || !backup.queue)
    throw Error('This is not a Canteen Mate backup.');
  return read(JSON.stringify(backup.queue));
}
