window.initRiceptMenu = function (context) {
  const {
    select, all, esc, icon, normalize, recipes, findRecipe, state, toast, confirmAction,
    weekStart, dateKey, days, meals, menuData, shoppingItems, mergeIngredients
  } = context;
  const shortDays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
  const mobile = matchMedia("(width < 700px)");
  const picker = select("#recipe-picker");
  const portionsDialog = select("#menu-portions-dialog");
  let offset = 0;
  let selectedDay = (new Date().getDay() + 6) % 7;
  let overview = false;
  let chosenSlot;
  let chosenWeek;
  let portionSlot;
  let portionWeek;

  function renderPicker() {
    const query = normalize(select("#picker-search").value);
    const list = recipes().filter((recipe) => normalize(recipe.title).includes(query));
    select("#picker-results").innerHTML = list.length ? list.map((recipe) => `
      <button class="picker-item" type="button" data-pick-recipe="${esc(recipe.id)}">
        ${icon("book")}
        <span><strong>${esc(recipe.title)}</strong><small>${recipe.minutes} мин · ${esc(recipe.category)}</small></span>
      </button>
    `).join("") : '<p class="muted">Рецепты не найдены.</p>';
  }

  function renderDayNavigation() {
    const actionsHost = select(mobile.matches ? "#mobile-menu-actions" : "#desktop-menu-actions");
    actionsHost.append(select("#menu-head-actions"));
    select("#week-grid").classList.toggle("is-overview", overview);
    select("#menu-day-tabs").hidden = overview;
    select("#menu-day-tabs").innerHTML = days.map((day, index) => `
      <button type="button" data-select-day="${index}" aria-label="${day}" aria-pressed="${index === selectedDay}">${shortDays[index]}</button>
    `).join("");
    const toggle = select("#menu-view-toggle");
    toggle.dataset.menuView = overview ? "day" : "week";
    toggle.textContent = overview ? "По дням" : "Вся неделя";
    toggle.setAttribute("aria-pressed", String(overview));
    all("[data-menu-day]").forEach((card) => {
      card.hidden = mobile.matches && !overview && Number(card.dataset.menuDay) !== selectedDay;
    });
  }

  function render() {
    const start = weekStart(offset);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    const dateFormat = { day: "numeric", month: "long" };
    const startFormat = start.getFullYear() === end.getFullYear() ? dateFormat : { ...dateFormat, year: "numeric" };
    select("#week-label").textContent = start.toLocaleDateString("ru", startFormat) + " — " + end.toLocaleDateString("ru", { ...dateFormat, year: "numeric" });
    const week = menuData()[dateKey(start)] || {};
    let mealCount = 0;
    let totalMinutes = 0;
    const labels = `<div class="menu-row-labels" aria-hidden="true"><span></span>${meals.map((meal) => `<span>${meal}</span>`).join("")}</div>`;
    const columns = days.map((day, index) => {
      const date = new Date(start);
      date.setDate(date.getDate() + index);
      const fullDay = day + ", " + date.toLocaleDateString("ru", dateFormat);
      const slots = meals.map((meal, mealIndex) => {
        const slot = index + "-" + mealIndex;
        const entry = week[slot];
        const recipe = entry && findRecipe(entry.id);
        if (recipe) {
          mealCount++;
          totalMinutes += Number(recipe.minutes) || 0;
        }
        return `<div class="meal-slot ${recipe ? "has-recipe" : "is-empty"}">
          <div class="meal-label">${meal}</div>
          ${recipe ? `
            <a class="meal-title" href="./recipe.html?id=${encodeURIComponent(recipe.id)}">${esc(recipe.title)}</a>
            <div class="meal-meta"><span>${recipe.minutes} мин</span><button class="meal-remove" type="button" data-remove-meal="${slot}" aria-label="Удалить ${esc(recipe.title)}" title="Удалить блюдо">×</button></div>
            <button class="meal-portions" type="button" data-edit-portions="${slot}" aria-label="Изменить порции — ${esc(recipe.title)}">${entry.servings} порц.</button>
          ` : `<button class="meal-add" type="button" data-add-meal="${slot}" aria-label="Добавить рецепт — ${day}, ${meal}">+ Добавить рецепт</button>`}
        </div>`;
      }).join("");
      return `<section class="day-card ${index > 4 ? "is-weekend" : ""}" data-menu-day="${index}" aria-label="${esc(day)}">
        <div class="day-heading"><h3><span class="short-day">${shortDays[index]}</span><span class="long-day">${esc(fullDay)}</span></h3></div>
        ${slots}
      </section>`;
    }).join("");
    select("#week-grid").innerHTML = labels + columns;
    select("#menu-meal-count").textContent = "Запланировано " + mealCount + " из 21 приёма пищи";
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    select("#menu-total-time").textContent = (hours ? hours + " ч " : "") + minutes + " мин · сумма времени рецептов";
    renderDayNavigation();
  }

  select("#menu-day-tabs").addEventListener("click", (event) => {
    const button = event.target.closest("[data-select-day]");
    if (!button) return;
    selectedDay = Number(button.dataset.selectDay);
    renderDayNavigation();
  });
  select("#menu-view-toggle").addEventListener("click", () => {
    overview = !overview;
    renderDayNavigation();
  });
  mobile.addEventListener("change", renderDayNavigation);
  select("#previous-week").addEventListener("click", () => { offset--; render(); });
  select("#next-week").addEventListener("click", () => { offset++; render(); });
  select("#picker-search").addEventListener("input", renderPicker);

  select("#week-grid").addEventListener("click", async (event) => {
    const add = event.target.closest("[data-add-meal]");
    if (add) {
      chosenSlot = add.dataset.addMeal;
      chosenWeek = dateKey(weekStart(offset));
      const [day, meal] = chosenSlot.split("-").map(Number);
      select("#picker-context").textContent = days[day] + " · " + meals[meal];
      select("#picker-search").value = "";
      renderPicker();
      picker.showModal();
      return;
    }
    const edit = event.target.closest("[data-edit-portions]");
    if (edit) {
      portionSlot = edit.dataset.editPortions;
      portionWeek = dateKey(weekStart(offset));
      const entry = menuData()[portionWeek]?.[portionSlot];
      const recipe = entry && findRecipe(entry.id);
      if (!recipe) return;
      select("#menu-portions-recipe").textContent = recipe.title;
      select("#menu-portions-form").elements.servings.value = entry.servings;
      portionsDialog.showModal();
      return;
    }
    const remove = event.target.closest("[data-remove-meal]");
    if (!remove) return;
    const key = dateKey(weekStart(offset));
    if (await confirmAction("Удалить блюдо?", "Блюдо будет удалено из выбранного дня меню.")) {
      const data = menuData();
      if (data[key]) delete data[key][remove.dataset.removeMeal];
      if (state.writeMenu(data)) {
        render();
        toast("Блюдо удалено");
      }
    }
  });

  select("#picker-results").addEventListener("click", (event) => {
    const button = event.target.closest("[data-pick-recipe]");
    if (!button) return;
    const recipe = findRecipe(button.dataset.pickRecipe);
    if (!recipe) return;
    const data = menuData();
    data[chosenWeek] = { ...data[chosenWeek], [chosenSlot]: { id: recipe.id, servings: recipe.servings } };
    if (state.writeMenu(data)) {
      picker.close();
      render();
      toast("Блюдо добавлено в меню");
    }
  });

  select("#menu-portions-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = menuData();
    const entry = data[portionWeek]?.[portionSlot];
    if (!entry) {
      portionsDialog.close();
      return;
    }
    entry.servings = Number(form.elements.servings.value);
    if (state.writeMenu(data)) {
      portionsDialog.close();
      render();
      toast("Количество порций изменено");
    }
  });

  select("#save-menu").addEventListener("click", () => {
    if (state.writeMenu(menuData())) toast("Меню сохранено для этой вкладки");
  });
  select("#clear-menu").addEventListener("click", async () => {
    const key = dateKey(weekStart(offset));
    if (!Object.keys(menuData()[key] || {}).length) {
      toast("Меню этой недели уже пусто");
      return;
    }
    if (await confirmAction("Очистить меню недели?", "Все блюда выбранной недели будут удалены из плана.")) {
      const data = menuData();
      delete data[key];
      if (state.writeMenu(data)) {
        render();
        toast("Меню очищено");
      }
    }
  });
  select("#menu-to-shopping").addEventListener("click", async () => {
    const week = menuData()[dateKey(weekStart(offset))] || {};
    const additions = Object.entries(week).filter(([slot]) => /^[0-6]-[0-2]$/.test(slot)).flatMap(([, entry]) => {
      const recipe = findRecipe(entry.id);
      return recipe ? recipe.ingredients.map((item) => ({ ...item, amount: item.amount * entry.servings / recipe.servings })) : [];
    });
    if (!additions.length) {
      toast("Сначала добавьте блюда в меню");
      return;
    }
    if (shoppingItems().length && !(await confirmAction("Обновить список покупок?", "Текущий список будет заменён ингредиентами выбранной недели."))) return;
    if (state.writeShopping(mergeIngredients([], additions))) location.href = "./shopping-list.html";
  });
  render();
};

