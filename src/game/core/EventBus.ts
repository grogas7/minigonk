export type Listener<Payload> = (payload: Payload) => void;

/**
 * Typed pub/sub. The event map is a type parameter so that `core` does not
 * depend on the entities carried as payloads.
 */
export class EventBus<Events> {
  private readonly listeners: { [E in keyof Events]?: Set<Listener<Events[E]>> } = {};

  on<E extends keyof Events>(event: E, fn: Listener<Events[E]>): void {
    const existing = this.listeners[event];
    if (existing) {
      existing.add(fn);
    } else {
      this.listeners[event] = new Set([fn]);
    }
  }

  off<E extends keyof Events>(event: E, fn: Listener<Events[E]>): void {
    this.listeners[event]?.delete(fn);
  }

  emit<E extends keyof Events>(event: E, payload: Events[E]): void {
    const listeners = this.listeners[event];
    if (!listeners) {
      return;
    }
    for (const listener of listeners) {
      listener(payload);
    }
  }
}
