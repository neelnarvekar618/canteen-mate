# CanteenMate

CanteenMate is a project for digitising canteen order management and reducing waiting time. This repository currently contains a dependency-free Node.js order-queue prototype; it is not yet a deployed or multi-user application.

## Day 1 — Order queue foundation

- Create orders containing validated menu items and positive quantities.
- Assign sequential ticket numbers and inspect the next queued order.
- Enforce a kitchen workflow: queued → preparing → ready → completed.
- Cancel orders before preparation begins.
- Return defensive copies of order data so callers cannot accidentally mutate the queue.

## Run the tests

Requires Node.js 20 or later. No external dependencies are needed.

```bash
npm test
```

## Example

```js
import { OrderQueue } from './src/order-queue.js';

const queue = new OrderQueue();
const order = queue.enqueue([{ name: 'Sandwich', quantity: 2 }]);
queue.transition(order.id, 'preparing');
queue.transition(order.id, 'ready');
console.log(queue.transition(order.id, 'completed'));
```

## Roadmap

- Add a persistent database and authenticated API.
- Build student ordering and kitchen dashboards.
- Add realtime order status updates.
- Explore agent-assisted operations reporting and queue monitoring.

The queue is in-memory and intended for single-process development. Payments, access control, persistence and production concurrency handling are not implemented.

## Development log

| Date | Work |
| --- | --- |
| 2026-12-19 | Added the order queue domain model and tests as the first incremental, AI-assisted contribution. |
