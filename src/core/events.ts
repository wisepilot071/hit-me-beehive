/** A small typed event bus, so parts of the game can react without knowing each other. */
export type Handler<T> = (event: T) => void;

export interface Bus<Events extends object> {
  on<K extends keyof Events>(name: K, handler: Handler<Events[K]>): () => void;
  emit<K extends keyof Events>(name: K, event: Events[K]): void;
}

export function createBus<Events extends object>(): Bus<Events> {
  const handlers = new Map<keyof Events, Set<Handler<never>>>();
  return {
    on(name, handler) {
      const set = handlers.get(name) ?? new Set();
      handlers.set(name, set);
      set.add(handler as Handler<never>);
      return () => set.delete(handler as Handler<never>);
    },
    emit(name, event) {
      for (const handler of handlers.get(name) ?? []) (handler as Handler<typeof event>)(event);
    },
  };
}
