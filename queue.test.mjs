import test from 'node:test';
import assert from 'node:assert/strict';
import {read, place, total, transition, empty} from './queue.mjs';
test('ticket keeps item prices and quantities', () => {
  const cart = {0: 2, 7: 1};
  const s = place(empty(), cart, 123);
  cart[0] = 5;
  assert.equal(total(s.orders[0].items),55);
  assert.deepEqual(read(JSON.stringify(s)),s);
});
test('invalid carts cannot be submitted', () => {
  for (const cart of [{}, {0:0}, {1:-1}, {1:0.5}, {2:100}, {42:1}])
    assert.throws(() => place(empty(), cart));
});
test('collection requires three steps and is final', () => {
  let s = place(empty(), {1:1});
  for (let n=1;n<=3;n++) {
    s = transition(s, 1, 'advance');
    assert.equal(s.orders[0].stage,n);
  }
  assert.throws(() => transition(s, 1, 'cancel'));
});
test('cancelled tickets keep their numbers', () => {
  const s = transition(place(empty(), {0:1}),1,'cancel');
  assert.throws(() => transition(s,1,'advance'));
  assert.equal(place(s,{2:1}).orders[1].id,2);
});
test('corrupt or duplicated data does not load', () => {
  const s = place(empty(), {0:1});
  s.orders.push(s.orders[0]);
  for (const raw of ['bad','{}',JSON.stringify(s)]) assert.throws(() => read(raw));
});
