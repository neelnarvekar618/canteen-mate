import test from 'node:test';
import assert from 'node:assert/strict';
import { OrderQueue } from '../src/order-queue.js';

const items = () => [{ name: '  Sandwich  ', quantity: 2 }];

test('assigns sequential tickets and returns queued orders in FIFO order', () => {
  const queue = new OrderQueue();
  const first = queue.enqueue(items());
  const second = queue.enqueue([{ name: 'Tea', quantity: 1 }]);
  assert.equal(first.ticket, 1);
  assert.equal(second.ticket, 2);
  assert.equal(first.items[0].name, 'Sandwich');
  assert.equal(queue.nextQueued().id, first.id);
  queue.transition(first.id, 'preparing');
  assert.equal(queue.nextQueued().id, second.id);
});

test('supports the full kitchen workflow', () => {
  const queue = new OrderQueue();
  const { id } = queue.enqueue(items());
  for (const status of ['preparing', 'ready', 'completed']) {
    assert.equal(queue.transition(id, status).status, status);
  }
  assert.deepEqual(queue.list('completed').map((order) => order.id), [id]);
  assert.equal(queue.nextQueued(), null);
});

test('rejects skipped and terminal status transitions', () => {
  const queue = new OrderQueue();
  const { id } = queue.enqueue(items());
  assert.throws(() => queue.transition(id, 'completed'), /Invalid transition/);
  queue.transition(id, 'cancelled');
  assert.throws(() => queue.transition(id, 'preparing'), /Invalid transition/);
  assert.equal(queue.nextQueued(), null);
});

test('rejects invalid order items and keeps the next ticket unchanged', () => {
  const queue = new OrderQueue();
  for (const invalid of [null, [], [null], [{ name: ' ', quantity: 1 }],
    [{ name: 'Tea', quantity: 0 }], [{ name: 'Tea', quantity: 1.5 }]]) {
    assert.throws(() => queue.enqueue(invalid), TypeError);
  }
  assert.equal(queue.enqueue(items()).ticket, 1);
});

test('does not expose mutable internal order records', () => {
  const queue = new OrderQueue();
  const input = items();
  const order = queue.enqueue(input);
  input[0].quantity = 99;
  order.items[0].quantity = 99;
  order.status = 'completed';
  assert.equal(queue.get(order.id).items[0].quantity, 2);
  assert.equal(queue.get(order.id).status, 'queued');
});

test('handles missing orders, invalid statuses and duplicate IDs', () => {
  const queue = new OrderQueue({ idFactory: () => 'fixed' });
  assert.equal(queue.get('missing'), null);
  assert.throws(() => queue.transition('missing', 'ready'), /not found/);
  assert.throws(() => queue.list('invalid'), /Unknown order status/);
  queue.enqueue(items());
  assert.throws(() => queue.enqueue(items()), /unique/);
});
