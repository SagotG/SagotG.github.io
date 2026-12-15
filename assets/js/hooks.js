// Mini-librairie à la « hooks » de React, pour du HTML déjà écrit : pas de DOM virtuel.
// Un composant est une fonction qui lit son état et reporte le résultat sur la page. Changer un état
// la rejoue tout de suite (synchrone) : le focus et le défilement peuvent suivre à la ligne d'après.
// Comme dans React, les hooks s'appellent toujours dans le même ordre. Testée par tools/test_hooks.mjs.
(function (global) {
  "use strict";

  var running = null;

  function mount(component) {
    var self = { slots: [], at: 0, effects: [], busy: false, dirty: false, dead: false };
    var handle = {
      value: undefined,
      unmount: function () {
        self.dead = true;
        self.slots.forEach(function (slot) { if (slot && slot.cleanup) slot.cleanup(); });
      },
    };
    self.render = function () {
      if (self.dead) return;
      if (self.busy) { self.dirty = true; return; }
      self.busy = true;
      do {
        self.dirty = false;
        var outer = running;
        running = self;
        self.at = 0;
        self.effects = [];
        try { handle.value = component(); } finally { running = outer; }
        self.effects.forEach(function (run) { run(); });
      } while (self.dirty);
      self.busy = false;
    };
    self.render();
    return handle;
  }

  function slot(create) {
    var self = running, at = self.at++;
    if (!(at in self.slots)) self.slots[at] = create(self);
    return self.slots[at];
  }

  function useState(initial) {
    var state = slot(function (self) {
      var cell = { value: typeof initial === "function" ? initial() : initial };
      cell.set = function (next) {
        var value = typeof next === "function" ? next(cell.value) : next;
        if (Object.is(value, cell.value)) return;
        cell.value = value;
        self.render();
      };
      return cell;
    });
    return [state.value, state.set];
  }

  function useRef(initial) {
    return slot(function () { return { current: initial }; });
  }

  // Sans liste de dépendances : à chaque rendu ; avec [] : une seule fois
  function useEffect(effect, deps) {
    var self = running, state = slot(function () { return { deps: null, cleanup: null }; });
    var same = deps && state.deps && deps.every(function (dep, i) { return Object.is(dep, state.deps[i]); });
    if (same) return;
    state.deps = deps || null;
    self.effects.push(function () {
      if (state.cleanup) state.cleanup();
      var cleanup = effect();
      state.cleanup = typeof cleanup === "function" ? cleanup : null;
    });
  }

  // Écouteur posé une fois par cible ; il appelle toujours la version du dernier rendu
  function useEvent(target, type, handler) {
    var latest = useRef(null);
    latest.current = handler;
    useEffect(function () {
      if (!target) return;
      var listener = function (event) { return latest.current(event); };
      target.addEventListener(type, listener);
      return function () { target.removeEventListener(type, listener); };
    }, [target, type]);
  }

  // État partagé entre composants
  function createStore(initial) {
    var listeners = new Set();
    var store = {
      value: initial,
      get: function () { return store.value; },
      set: function (next) {
        var value = typeof next === "function" ? next(store.value) : next;
        if (Object.is(value, store.value)) return;
        store.value = value;
        Array.from(listeners).forEach(function (listener) { listener(value); });
      },
      subscribe: function (listener) {
        listeners.add(listener);
        return function () { listeners.delete(listener); };
      },
    };
    return store;
  }

  function useStore(store) {
    var pair = useState(store.get);
    useEffect(function () {
      pair[1](store.get);
      return store.subscribe(pair[1]);
    }, [store]);
    return store.get();
  }

  // Mémoire de la session ; refusée (réglages du navigateur), le choix vaut pour la page
  var session = {
    get: function (key) { try { return global.sessionStorage.getItem(key); } catch (e) { return null; } },
    set: function (key, value) { try { global.sessionStorage.setItem(key, value); } catch (e) { /* voir ci-dessus */ } },
    remove: function (key) { try { global.sessionStorage.removeItem(key); } catch (e) { /* idem */ } },
  };

  global.Hooks = {
    mount: mount, useState: useState, useRef: useRef, useEffect: useEffect, useEvent: useEvent,
    createStore: createStore, useStore: useStore, session: session,
  };
})(globalThis);
