(() => {
  "use strict";

  window.initRiceptRecipe = ({ select, all, esc, icon, imageSource, recipeFacts, params, findRecipe, state, formatNumber, addRecipeToShopping, weekStart, dateKey, days, meals, menuData, confirmAction, toast, syncFavorites }) => {
    const recipe = findRecipe(params.get("id"));
    const target = select("#recipe-detail");
    if (!recipe) {
      target.innerHTML = '<div class="empty-state"><h1>Рецепт не найден</h1><p>Проверьте ссылку или выберите блюдо в каталоге.</p><a class="button primary" href="./recipes.html">Открыть каталог</a></div>';
      return;
    }
    document.title = recipe.title + " · Кулинарная книга";
    let servings = recipe.servings;
    const image = imageSource(recipe);
    const ingredientRows = () => recipe.ingredients.map((item) => `<tr><th scope="row">${esc(item.name)}</th><td>${formatNumber(item.amount * servings / recipe.servings)} </td><td>${esc(item.unit)}</td></tr>`).join("");
    target.innerHTML = `
      <nav class="recipe-breadcrumbs" aria-label="Хлебные крошки"><a href="./recipes.html">Рецепты</a><span aria-hidden="true">/</span><a href="./recipes.html?category=${encodeURIComponent(recipe.category)}">${esc(recipe.category)}</a><span aria-hidden="true">/</span><span aria-current="page">${esc(recipe.title)}</span></nav>
      <div class="recipe-hero">
        ${image ? `<img class="recipe-detail-image" src="${esc(image)}" alt="${esc(recipe.title)}">` : `<div class="image-placeholder">${icon("book")}</div>`}
        <div class="recipe-hero-description">
          <div class="recipe-heading"><p class="eyebrow">${esc(recipe.category)}</p><h1>${esc(recipe.title)}</h1><p class="recipe-description">${esc(recipe.description)}</p></div>
          ${recipeFacts(recipe)}
          <div class="recipe-actions" aria-label="Действия с рецептом"><button class="button secondary" data-favorite="${esc(recipe.id)}" aria-pressed="false" type="button">${icon("heart")} В избранное</button><button class="button primary" id="add-to-menu" type="button" aria-label="Добавить в меню недели">${icon("calendar")} В меню</button><a class="icon-button recipe-print" id="recipe-print-link" aria-label="Печать рецепта" title="Печать рецепта" href="./print-recipe.html?id=${encodeURIComponent(recipe.id)}">${icon("print")}</a></div>
        </div>
      </div>
      <div class="recipe-body">
        <div class="recipe-main-column">
          <section class="ingredient-panel" aria-labelledby="ingredients-heading">
            <div class="recipe-section-heading"><h2 id="ingredients-heading">Ингредиенты</h2><div class="portion-control"><span>Порций</span><div class="stepper"><button type="button" class="icon-button" id="less-servings" aria-label="Уменьшить число порций">−</button><output id="servings-count">${servings}</output><button type="button" class="icon-button" id="more-servings" aria-label="Увеличить число порций">+</button></div></div></div>
            <table class="recipe-ingredient-table"><thead><tr><th scope="col">Продукт</th><th scope="col">Кол-во</th><th scope="col">Ед.</th></tr></thead><tbody id="recipe-ingredients">${ingredientRows()}</tbody></table>
            <button type="button" class="button primary" id="recipe-to-shopping">${icon("cart")} В список покупок</button>
          </section>
          <section class="cooking-section"><h2>Приготовление</h2><ol class="cooking-steps">${recipe.steps.map((step, index) => {
            const stepImage = imageSource({ image: recipe.stepImages?.[index] });
            return `<li><label><input type="checkbox" data-cooking-step="${index}" aria-label="Шаг ${index + 1} выполнен"><span class="cooking-step-copy"><strong class="step-label">Шаг ${index + 1}</strong><span>${esc(step)}</span></span>${stepImage ? `<img src="${esc(stepImage)}" alt="Приготовление: шаг ${index + 1}" loading="lazy">` : ""}</label></li>`;
          }).join("")}</ol></section>
        </div>
        ${recipe.chefTip ? `<aside class="recipe-chef-tip"><h2>Совет повара</h2><p>${esc(recipe.chefTip)}</p></aside>` : ""}
      </div>
      ${recipe.source ? `<p class="recipe-source"><strong>Источник:</strong> ${esc(recipe.source)}</p>` : ""}`;

    function updateServings(delta) {
      servings = Math.max(1, Math.min(50, servings + delta));
      select("#servings-count").value = servings;
      select("#less-servings").disabled = servings === 1;
      select("#more-servings").disabled = servings === 50;
      select("#recipe-ingredients").innerHTML = ingredientRows();
      select("#recipe-print-link").href = "./print-recipe.html?id=" + encodeURIComponent(recipe.id) + "&servings=" + servings;
    }
    select("#less-servings").addEventListener("click", () => updateServings(-1));
    select("#more-servings").addEventListener("click", () => updateServings(1));
    select("#recipe-to-shopping").addEventListener("click", () => addRecipeToShopping(recipe, servings));
    updateServings(0);
    const completed = state.readCompletedSteps(recipe.id);
    all("[data-cooking-step]").forEach((input) => {
      input.checked = Array.isArray(completed) && completed.includes(input.dataset.cookingStep);
      input.addEventListener("change", () => state.writeCompletedSteps(recipe.id, all("[data-cooking-step]:checked").map((item) => item.dataset.cookingStep)));
    });
    select("#add-to-menu").addEventListener("click", () => {
      let dialog = select("#day-picker");
      if (!dialog) {
        dialog = document.createElement("dialog");
        dialog.id = "day-picker";
        document.body.append(dialog);
        dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
      }
      const start = weekStart();
      dialog.innerHTML = `<div class="dialog-heading"><h2>Добавить в меню недели</h2><button class="icon-button" data-close-dialog aria-label="Закрыть">${icon("close")}</button></div><form id="choose-day"><label>День недели<select name="day">${days.map((day, index) => `<option value="${index}">${day}</option>`).join("")}</select></label><label>Приём пищи<select name="meal">${meals.map((meal, index) => `<option value="${index}">${meal}</option>`).join("")}</select></label><p class="muted">Будет добавлено ${servings} порц. в меню текущей недели.</p><button class="button primary" type="submit">Добавить в меню</button></form>`;
      select("#choose-day").addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const slot = form.elements.day.value + "-" + form.elements.meal.value;
        const week = dateKey(start);
        const data = menuData();
        if (data[week]?.[slot]) {
          dialog.close();
          if (!(await confirmAction("Заменить блюдо?", "В этом приёме пищи уже есть рецепт. Заменить его выбранным?"))) return;
        }
        data[week] = { ...data[week], [slot]: { id: recipe.id, servings } };
        if (state.writeMenu(data)) {
          dialog.close();
          toast("Рецепт добавлен в меню недели");
        }
      });
      dialog.showModal();
    });
    syncFavorites();
  };
})();
