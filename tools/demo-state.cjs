const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.resolve(__dirname, "../demo-state.js"), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

function storage() {
  const values = new Map();
  return {
    values,
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, value); }
  };
}

function load(session) {
  const root = {};
  let legacyAccess = 0;
  Object.defineProperty(root, "sessionStorage", {
    get() {
      if (session instanceof Error) throw session;
      return session;
    }
  });
  Object.defineProperty(root, "localStorage", {
    get() {
      legacyAccess++;
      throw new Error("Legacy storage must remain untouched");
    }
  });
  const context = { window: root, module: { exports: {} } };
  vm.runInNewContext(source, context);
  assert.equal(root.RiceptDemoState, context.module.exports, "browser and CommonJS expose the same API");
  return { api: root.RiceptDemoState, legacyAccess: () => legacyAccess };
}

const session = storage();
const first = load(session);
assert.equal(first.api.writeFavoriteIds(["pumpkin-soup"]), true);
const menu = { "2026-11-23": { "0-0": { id: "syrniki", servings: 2 } } };
first.api.writeMenu(menu);
const shopping = [
  { id: "auto", key: "тыква|г", name: "Тыква", quantity: 400, unit: "г", group: "Овощи и зелень", bought: false },
  { id: "manual", name: "Хлеб", amount: "1 буханка", bought: true }
];
first.api.writeShopping(shopping);
first.api.writeCompletedSteps("pumpkin-soup", [0, "1", "1"]);

const reloaded = load(session);
assert.deepEqual(plain(reloaded.api.readFavoriteIds()), ["pumpkin-soup"]);
assert.deepEqual(plain(reloaded.api.readMenu()), menu);
assert.equal(reloaded.api.readShopping().length, 2);
assert.deepEqual(plain(reloaded.api.readCompletedSteps("pumpkin-soup")), ["0", "1"]);
assert.ok([...session.values.keys()].every((key) => key.startsWith("ricept:demo:")));

const otherTab = load(storage());
assert.deepEqual(plain(otherTab.api.readFavoriteIds()), []);
assert.deepEqual(plain(otherTab.api.readMenu()), {});
assert.deepEqual(plain(otherTab.api.readShopping()), []);
assert.equal(first.legacyAccess(), 0);
assert.equal(reloaded.legacyAccess(), 0);
assert.equal(otherTab.legacyAccess(), 0);

// Application state must contain identifiers and UI choices, without complete recipe or photo payloads.
reloaded.api.writeMenu({ week: { slot: { id: "pumpkin-soup", servings: 4, image: "data:image/jpeg;base64,large", steps: ["Cook"] } } });
assert.deepEqual(plain(reloaded.api.readMenu()), { week: { slot: { id: "pumpkin-soup", servings: 4 } } });
reloaded.api.writeShopping([{ id: "row", name: "Тыква", amount: "1 шт.", image: "data:image/jpeg;base64,large", recipe: menu }]);
assert.equal(reloaded.api.readShopping()[0].image, undefined);
assert.equal(reloaded.api.readShopping()[0].recipe, undefined);

const denied = load(new Error("Storage blocked"));
const favorites = ["pumpkin-soup"];
denied.api.writeFavoriteIds(favorites);
favorites.push("salmon");
assert.deepEqual(plain(denied.api.readFavoriteIds()), ["pumpkin-soup"], "writes clone caller-owned values");
const returned = denied.api.readFavoriteIds();
returned.push("salmon");
assert.deepEqual(plain(denied.api.readFavoriteIds()), ["pumpkin-soup"], "reads do not expose the memory state");
denied.api.writeMenu(menu);
menu["2026-11-23"]["0-0"].servings = 10;
assert.equal(denied.api.readMenu()["2026-11-23"]["0-0"].servings, 2);
assert.equal(denied.legacyAccess(), 0);

const writeBlocked = load({
  getItem() { return null; },
  setItem() { throw new Error("Session quota reached"); }
});
writeBlocked.api.writeFavoriteIds(["syrniki"]);
assert.deepEqual(plain(writeBlocked.api.readFavoriteIds()), ["syrniki"], "failed writes retain in-memory interactions");

const corrupted = storage();
corrupted.setItem("ricept:demo:favorites", "{broken");
const recovered = load(corrupted);
assert.deepEqual(plain(recovered.api.readFavoriteIds()), []);
recovered.api.writeFavoriteIds(["salmon"]);
assert.deepEqual(plain(recovered.api.readFavoriteIds()), ["salmon"]);

console.log("Demo UI state passed: reload, isolated tabs, legacy storage untouched, narrow payloads and in-memory fallback.");
