import { randomUUID } from 'node:crypto';

const TRANSITIONS = Object.freeze({
  queued: ['preparing', 'cancelled'],
  preparing: ['ready'],
  ready: ['completed'],
  completed: [],
  cancelled: [],
});

function validateItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new TypeError('An order must contain at least one item');
  }
  return items.map((item) => {
    if (!item || typeof item.name !== 'string' || !item.name.trim() ||
        !Number.isSafeInteger(item.quantity) || item.quantity < 1) {
      throw new TypeError('Every item needs a name and a positive integer quantity');
    }
    return { name: item.name.trim(), quantity: item.quantity };
  });
}

function snapshot(order) {
  return { ...order, items: order.items.map((item) => ({ ...item })) };
}

/**
 * In-memory, first-in-first-out order queue for a canteen kitchen.
 * The caller owns persistence, authentication, and concurrent request handling.
 */
export class OrderQueue {
  #orders = new Map();
  #ticket = 0;
  #idFactory;

  constructor({ idFactory = randomUUID } = {}) {
    if (typeof idFactory !== 'function') {
      throw new TypeError('idFactory must be a function');
    }
    this.#idFactory = idFactory;
  }

  enqueue(items) {
    const validated = validateItems(items);
    const id = this.#idFactory();
    if (typeof id !== 'string' || !id || this.#orders.has(id)) {
      throw new Error('Order ID must be a unique non-empty string');
    }
    const order = {
      id,
      ticket: ++this.#ticket,
      status: 'queued',
      items: validated,
    };
    this.#orders.set(id, order);
    return snapshot(order);
  }

  get(id) {
    const order = this.#orders.get(id);
    return order ? snapshot(order) : null;
  }

  list(status) {
    if (status !== undefined && !Object.hasOwn(TRANSITIONS, status)) {
      throw new TypeError('Unknown order status');
    }
    return [...this.#orders.values()]
      .filter((order) => status === undefined || order.status === status)
      .map(snapshot);
  }

  nextQueued() {
    for (const order of this.#orders.values()) {
      if (order.status === 'queued') return snapshot(order);
    }
    return null;
  }

  transition(id, status) {
    const order = this.#orders.get(id);
    if (!order) throw new Error('Order not found');
    if (!TRANSITIONS[order.status].includes(status)) {
      throw new Error(`Invalid transition: ${order.status} -> ${status}`);
    }
    order.status = status;
    return snapshot(order);
  }
}
