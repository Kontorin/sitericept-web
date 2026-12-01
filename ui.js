(function (root) {
  const paths = {
    filter: '<path d="M3 4h18l-7 8v7l-4 2v-9Z"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
    book: '<path d="M12 5c-3-3-7-3-10-2v16c3-1 7-1 10 2 3-3 7-3 10-2V3c-3-1-7-1-10 2Zm0 0v16"/>',
    search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
    calendar: '<rect x="3" y="5" width="18" height="17" rx="2"/><path d="M7 2v6M17 2v6M3 11h18"/>',
    cart: '<path d="M2 3h3l3 13h12l2-9H6"/><circle cx="9" cy="21" r="1"/><circle cx="19" cy="21" r="1"/>',
    utensils: '<path d="M4 2v7c0 3 6 3 6 0V2M7 2v20M20 2c-5 3-5 10 0 10V2Zm0 10v10"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    plus: '<path d="M12 4v16M4 12h16"/>',
    arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    print: '<path d="M6 9V2h12v7M6 18H3V9h18v9h-3M6 14h12v8H6Z"/>',
    leaf: '<path d="M20 3c-13-2-18 5-13 11s14 1 13-11ZM4 21 17 7"/>',
    trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/>'
  };

  function escape(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function icon(name, className = "") {
    return `<svg class="icon ${className}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.book}</svg>`;
  }

  function imageSource(recipe) {
    const value = recipe.image || "";
    return /^(\.\/assets\/|data:image\/(jpeg|png|webp);base64,)/.test(value) ? value : "";
  }

  function card(recipe, favorite = false) {
    const title = escape(recipe.title);
    const image = imageSource(recipe);
    const nutrition = recipe.nutrition || [];
    return `<article class="recipe-card">
      <a class="recipe-cover" href="./recipe.html?id=${encodeURIComponent(recipe.id)}" tabindex="-1" aria-hidden="true">
        ${image ? `<img src="${escape(image)}" alt="" loading="lazy">` : `<div class="image-placeholder">${icon("book")}</div>`}
      </a>
      <button class="favorite-toggle" type="button" data-favorite="${escape(recipe.id)}" aria-label="Избранное — ${title}" aria-pressed="${favorite}">${icon("heart")}</button>
      <div class="recipe-card-body">
        <h3><a href="./recipe.html?id=${encodeURIComponent(recipe.id)}">${title}</a></h3>
        <p class="recipe-category">${escape(recipe.category)}</p>
        <div class="recipe-meta"><span>${icon("clock")} ${escape(recipe.minutes)} мин</span><span>${escape(recipe.difficulty)}</span><span class="recipe-rating">★ ${escape(recipe.rating || "Новый")}</span></div>
        <p class="recipe-nutrition">${nutrition.length ? `К ${nutrition[0]} · Б ${nutrition[1]} · Ж ${nutrition[2]} · У ${nutrition[3]}` : "Авторский рецепт"}</p>
      </div>
    </article>`;
  }

  function recipeFacts(recipe) {
    const per100 = Array.isArray(recipe.nutritionPer100) && recipe.nutritionPer100.length === 4;
    const nutrition = per100 ? recipe.nutritionPer100 : recipe.nutrition;
    const labels = ["Калории", "Белки", "Жиры", "Углеводы"];
    const tiles = Array.isArray(nutrition) && nutrition.length === 4 ? `
      <dl class="nutrition-grid" aria-label="Пищевая ценность">
        ${nutrition.map((value, index) => {
          const formatted = Number(value).toLocaleString("ru", {
            minimumFractionDigits: per100 && index > 0 ? 1 : 0,
            maximumFractionDigits: 1
          });
          return `<div class="nutrition-tile">
            <dt>${labels[index]}</dt>
            <dd><strong>${per100 ? "≈" : ""}${escape(formatted)}</strong><span>${index === 0 ? "ккал" : "г"}</span></dd>
          </div>`;
        }).join("")}
      </dl>
      <p class="nutrition-basis">Пищевая ценность на ${per100 ? "100 г · приблизительно" : "одну порцию"}</p>
    ` : "";
    return `<div class="recipe-facts-panel">
      ${tiles}
      <section class="recipe-information" aria-label="О приготовлении">
        <dl class="recipe-information-summary">
          <div><dt>Приготовление</dt><dd>${escape(recipe.minutes)} минут</dd></div>
          <div><dt>Сложность</dt><dd>${escape(recipe.difficulty)}</dd></div>
        </dl>
        <p class="recipe-information-rating">${recipe.rating && recipe.rating !== "Новый" ? `★ ${escape(recipe.rating)}${recipe.ratingCount ? ` · ${escape(recipe.ratingCount)} оценок` : ""}` : "Пока нет оценок"}</p>
      </section>
    </div>`;
  }

  const api = { escape, icon, card, imageSource, recipeFacts };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.RiceptUI = api;
})(typeof window !== "undefined" ? window : globalThis);