window.initRiceptShopping = function (context) {
  const { select, esc, icon, formatNumber, state, toast, confirmAction, shoppingItems } = context;
  const productWords = { one: "продукт", few: "продукта", many: "продуктов", other: "продукта" };
  const plural = new Intl.PluralRules("ru");
  let hideBought = false;

  function amountColumns(item) {
    if (item.quantity !== undefined) return { quantity: formatNumber(item.quantity), unit: item.unit || "—" };
    const amount = String(item.amount || "").trim();
    const match = amount.match(/^([\d.,]+)\s*(.*)$/);
    return match ? { quantity: match[1], unit: match[2] || "—" } : { quantity: amount || "—", unit: "—" };
  }

  function render() {
    const items = shoppingItems();
    const bought = items.filter((item) => item.bought).length;
    const visible = items.filter((item) => !hideBought || !item.bought);
    select("#shopping-description").textContent = items.length + " " + productWords[plural.select(items.length)] + " · Отмечайте купленные";
    select("#shopping-empty").hidden = items.length > 0;
    select("#shopping-table-container").hidden = visible.length === 0;
    select("#shopping-all-bought").hidden = !items.length || visible.length > 0;
    select("#shopping-progress").textContent = "Куплено " + bought + " из " + items.length;
    select("#shopping-groups").innerHTML = visible.map((item) => {
      const amount = amountColumns(item);
      return `<tr class="shopping-row ${item.bought ? "is-bought" : ""}">
        <td class="shopping-product"><span>${esc(item.name)}</span><small>${esc(item.group || "Другие продукты")}</small></td>
        <td class="shopping-quantity" data-label="Количество">${esc(amount.quantity)}</td>
        <td class="shopping-unit" data-label="Единица">${esc(amount.unit)}</td>
        <td class="shopping-bought">
          <label><input type="checkbox" data-buy-item="${esc(item.id)}" ${item.bought ? "checked" : ""} aria-label="Куплено — ${esc(item.name)}"><span class="sr-only">Куплено — ${esc(item.name)}</span></label>
          <button class="icon-button shopping-delete" type="button" data-delete-item="${esc(item.id)}" aria-label="Удалить ${esc(item.name)}" title="Удалить продукт">${icon("close")}</button>
        </td>
      </tr>`;
    }).join("");
  }

  select("#shopping-groups").addEventListener("change", (event) => {
    const checkbox = event.target.closest("[data-buy-item]");
    if (!checkbox) return;
    const items = shoppingItems().map((item) => item.id === checkbox.dataset.buyItem ? { ...item, bought: checkbox.checked } : item);
    state.writeShopping(items);
    render();
  });
  select("#shopping-groups").addEventListener("click", (event) => {
    const button = event.target.closest("[data-delete-item]");
    if (!button) return;
    if (state.writeShopping(shoppingItems().filter((item) => item.id !== button.dataset.deleteItem))) render();
  });
  select("#hide-bought").addEventListener("change", (event) => {
    hideBought = event.target.checked;
    render();
  });
  select("#add-shopping-item").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const name = form.elements.name.value.trim();
    if (!name) {
      form.elements.name.setCustomValidity("Введите название продукта");
      form.elements.name.reportValidity();
      return;
    }
    const item = {
      id: crypto.randomUUID(), name, amount: form.elements.amount.value.trim(),
      group: "Другие продукты", bought: false
    };
    if (state.writeShopping([...shoppingItems(), item])) {
      form.reset();
      render();
    }
  });
  select("#shopping-name").addEventListener("input", (event) => event.target.setCustomValidity(""));
  select("#clear-shopping").addEventListener("click", async () => {
    if (!shoppingItems().length) {
      toast("Список уже пуст");
      return;
    }
    if (await confirmAction("Очистить список покупок?", "Все продукты будут удалены из списка.")) {
      if (state.writeShopping([])) {
        render();
        toast("Список очищен");
      }
    }
  });
  select("#remove-bought").addEventListener("click", async () => {
    if (!shoppingItems().some((item) => item.bought)) {
      toast("Нет купленных продуктов");
      return;
    }
    if (await confirmAction("Удалить купленные продукты?", "В списке останутся только продукты, которые ещё нужно купить.")) {
      if (state.writeShopping(shoppingItems().filter((item) => !item.bought))) render();
    }
  });
  render();
};
