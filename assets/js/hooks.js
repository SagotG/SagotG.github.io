// Changer un état rejoue le composant aussitôt, donc le DOM est à jour à la ligne suivante.
(() => {
  "use strict";

  let running = null;

  const mount = (component) => {
    const self = { slots: [], at: 0, effects: [], busy: false, dirty: false, dead: false };
    const handle = {
      value: undefined,
      unmount: () => {
        self.dead = true;
        self.slots.forEach((slot) => slot?.cleanup?.());
      },
    };
    self.render = () => {
      if (self.dead) return;
      if (self.busy) {
        self.dirty = true;
        return;
      }
      self.busy = true;
      try {
        do {
          const outer = running;
          Object.assign(self, { dirty: false, at: 0, effects: [] });
          running = self;
          try {
            handle.value = component();
          } finally {
            running = outer;
          }
          self.effects.forEach((run) => run());
        } while (self.dirty);
      } finally {
        self.busy = false;
      }
    };
    self.render();
    return handle;
  };

  // Les hooks doivent être appelés dans le même ordre à chaque rendu.
  const slot = (create) => {
    const self = running;
    return (self.slots[self.at++] ??= create(self));
  };

  const resolve = (next, previous) => (typeof next === "function" ? next(previous) : next);

  const useState = (initial) => {
    const cell = slot((self) => {
      const state = {
        value: resolve(initial),
        set: (next) => {
          const value = resolve(next, state.value);
          if (Object.is(value, state.value)) return;
          state.value = value;
          self.render();
        },
      };
      return state;
    });
    return [cell.value, cell.set];
  };

  const useRef = (initial) => slot(() => ({ current: initial }));

  const useEffect = (effect, deps) => {
    const self = running;
    const state = slot(() => ({ deps: null, cleanup: null }));
    if (deps && state.deps && deps.every((dep, i) => Object.is(dep, state.deps[i]))) return;
    state.deps = deps ?? null;
    self.effects.push(() => {
      state.cleanup?.();
      const cleanup = effect();
      state.cleanup = typeof cleanup === "function" ? cleanup : null;
    });
  };

  const useEvent = (target, type, handler) => {
    const latest = useRef(null);
    latest.current = handler;
    useEffect(() => {
      if (!target) return;
      const listener = (event) => latest.current(event);
      target.addEventListener(type, listener);
      return () => target.removeEventListener(type, listener);
    }, [target, type]);
  };

  const createStore = (initial) => {
    const listeners = new Set();
    let value = initial;
    return {
      get: () => value,
      set: (next) => {
        const updated = resolve(next, value);
        if (Object.is(updated, value)) return;
        value = updated;
        [...listeners].forEach((listener) => listener(value));
      },
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
  };

  const useStore = (store) => {
    const [, setValue] = useState(store.get);
    useEffect(() => {
      setValue(store.get);
      return store.subscribe(setValue);
    }, [store]);
    return store.get();
  };

  const attempt = (action) => {
    try {
      return action();
    } catch {
      return null;
    }
  };

  // Stockage refusé par le navigateur : le choix ne vaut alors que pour la page.
  const session = {
    get: (key) => attempt(() => sessionStorage.getItem(key)),
    set: (key, value) => attempt(() => sessionStorage.setItem(key, value)),
    remove: (key) => attempt(() => sessionStorage.removeItem(key)),
  };

  globalThis.Hooks = { mount, useState, useRef, useEffect, useEvent, createStore, useStore, session };
})();
