import {restoreBackup, menu, stages, read, prepare, place, total, transition} from './queue.mjs';
const $ = id => document.getElementById(id);
const key = 'canteen-mate.queue.v1';
const money = amount => '₹' + amount.toLocaleString('en-IN');
const statuses = [...stages, 'Cancelled'];
let raw, state, cart = {};
function element(tag, text = '', className = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = className;
  return el;
}
function button(text, action, label = text) {
  const el = element('button', text);
  el.setAttribute('aria-label', label);
  el.onclick = action;
  return el;
}
function load() {
  try {
    raw = localStorage.getItem(key);
    state = read(raw);
    render();
  } catch {
    $('status').textContent = 'Cannot read saved orders. Check browser storage and reload. No data was overwritten.';
    document.querySelectorAll('button,input').forEach(el => el.disabled = true);
  }
}
function commit(next, message, clear = false) {
  try {
    if (raw !== localStorage.getItem(key)) {
      load();
      $('status').textContent = 'Another tab updated the queue. Review before retrying.';
      return;
    }
    const encoded = JSON.stringify(next);
    localStorage.setItem(key, encoded);
    raw = encoded;
    state = next;
    if (clear) cart = {};
    render();
    $('status').textContent = message;
  } catch {
    $('status').textContent = 'Order change not saved. Check available storage.';
  }
}
function showMenu() {
  const term = $('search').value.trim().toLowerCase();
  $('menu').replaceChildren();
  menu.forEach(([name, price, group], index) => {
    if (!(name + ' ' + group).toLowerCase().includes(term)) return;
    const item = button('', () => change(index, 1), 'Add ' + name);
    item.append(element('small', group), element('strong', name), element('b', money(price)));
    $('menu').append(item);
  });
  if (!$('menu').childElementCount) $('menu').textContent = 'No matching items.';
}
function change(id, delta) {
  const amount = (cart[id] || 0) + delta;
  if (amount > 99) {
    $('status').textContent = 'Maximum 99 per item.';
    return;
  }
  if (amount) cart[id] = amount;
  else delete cart[id];
  showCart();
}
function showCart() {
  const ids = Object.keys(cart);
  $('cart').replaceChildren();
  for (const id of ids) {
    const [name, price] = menu[id];
    const row = element('div', '', 'line');
    const qty = element('div', '', 'qty');
    qty.append(button('−', () => change(id, -1), 'Remove one ' + name),
      String(cart[id]), button('+', () => change(id, 1), 'Add one ' + name));
    row.append(element('span', name), qty, element('strong', money(price * cart[id])));
    $('cart').append(row);
  }
  if (!ids.length) $('cart').append(element('p', 'Choose an item from the menu.'));
  $('amount').textContent = money(ids.length ? total(prepare(cart)) : 0);
  $('place').disabled = !ids.length;
}
function ticket(o) {
  const card = element('article', '', o.stage === 2 ? 'ready' : '');
  const head = element('div', '', 'line');
  head.append(element('h3', '#' + o.id), element('span', statuses[o.stage]));
  card.append(head, element('small', new Date(o.created).toLocaleString('en-IN')));
  for (const i of o.items) card.append(element('p', i.qty + ' × ' + i.name));
  card.append(element('p', money(total(o.items))));
  const print = button('Print ticket', () => {
    const copy = card.cloneNode(true);
    copy.querySelectorAll('button').forEach(b => b.remove());
    copy.id = 'receipt';
    document.body.append(copy);
    try { window.print(); } finally { copy.remove(); }
  }, 'Print ticket ' + o.id);
  card.append(print);
  if (o.stage < 3) {
    const actions = element('div', '', 'line');
    const advance = button(['Start prep', 'Mark ready', 'Collect'][o.stage], () =>
      commit(transition(state, o.id, 'advance'), '#' + o.id + ' · ' + statuses[o.stage+1]));
    advance.className = 'primary';
    actions.append(button('Cancel', () => {
      if (confirm('Cancel ticket #' + o.id + '?')) commit(transition(state, o.id, 'cancel'), 'Ticket cancelled.');
    }), advance);
    card.append(actions);
  }
  return card;
}
function render() {
  showCart();
  $('restore').disabled = state.orders.length > 0;
  const active = state.orders.filter(o => o.stage < 3);
  const closed = state.orders.filter(o => o.stage >= 3);
  const sales = closed.reduce((sum, o) => sum + (o.stage === 3 ? total(o.items) : 0), 0);
  $('summary').replaceChildren();
  for (const [label, value] of [['In queue',active.length],['Preparing',active.filter(o => o.stage === 1).length],
    ['Ready',active.filter(o => o.stage === 2).length],['Collected value',money(sales)]]) {
    const stat = element('div');
    stat.append(element('small',label), element('strong',value));
    $('summary').append(stat);
  }
  $('queue').replaceChildren(...active.map(ticket));
  if (!active.length) $('queue').textContent = 'No open orders.';
  $('history').replaceChildren(...closed.reverse().map(ticket));
}
$('place').onclick = () => commit(place(state, cart), 'Ticket #' + state.next + ' queued.', true);
$('search').oninput = showMenu;
$('export').onclick = () => {
  const lines = ['Ticket,Created UTC,Status,Quantity,Total INR'];
  for (const o of state.orders)
    lines.push([o.id, new Date(o.created).toISOString(), statuses[o.stage],
      o.items.reduce((sum,i) => sum+i.qty,0), total(o.items)].join(','));
  download('canteen-orders.csv', lines.join('\r\n'), 'text/csv');
};
function download(name, data, type) {
  const a = element('a');
  a.href = URL.createObjectURL(new Blob([data], {type}));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('backup').onclick = () => {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  download('canteen-' + stamp + '.json', JSON.stringify({format: 'canteen-mate/v1', queue: state}), 'application/json');
};
$('restore').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) {
    $('status').textContent = 'The backup exceeds 10 MB.';
    return;
  }
  try {
    const text = await file.text();
    const next = restoreBackup(state, text);
    if (confirm('Restore ' + next.orders.length + ' tickets to this empty counter?'))
      commit(next, 'Backup restored.');
  } catch {
    $('status').textContent = 'Restore failed. Use a valid backup on an empty counter.';
  }
};
window.addEventListener('storage', e => { if (e.key === key || e.key === null) load(); });
showMenu();
load();
