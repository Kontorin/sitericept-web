window.initRiceptCatalog = function ({ select, normalize, recipes, renderCards, esc, icon, params }) {
  const searchForm = select("#catalog-search");
  const filterForm = select("#catalog-filters");
  const sidebar = select("#filter-sidebar");
  const dialog = select("#filters-dialog");
  const baseCategories = ["Завтраки", "Супы", "Основные блюда", "Десерты"];
  const narrowScreen = matchMedia("(width < 1200px)");
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const bound = (value, fallback) => Number.isFinite(Number(value)) && value !== null && value !== "" ? Math.max(0, Math.min(120, Number(value))) : fallback;
  let applied = {
    categories: params.getAll("category"),
    difficulties: params.getAll("difficulty"),
    ingredients: params.getAll("ingredient"),
    match: ["only", "main", "partial"].includes(params.get("match")) ? params.get("match") : "",
    min: bound(params.get("min"), 0),
    max: bound(params.get("max") ?? params.get("time"), 120)
  };
  if (applied.min > applied.max) applied.min = applied.max;
  let draft = clone(applied);
  let currentPage = Math.max(1, Math.floor(Number(params.get("page")) || 1));
  const pageSize = 6;
  searchForm.elements.q.value = params.get("q") || "";

  function updateRange() {
    filterForm.elements.timeMin.value = draft.min;
    filterForm.elements.timeMax.value = draft.max;
    select("#time-min-range").value = draft.min;
    select("#time-max-range").value = draft.max;
    select(".time-range").style.setProperty("--range-start", draft.min / 120 * 100 + "%");
    select(".time-range").style.setProperty("--range-end", draft.max / 120 * 100 + "%");
  }

  function renderIngredients() {
    const query = normalize(select("#filter-ingredient-query").value);
    const known = [...new Set(recipes().flatMap((recipe) => recipe.ingredients.map((item) => item.name)))];
    const options = [...new Set([...draft.ingredients, ...known.filter((name) => query && normalize(name).includes(query))])];
    select("#filter-ingredient-options").innerHTML = options.slice(0, 12).map((name) => {
      const selected = draft.ingredients.includes(name);
      return `<button class="ingredient-option" type="button" data-filter-ingredient="${esc(name)}" aria-pressed="${selected}" aria-label="${selected ? "Убрать" : "Добавить"} продукт ${esc(name)}">${esc(name)} ${selected ? "×" : "+"}</button>`;
    }).join("") || (query ? '<p class="field-hint">Такого ингредиента пока нет в рецептах.</p>' : "");
  }

  function syncControls() {
    const extras = draft.categories.filter((category) => !baseCategories.includes(category));
    select("#extra-category-options").innerHTML = extras.map((category) => `<label class="filter-check"><input type="checkbox" name="category" value="${esc(category)}"><span>${esc(category)}</span></label>`).join("");
    filterForm.querySelectorAll('[name="category"]').forEach((input) => { input.checked = draft.categories.includes(input.value); });
    filterForm.querySelectorAll('[name="difficulty"]').forEach((input) => { input.checked = draft.difficulties.includes(input.value); });
    filterForm.querySelectorAll('[name="match"]').forEach((input) => { input.checked = draft.match === input.value; });
    updateRange();
    renderIngredients();
  }

  function ingredientMatches(recipe) {
    if (!applied.ingredients.length) return true;
    const chosen = applied.ingredients.map(normalize);
    const names = recipe.ingredients.map((item) => normalize(item.name));
    if (applied.match === "only") return names.every((name) => chosen.includes(name));
    if (applied.match === "main") return names.slice(0, 2).every((name) => chosen.includes(name));
    return names.some((name) => chosen.includes(name));
  }

  function render(resetPage = true) {
    if (resetPage) currentPage = 1;
    const query = normalize(searchForm.elements.q.value);
    const list = recipes().filter((recipe) => {
      const searchable = normalize(recipe.title + " " + recipe.ingredients.map((item) => item.name).join(" "));
      const categoryMatches = !applied.categories.length || applied.categories.includes(recipe.category) ||
        (recipe.category === "Рыба" && applied.categories.includes("Основные блюда"));
      return searchable.includes(query) && categoryMatches &&
        (!applied.difficulties.length || applied.difficulties.includes(recipe.difficulty)) &&
        recipe.minutes >= applied.min && (applied.max === 120 || recipe.minutes <= applied.max) &&
        ingredientMatches(recipe);
    });
    const pageCount = Math.max(1, Math.ceil(list.length / pageSize));
    currentPage = Math.min(currentPage, pageCount);
    renderCards("#catalog-results", list.slice((currentPage - 1) * pageSize, currentPage * pageSize));
    select("#catalog-empty").hidden = list.length > 0;
    select("#result-count").textContent = "Рецептов: " + list.length;
    const pagination = select("#catalog-pages");
    pagination.hidden = pageCount === 1;
    pagination.innerHTML = `<button class="button secondary" type="button" data-page-number="${currentPage - 1}" ${currentPage === 1 ? "disabled" : ""}>← Назад</button><span>Страница ${currentPage} из ${pageCount}</span><button class="button secondary" type="button" data-page-number="${currentPage + 1}" ${currentPage === pageCount ? "disabled" : ""}>Далее →</button>`;

    const current = new URLSearchParams();
    const chips = [];
    function addChip(type, value, label) {
      chips.push(`<button class="chip" data-remove-filter="${type}" data-filter-value="${esc(value)}" type="button" aria-label="Убрать фильтр ${esc(label)}">${esc(label)} ${icon("close")}</button>`);
    }
    if (query) {
      current.set("q", searchForm.elements.q.value.trim());
      addChip("q", "", searchForm.elements.q.value.trim());
    }
    for (const category of applied.categories) {
      current.append("category", category);
      addChip("category", category, category);
    }
    for (const difficulty of applied.difficulties) {
      current.append("difficulty", difficulty);
      addChip("difficulty", difficulty, difficulty);
    }
    for (const ingredient of applied.ingredients) {
      current.append("ingredient", ingredient);
      addChip("ingredient", ingredient, ingredient);
    }
    if (applied.match) {
      current.set("match", applied.match);
      addChip("match", "", { only: "Только выбранные", main: "Основные есть", partial: "Есть часть продуктов" }[applied.match]);
    }
    if (applied.min || applied.max < 120) {
      if (applied.min) current.set("min", applied.min);
      if (applied.max < 120) current.set("max", applied.max);
      addChip("time", "", applied.min + "–" + applied.max + (applied.max === 120 ? "+" : "") + " мин");
    }
    if (currentPage > 1) current.set("page", currentPage);
    select("#active-filters").innerHTML = chips.join("");
    const filterCount = chips.length - (query ? 1 : 0);
    select("#filter-count").textContent = filterCount ? "· " + filterCount : "";
    try {
      history.replaceState(null, "", location.pathname + (current.size ? "?" + current : ""));
    } catch { /* Local-file filtering still works when history changes are unavailable. */ }
  }

  function applyDesktopChanges() {
    if (!dialog.open) {
      applied = clone(draft);
      render();
    }
  }

  select(".filter-trigger").addEventListener("click", () => {
    draft = clone(applied);
    select("#filter-ingredient-query").value = "";
    syncControls();
    dialog.append(filterForm);
    dialog.showModal();
    document.body.classList.add("filters-open");
  });
  dialog.addEventListener("close", () => {
    sidebar.append(filterForm);
    document.body.classList.remove("filters-open");
    draft = clone(applied);
    select("#filter-ingredient-query").value = "";
    syncControls();
  });
  select(".filter-close").addEventListener("click", () => dialog.close());
  narrowScreen.addEventListener("change", (event) => {
    if (!event.matches && dialog.open) dialog.close();
  });
  filterForm.addEventListener("submit", (event) => {
    event.preventDefault();
    applied = clone(draft);
    render();
    if (dialog.open) dialog.close();
  });
  filterForm.addEventListener("reset", (event) => {
    event.preventDefault();
    draft = { categories: [], difficulties: [], ingredients: [], match: "", min: 0, max: 120 };
    select("#filter-ingredient-query").value = "";
    syncControls();
    applyDesktopChanges();
  });
  filterForm.addEventListener("change", (event) => {
    const input = event.target;
    if (input.name === "category" || input.name === "difficulty") {
      const field = input.name === "category" ? "categories" : "difficulties";
      draft[field] = [...filterForm.querySelectorAll(`[name="${input.name}"]:checked`)].map((item) => item.value);
    } else if (input.name === "match") {
      draft.match = input.checked ? input.value : "";
      filterForm.querySelectorAll('[name="match"]').forEach((item) => { item.checked = item.value === draft.match; });
    } else if (input.name === "timeMin" || input.name === "timeMax") {
      if (input.name === "timeMin") draft.min = Math.min(bound(input.value, 0), draft.max);
      else draft.max = Math.max(bound(input.value, 120), draft.min);
      updateRange();
    } else return;
    applyDesktopChanges();
  });
  for (const side of ["min", "max"]) {
    select("#time-" + side + "-range").addEventListener("input", (event) => {
      const value = Number(event.target.value);
      if (side === "min") draft.min = Math.min(value, draft.max);
      else draft.max = Math.max(value, draft.min);
      updateRange();
      applyDesktopChanges();
    });
  }
  select("#filter-ingredient-query").addEventListener("input", renderIngredients);
  select("#filter-ingredient-options").addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter-ingredient]");
    if (!button) return;
    const name = button.dataset.filterIngredient;
    draft.ingredients = draft.ingredients.includes(name) ? draft.ingredients.filter((item) => item !== name) : [...draft.ingredients, name];
    renderIngredients();
    applyDesktopChanges();
  });
  searchForm.addEventListener("submit", (event) => { event.preventDefault(); render(); });
  searchForm.elements.q.addEventListener("input", () => render());
  select("#active-filters").addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-filter]");
    if (!button) return;
    const type = button.dataset.removeFilter;
    const value = button.dataset.filterValue;
    if (type === "q") searchForm.elements.q.value = "";
    else if (type === "time") { applied.min = 0; applied.max = 120; }
    else if (type === "match") applied.match = "";
    else {
      const field = { category: "categories", difficulty: "difficulties", ingredient: "ingredients" }[type];
      applied[field] = applied[field].filter((item) => item !== value);
    }
    draft = clone(applied);
    syncControls();
    render();
  });
  select("#reset-catalog").addEventListener("click", () => {
    searchForm.elements.q.value = "";
    filterForm.reset();
  });
  select("#catalog-pages").addEventListener("click", (event) => {
    const button = event.target.closest("[data-page-number]");
    if (!button || button.disabled) return;
    currentPage = Number(button.dataset.pageNumber);
    render(false);
    select("#catalog-results").scrollIntoView({ block: "start" });
  });
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-favorite]")) render(false);
  });
  syncControls();
  render(false);
};
