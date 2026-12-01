(() => {
  "use strict";

  const { escape: esc, icon, card, imageSource, recipeFacts } = window.RiceptUI;
  const page = document.body.dataset.page;
  const params = new URLSearchParams(location.search);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && page !== "add-recipe") location.reload();
  });
  const select = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const normalize = (value) => String(value).trim().toLocaleLowerCase("ru").replaceAll("ё", "е");
  const formatNumber = (value) => Number(value.toFixed(2)).toLocaleString("ru");
  let toastTimer;

  function toast(message) {
    const element = select("#toast");
    element.textContent = message;
    element.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { element.hidden = true; }, 4000);
  }

  const state = window.RiceptDemoState;

  function recipes() {
    return window.RiceptRecipes;
  }

  function findRecipe(id) {
    return recipes().find((recipe) => recipe.id === id);
  }

  function favorites() {
    return state.readFavoriteIds();
  }

  function renderCards(target, list) {
    const saved = favorites();
    select(target).innerHTML = list.map((recipe) => card(recipe, saved.includes(recipe.id))).join("");
  }

  function syncFavorites() {
    const saved = favorites();
    all("[data-favorite]").forEach((button) => {
      button.setAttribute("aria-pressed", String(saved.includes(button.dataset.favorite)));
    });
    if (page === "favorites") renderFavorites();
  }

  function confirmAction(title, message) {
    const dialog = select("#confirm-dialog");
    select("#confirm-title").textContent = title;
    select("#confirm-message").textContent = message;
    dialog.returnValue = "";
    dialog.showModal();
    return new Promise((resolve) => {
      dialog.addEventListener("close", () => resolve(dialog.returnValue === "confirm"), { once: true });
    });
  }

  document.addEventListener("click", (event) => {
    const favoriteButton = event.target.closest("[data-favorite]");
    if (favoriteButton) {
      const id = favoriteButton.dataset.favorite;
      const saved = favorites();
      const wasFavorite = saved.includes(id);
      const next = wasFavorite ? saved.filter((item) => item !== id) : [...saved, id];
      if (state.writeFavoriteIds(next)) {
        syncFavorites();
        toast(wasFavorite ? "Рецепт удалён из избранного" : "Рецепт добавлен в избранное");
      }
    }
    if (event.target.closest("[data-open-search]")) select("#search-dialog").showModal();
    if (event.target.closest("[data-close-dialog]")) event.target.closest("dialog").close();
    if (event.target.closest("[data-cancel-confirm]")) select("#confirm-dialog").close("cancel");
    if (event.target.closest("[data-accept-confirm]")) select("#confirm-dialog").close("confirm");
    if (event.target.closest("[data-print]")) window.print();
    const footerLink = event.target.closest("[data-footer-info]");
    if (footerLink) {
      const content = {
        about: ["О проекте", "<p>Кулинарная книга помогает находить рецепты, планировать питание и собирать список покупок.</p><p>SiteRicept — учебный проект по веб-программированию.</p>"],
        help: ["Помощь", "<p>Найдите блюдо в каталоге или подберите его по продуктам. Сердечко сохраняет рецепт в избранное.</p><p>В карточке рецепта можно изменить порции, добавить блюдо в меню недели и перенести ингредиенты в покупки. Купленные продукты отмечаются флажком.</p><p>Кнопка «Добавить рецепт» открывает форму с проверкой полей и предпросмотром. К черновику можно вернуться, пока открыта форма.</p>"],
        privacy: ["Политика конфиденциальности", "<p>Выбранные рецепты, меню и покупки доступны в текущей вкладке до её закрытия.</p><p>Фотография и черновик используются только в открытой форме. При её закрытии или перезагрузке введённые данные теряются.</p>"],
        terms: ["Пользовательское соглашение", "<p>SiteRicept предназначен для поиска рецептов и домашнего планирования питания. Доступные здесь функции относятся к учебной версии проекта.</p><p>Форма позволяет заполнить и проверить рецепт перед сохранением. При использовании материалов сайта указывайте источник.</p>"]
      }[footerLink.dataset.footerInfo];
      select("#footer-info-title").textContent = content[0];
      select("#footer-info-content").innerHTML = content[1];
      select("#footer-info-dialog").showModal();
    }
  });

  all("dialog").forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
  });

  function initCatalog() {
    window.initRiceptCatalog({ select, normalize, recipes, renderCards, esc, icon, params });
  }

  function renderFavorites() {
    const saved = favorites();
    const list = recipes().filter((recipe) => saved.includes(recipe.id));
    renderCards("#favorite-recipes", list);
    select("#favorites-empty").hidden = list.length > 0;
    select("#favorite-count").textContent = list.length ? "Сохранено рецептов: " + list.length : "";
  }

  function initIngredients() {
    const selected = new Set();
    const ingredients = [...new Set(recipes().flatMap((recipe) => recipe.ingredients.map((item) => item.name)))].sort((a, b) => a.localeCompare(b, "ru"));
    function renderOptions() {
      const query = normalize(select("#ingredient-search").value);
      const visible = ingredients.filter((name) => normalize(name).includes(query));
      select("#ingredient-options").innerHTML = visible.length ? visible.map((name) =>
        `<label><input type="checkbox" value="${esc(name)}" ${selected.has(name) ? "checked" : ""}><span>${esc(name)}</span></label>`
      ).join("") : '<p class="muted">Такого продукта пока нет в рецептах.</p>';
    }
    function renderResults() {
      const mode = select('[name="match-mode"]:checked').value;
      const list = recipes().filter((recipe) => {
        if (!selected.size) return true;
        const names = recipe.ingredients.map((item) => item.name);
        return mode === "all" ? [...selected].every((name) => names.includes(name)) : [...selected].some((name) => names.includes(name));
      });
      renderCards("#ingredient-results", list);
      select("#ingredients-empty").hidden = list.length > 0;
      select("#ingredient-count").textContent = "Выбрано продуктов: " + selected.size;
    }
    select("#ingredient-search").addEventListener("input", renderOptions);
    select("#ingredient-options").addEventListener("change", (event) => {
      if (event.target.checked) selected.add(event.target.value);
      else selected.delete(event.target.value);
      renderResults();
    });
    all('[name="match-mode"]').forEach((input) => input.addEventListener("change", renderResults));
    select("#reset-ingredients").addEventListener("click", () => {
      selected.clear();
      select("#ingredient-search").value = "";
      renderOptions();
      renderResults();
    });
    renderOptions();
    renderResults();
  }

  function ingredientList(recipe, servings) {
    return recipe.ingredients.map((item) => `<li><span>${esc(item.name)}</span><span>${formatNumber(item.amount * servings / recipe.servings)} ${esc(item.unit)}</span></li>`).join("");
  }

  function weekStart(offset = 0) {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - (date.getDay() + 6) % 7 + offset * 7);
    return date;
  }

  function dateKey(date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  }

  const days = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"];
  const meals = ["Завтрак", "Обед", "Ужин"];

  function menuData() {
    const value = state.readMenu();
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  }

  function shoppingItems() {
    const value = state.readShopping();
    return Array.isArray(value) ? value.filter((item) => item && typeof item.name === "string") : [];
  }

  function mergeIngredients(items, additions) {
    const result = items.map((item) => ({ ...item }));
    for (const ingredient of additions) {
      const key = normalize(ingredient.name) + "|" + ingredient.unit;
      const existing = result.find((item) => item.key === key);
      if (existing) {
        existing.quantity += ingredient.amount;
        existing.bought = false;
      } else {
        result.push({
          id: crypto.randomUUID(), key, name: ingredient.name, quantity: ingredient.amount,
          unit: ingredient.unit, group: ingredient.group || "Другие продукты", bought: false
        });
      }
    }
    return result;
  }

  function addRecipeToShopping(recipe, servings) {
    const additions = recipe.ingredients.map((item) => ({ ...item, amount: item.amount * servings / recipe.servings }));
    if (state.writeShopping(mergeIngredients(shoppingItems(), additions))) toast("Ингредиенты добавлены в список покупок");
  }

  function initRecipe() {
    window.initRiceptRecipe({ select, all, esc, icon, imageSource, recipeFacts, params, findRecipe, state, formatNumber, addRecipeToShopping, weekStart, dateKey, days, meals, menuData, confirmAction, toast, syncFavorites });
  }

  function initMenu() {
    window.initRiceptMenu(planningContext());
  }

  function shoppingAmount(item) {
    return item.quantity !== undefined ? formatNumber(item.quantity) + " " + (item.unit || "") : item.amount || "";
  }

  function planningContext() {
    return { select, all, esc, icon, normalize, formatNumber, recipes, findRecipe, state, toast, confirmAction, weekStart, dateKey, days, meals, menuData, shoppingItems, mergeIngredients, shoppingAmount };
  }

  function initShopping() {
    window.initRiceptShopping(planningContext());
  }

  function initPrintRecipe() {
    const recipe = findRecipe(params.get("id"));
    if (!recipe) { select("#print-recipe-content").innerHTML = "<h1>Рецепт не найден</h1>"; return; }
    const servings = Math.max(1, Math.min(50, Number(params.get("servings")) || recipe.servings));
    select("#print-back").href = "./recipe.html?id=" + encodeURIComponent(recipe.id);
    select("#print-recipe-content").innerHTML = `<h1>${esc(recipe.title)}</h1><p>${recipe.minutes} мин · ${servings} порц. · ${esc(recipe.difficulty)}</p><h2>Ингредиенты</h2><ul class="ingredient-list">${ingredientList(recipe, servings)}</ul><h2>Приготовление</h2><ol>${recipe.steps.map((step) => `<li>${esc(step)}</li>`).join("")}</ol>`;
  }

  function initPrintShopping() {
    const items = shoppingItems();
    select("#print-shopping-content").innerHTML = items.length ? `<ul class="ingredient-list">${items.map((item) => `<li><span>${item.bought ? "☑" : "☐"} ${esc(item.name)}</span><span>${esc(shoppingAmount(item))}</span></li>`).join("")}</ul>` : "<p>Список покупок пуст.</p>";
  }

  function initProfile() {
    select("#profile-favorites").textContent = "Сохранено рецептов: " + favorites().length;

  }

  // The recipe editor is initialized below, after the shared page behavior.
  const initializers = {
    index: () => { syncFavorites(); },
    recipes: initCatalog,
    recipe: initRecipe,
    favorites: renderFavorites,
    ingredients: initIngredients,
    "weekly-menu": initMenu,
    "shopping-list": initShopping,
    "print-recipe": initPrintRecipe,
    "print-shopping": initPrintShopping,
    profile: initProfile,
    "add-recipe": initEditor
  };
  initializers[page]?.();

  function initEditor() {
    window.initRiceptEditor({ select, all, esc, icon, confirmAction, toast, params, findRecipe, formatNumber });
  }
})();
