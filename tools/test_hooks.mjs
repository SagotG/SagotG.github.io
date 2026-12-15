import test from "node:test";
import assert from "node:assert/strict";
import "../assets/js/hooks.js";

const { mount, useState, useRef, useEffect, useEvent, createStore, useStore, session } = globalThis.Hooks;

test("useState : rend à nouveau tout de suite, et seulement si la valeur change", () => {
  let renders = 0, set;
  const app = mount(() => { const [n, setN] = useState(1); set = setN; renders++; return n; });
  set(2); assert.equal(app.value, 2);
  set(2); assert.equal(renders, 2);
  set((n) => n + 1); assert.equal(app.value, 3);
});

test("useRef garde le même objet, sans rendre à nouveau", () => {
  let ref, set, seen = [];
  mount(() => { ref = useRef(0); set = useState(0)[1]; seen.push(ref); });
  ref.current = 5; set(1);
  assert.equal(seen.length, 2); assert.equal(seen[0], seen[1]); assert.equal(seen[1].current, 5);
});

test("useEffect : rejoué quand ses dépendances changent, nettoyé avant et au démontage", () => {
  const log = []; let setA, setB;
  const app = mount(() => {
    const [a, x] = useState(1), [, y] = useState(1); setA = x; setB = y;
    useEffect(() => { log.push("run " + a); return () => log.push("clean " + a); }, [a]);
  });
  setB(2); setA(2); app.unmount(); setA(3);
  assert.deepEqual(log, ["run 1", "clean 1", "run 2", "clean 2"]);
});

test("un état changé pendant un effet est rendu avant de rendre la main", () => {
  const app = mount(() => { const [n, set] = useState(0); useEffect(() => { if (n < 3) set(n + 1); }, [n]); return n; });
  assert.equal(app.value, 3);
});

test("useEvent : un seul écouteur, qui voit le dernier état, retiré au démontage", () => {
  const target = new EventTarget(), seen = []; let added = 0, set;
  const add = target.addEventListener.bind(target);
  target.addEventListener = (...args) => { added++; add(...args); };
  const app = mount(() => { const [n, s] = useState(1); set = s; useEvent(target, "ping", () => seen.push(n)); });
  set(2); target.dispatchEvent(new Event("ping")); app.unmount(); target.dispatchEvent(new Event("ping"));
  assert.deepEqual(seen, [2]); assert.equal(added, 1);
});

test("useStore : un état partagé rend à nouveau chaque abonné", () => {
  const store = createStore("a"), seen = [];
  const one = mount(() => seen.push("1" + useStore(store)));
  mount(() => seen.push("2" + useStore(store)));
  store.set("b"); store.set("b"); one.unmount(); store.set("c");
  assert.deepEqual(seen, ["1a", "2a", "1b", "2b", "2c"]);
});

test("session : lit et écrit sessionStorage, et s’en passe s’il est refusé", () => {
  const box = new Map();
  globalThis.sessionStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) };
  session.set("k", "v"); assert.equal(session.get("k"), "v");
  session.remove("k"); assert.equal(session.get("k"), null);
  globalThis.sessionStorage = { getItem() { throw new Error("refusé"); }, setItem() { throw new Error("refusé"); }, removeItem() { throw new Error("refusé"); } };
  session.set("k", "v"); session.remove("k"); assert.equal(session.get("k"), null);
});

test("une erreur dans un rendu ou un effet ne fige pas le composant", () => {
  let set, renders = 0;
  const app = mount(() => {
    const [n, setN] = useState(0); set = setN; renders++;
    if (n === 1) throw new Error("rendu");
    useEffect(() => { if (n === 3) throw new Error("effet"); }, [n]);
    return n;
  });
  assert.throws(() => set(1), /rendu/);
  set(2); assert.equal(app.value, 2);
  assert.throws(() => set(3), /effet/);
  set(4); assert.equal(app.value, 4); assert.equal(renders, 5);
});
