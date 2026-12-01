(function (root) {
  "use strict";

  const prefix = "ricept:demo:";
  const memory = new Map();
  const clone = (value) => JSON.parse(JSON.stringify(value));
  let storage;

  try {
    storage = root.sessionStorage;
  } catch {
    storage = null;
  }

  function read(key, fallback) {
    if (storage) {
      try {
        const saved = storage.getItem(prefix + key);
        if (saved !== null) {
          const value = JSON.parse(saved);
          memory.set(key, clone(value));
          return clone(value);
        }
      } catch {
        storage = null;
      }
    }
    return clone(memory.has(key) ? memory.get(key) : fallback);
  }

  function write(key, value) {
    const snapshot = clone(value);
    memory.set(key, snapshot);
    if (storage) {
      try {
        storage.setItem(prefix + key, JSON.stringify(snapshot));
      } catch {
        storage = null;
      }
    }
    return true;
  }

  function favoriteIds(value) {
    return Array.isArray(value) ? [...new Set(value.filter((id) => typeof id === "string"))] : [];
  }

  function menuEntries(value) {
    const menu = {};
    if (!value || typeof value !== "object" || Array.isArray(value)) return menu;
    for (const [week, slots] of Object.entries(value)) {
      if (!slots || typeof slots !== "object" || Array.isArray(slots)) continue;
      const entries = {};
      for (const [slot, entry] of Object.entries(slots)) {
        if (typeof entry?.id === "string" && Number.isFinite(entry.servings) && entry.servings > 0) {
          entries[slot] = { id: entry.id, servings: entry.servings };
        }
      }
      menu[week] = entries;
    }
    return menu;
  }

  function shoppingRows(value) {
    if (!Array.isArray(value)) return [];
    return value.filter((item) => typeof item?.id === "string" && typeof item.name === "string").map((item) => {
      const row = {
        id: item.id,
        name: item.name,
        group: typeof item.group === "string" ? item.group : "Другие продукты",
        bought: Boolean(item.bought)
      };
      if (Number.isFinite(item.quantity)) {
        row.quantity = item.quantity;
        row.unit = typeof item.unit === "string" ? item.unit : "";
        if (typeof item.key === "string") row.key = item.key;
      } else {
        row.amount = typeof item.amount === "string" ? item.amount : "";
      }
      return row;
    });
  }

  function completedSteps(value) {
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((index) =>
      (typeof index === "number" || typeof index === "string") &&
      String(index).trim() !== "" && Number.isInteger(Number(index)) && Number(index) >= 0
    ).map((index) => String(Number(index))))];
  }

  const api = {
    readFavoriteIds() {
      return favoriteIds(read("favorites", []));
    },
    writeFavoriteIds(ids) {
      return write("favorites", favoriteIds(ids));
    },
    readMenu() {
      return menuEntries(read("menu", {}));
    },
    writeMenu(menu) {
      return write("menu", menuEntries(menu));
    },
    readShopping() {
      return shoppingRows(read("shopping", []));
    },
    writeShopping(items) {
      return write("shopping", shoppingRows(items));
    },
    readCompletedSteps(recipeId) {
      return completedSteps(read("steps:" + encodeURIComponent(recipeId), []));
    },
    writeCompletedSteps(recipeId, indices) {
      return write("steps:" + encodeURIComponent(recipeId), completedSteps(indices));
    }
  };

  root.RiceptDemoState = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
