window.initRiceptEditor = function ({ select, all, esc, icon, confirmAction, toast, params, findRecipe, formatNumber }) {
  const form = select("#recipe-editor");
  const preview = select("#recipe-preview");
  const nutritionDialog = select("#nutrition-dialog");
  const ingredientTarget = select("#editor-ingredients");
  const stepTarget = select("#editor-steps");
  const mobileEditor = matchMedia("(width < 700px)");
  const original = params.has("edit") ? findRecipe(params.get("edit")) : null;
  const nutritionFields = ["calories", "protein", "fat", "carbs"];
  const photoUrls = new Set();
  const stepPhotos = new WeakMap();
  const previewImages = new Set();
  const mainPhoto = { url: "", pendingUrl: "", file: null, request: 0, uploading: false };
  let currentStep = 0;
  let dirty = false;
  let allowLeave = false;
  let draft = null;

  if (original) select("#editor-title").textContent = "Редактирование рецепта";

  function photoStates() {
    return [mainPhoto, ...all(".step-edit-row").map((row) => stepPhotos.get(row))];
  }

  function releaseUnusedPhotos() {
    const used = new Set(photoStates().flatMap((state) => [state.url, state.pendingUrl]));
    if (draft) {
      used.add(draft.image);
      draft.stepImages.forEach((url) => used.add(url));
    }
    previewImages.forEach((url) => used.add(url));
    for (const url of photoUrls) {
      if (!used.has(url)) {
        URL.revokeObjectURL(url);
        photoUrls.delete(url);
      }
    }
  }

  function syncFileInput(input, file) {
    const files = new DataTransfer();
    if (file) files.items.add(file);
    input.files = files.files;
  }

  async function choosePhoto(input, state, update) {
    const request = ++state.request;
    state.pendingUrl = "";
    const file = input.files[0];
    if (!file) {
      state.url = "";
      state.file = null;
      state.uploading = false;
      update();
      releaseUnusedPhotos();
      dirty = true;
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      select("#editor-error").textContent = "Выберите JPG, PNG или WebP размером до 5 МБ.";
      syncFileInput(input, state.file);
      state.uploading = false;
      releaseUnusedPhotos();
      return;
    }
    const url = URL.createObjectURL(file);
    photoUrls.add(url);
    state.pendingUrl = url;
    state.uploading = true;
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (request !== state.request || (state.row && !state.row.isConnected)) return;
      state.url = url;
      state.file = file;
      update();
      select("#editor-error").textContent = "";
      dirty = true;
    } catch {
      if (request === state.request) {
        select("#editor-error").textContent = "Не удалось прочитать фотографию. Выберите другой файл.";
        syncFileInput(input, state.file);
      }
    } finally {
      if (request === state.request) {
        state.pendingUrl = "";
        state.uploading = false;
      }
      releaseUnusedPhotos();
    }
  }

  function updateMainPhoto() {
    select("#photo-preview").hidden = !mainPhoto.url;
    select("#photo-placeholder").hidden = Boolean(mainPhoto.url);
    select("#remove-photo").hidden = !mainPhoto.url;
    select("#photo-file-label").textContent = mainPhoto.url ? "Заменить фото" : "Выбрать файл";
    if (mainPhoto.url) select("#photo-preview").src = mainPhoto.url;
    else select("#photo-preview").removeAttribute("src");
  }

  function updateStepPhoto(row) {
    const state = stepPhotos.get(row);
    const image = row.querySelector("[data-step-photo-preview]");
    image.hidden = !state.url;
    row.querySelector("[data-remove-step-photo]").hidden = !state.url;
    row.querySelector("[data-step-file-label]").textContent = state.url ? "Заменить" : "Выбрать файл";
    if (state.url) image.src = state.url;
    else image.removeAttribute("src");
  }

  function addIngredient(value = {}) {
    const row = document.createElement("div");
    row.className = "ingredient-edit-row";
    row.innerHTML = `
      <label><span class="editor-ingredient-caption">Продукт</span><input name="ingredient_name[]" data-ingredient-name value="${esc(value.name || "")}" maxlength="80" required placeholder="Продукт"></label>
      <label><span class="editor-ingredient-caption">Количество</span><input name="ingredient_amount[]" data-ingredient-amount type="number" min="0.01" max="100000" step="0.01" value="${esc(value.amount ?? "")}" required placeholder="200"></label>
      <label><span class="editor-ingredient-caption">Единица</span><select name="ingredient_unit[]" data-ingredient-unit>${["г", "кг", "мл", "л", "шт.", "ст. л.", "ч. л.", "зубчика"].map((unit) => `<option ${unit === value.unit ? "selected" : ""}>${unit}</option>`).join("")}</select></label>
      <button class="icon-button" data-remove-row type="button" aria-label="Удалить ингредиент">${icon("close")}</button>`;
    ingredientTarget.append(row);
  }

  function addStep(text = "", photo = {}) {
    const row = document.createElement("div");
    row.className = "step-edit-row";
    row.innerHTML = `
      <div class="editor-step-line">
        <span class="editor-step-number" aria-hidden="true"></span>
        <label><span class="step-name sr-only"></span><textarea name="steps[]" data-step-text rows="3" maxlength="2000" required placeholder="Опишите действие">${esc(text)}</textarea></label>
        <button class="icon-button" data-remove-row type="button" aria-label="Удалить шаг">${icon("close")}</button>
      </div>
      <div class="editor-step-photo">
        <p>Добавить фото шага</p>
        <img data-step-photo-preview alt="" hidden>
        <div class="editor-step-photo-actions">
          <label class="button secondary editor-file-button"><input type="file" name="step_photo[]" data-step-photo accept="image/jpeg,image/png,image/webp"><span data-step-file-label>Выбрать файл</span></label>
          <button class="button secondary" type="button" data-remove-step-photo hidden>Удалить фото</button>
          <span class="field-hint">JPG, PNG или WebP · необязательно</span>
        </div>
      </div>`;
    stepTarget.append(row);
    stepPhotos.set(row, { row, url: photo.url || "", pendingUrl: "", file: photo.file || null, request: 0, uploading: false });
    syncFileInput(row.querySelector("[data-step-photo]"), photo.file);
    updateStepPhoto(row);
    numberSteps();
  }

  function numberSteps() {
    all(".step-edit-row").forEach((row, index) => {
      row.querySelector(".step-name").textContent = "Описание шага " + (index + 1);
      row.querySelector(".editor-step-number").textContent = mobileEditor.matches ? "Шаг " + (index + 1) : index + 1;
      row.querySelector("[data-step-photo]").setAttribute("aria-label", "Фотография шага " + (index + 1));
      row.querySelector("[data-step-photo-preview]").alt = "Фотография шага " + (index + 1);
    });
  }

  function showStep(index) {
    currentStep = index;
    all("[data-editor-step]").forEach((section) => {
      section.hidden = mobileEditor.matches && Number(section.dataset.editorStep) !== index;
    });
    select(".editor-sidebar").hidden = mobileEditor.matches && index !== 0;
    select(".editor-composition").hidden = mobileEditor.matches && index === 0;
    all(".editor-progress li").forEach((item, number) => {
      item.classList.toggle("is-active", number === index);
      if (number === index) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    });
    select("#editor-back").hidden = !mobileEditor.matches || index === 0;
    select("#editor-next").hidden = !mobileEditor.matches || index === 2;
    select("#publish-recipe").hidden = mobileEditor.matches && index !== 2;
    select("#cancel-recipe").hidden = mobileEditor.matches && index > 0;
    select("#editor-error").textContent = "";
    numberSteps();
  }

  function validateStep(index) {
    const fields = all(`[data-editor-step="${index}"] input, [data-editor-step="${index}"] textarea, [data-editor-step="${index}"] select`);
    if (index === 0) fields.push(form.elements.source);
    for (const field of fields) {
      field.setCustomValidity("");
      if (field.required && !field.value.trim()) field.setCustomValidity("Заполните это поле.");
      if (!field.checkValidity()) {
        showStep(index);
        field.reportValidity();
        select("#editor-error").textContent = "Проверьте обязательные поля и допустимые значения.";
        return false;
      }
    }
    return true;
  }

  function updateRating() {
    const rating = Number(form.elements.rating.value) || 0;
    all(".rating-star").forEach((label) => {
      label.classList.toggle("is-selected", Number(label.querySelector("input").value) <= rating);
    });
  }

  function updateNutritionSummary() {
    const values = nutritionFields.map((name) => form.elements[name].value);
    select("#editor-nutrition-summary").textContent = values.every((value) => value === "")
      ? "Значения не указаны"
      : `${formatNumber(Number(values[0]))} ккал\nБелки ${formatNumber(Number(values[1]))} г · Жиры ${formatNumber(Number(values[2]))} г · Углеводы ${formatNumber(Number(values[3]))} г`;
  }

  function collect() {
    const nutrition = nutritionFields.map((name) => form.elements[name].value);
    const rows = all(".step-edit-row");
    return {
      title: form.elements.title.value.trim(),
      category: form.elements.category.value,
      difficulty: form.elements.difficulty.value,
      minutes: form.elements.minutes.value === "" ? "" : Number(form.elements.minutes.value),
      servings: form.elements.servings.value === "" ? "" : Number(form.elements.servings.value),
      source: form.elements.source.value.trim(),
      rating: Number(form.elements.rating.value) || 0,
      image: mainPhoto.url,
      photoFile: mainPhoto.file,
      ingredients: all(".ingredient-edit-row").map((row) => {
        const amount = row.querySelector("[data-ingredient-amount]").value;
        return { name: row.querySelector("[data-ingredient-name]").value.trim(), amount: amount === "" ? "" : Number(amount), unit: row.querySelector("[data-ingredient-unit]").value };
      }),
      steps: rows.map((row) => row.querySelector("[data-step-text]").value.trim()),
      stepImages: rows.map((row) => stepPhotos.get(row).url),
      stepPhotoFiles: rows.map((row) => stepPhotos.get(row).file),
      nutritionPer100: nutrition.every((value) => value === "") ? [] : nutrition.map(Number),
      nutritionInputs: nutrition
    };
  }

  function restore(value) {
    photoStates().forEach((state) => { state.request++; state.pendingUrl = ""; state.uploading = false; });
    for (const name of ["title", "category", "difficulty", "minutes", "servings", "source"]) {
      if (value[name] !== undefined) form.elements[name].value = value[name];
    }
    const rating = Math.round(Number(String(value.rating || "").replace(",", "."))) || 0;
    all('[name="rating"]').forEach((input) => { input.checked = Number(input.value) === rating; });
    nutritionFields.forEach((name, index) => {
      form.elements[name].value = (value.nutritionInputs || value.nutritionPer100)?.[index] ?? "";
    });
    mainPhoto.url = value.image || "";
    mainPhoto.file = value.photoFile || null;
    syncFileInput(select("#recipe-photo"), mainPhoto.file);
    ingredientTarget.innerHTML = "";
    stepTarget.innerHTML = "";
    (value.ingredients?.length ? value.ingredients : [{}]).forEach(addIngredient);
    (value.steps?.length ? value.steps : [""]).forEach((text, index) => addStep(text, {
      url: value.stepImages?.[index], file: value.stepPhotoFiles?.[index]
    }));
    updateMainPhoto();
    updateRating();
    updateNutritionSummary();
    releaseUnusedPhotos();
  }

  function showPreview(recipe) {
    previewImages.clear();
    [recipe.image, ...recipe.stepImages].filter(Boolean).forEach((url) => previewImages.add(url));
    select("#preview-recipe-content").innerHTML = `
      <h3 class="preview-recipe-title">${esc(recipe.title)}</h3>
      ${recipe.image ? `<img class="preview-recipe-image" src="${esc(recipe.image)}" alt="${esc(recipe.title)}">` : ""}
      <p class="recipe-category">${esc(recipe.category)} · ${recipe.minutes} мин · ${recipe.servings} порц. · ${esc(recipe.difficulty)}</p>
      ${recipe.rating ? `<p>Оценка · ${"★".repeat(recipe.rating)}${"☆".repeat(5 - recipe.rating)}</p>` : ""}
      <h3>Ингредиенты</h3>
      <ul class="ingredient-list">${recipe.ingredients.map((item) => `<li><span>${esc(item.name)}</span><span>${formatNumber(item.amount)} ${esc(item.unit)}</span></li>`).join("")}</ul>
      <h3>Приготовление</h3>
      <ol class="preview-steps">${recipe.steps.map((step, index) => `<li>${esc(step)}${recipe.stepImages[index] ? `<img class="preview-step-image" src="${esc(recipe.stepImages[index])}" alt="Фотография шага ${index + 1}">` : ""}</li>`).join("")}</ol>
      ${recipe.nutritionPer100.length ? `<p class="muted">На 100 г · ${recipe.nutritionPer100[0]} ккал · Б ${recipe.nutritionPer100[1]} · Ж ${recipe.nutritionPer100[2]} · У ${recipe.nutritionPer100[3]}</p>` : ""}
      ${recipe.source ? `<p class="preview-source">Источник · ${esc(recipe.source)}</p>` : ""}`;
    preview.showModal();
  }

  async function leaveEditor(url) {
    if ((!dirty && !draft) || await confirmAction("Покинуть форму?", "Введённые данные и черновик будут потеряны.")) {
      allowLeave = true;
      location.href = url;
    }
  }

  mobileEditor.addEventListener("change", () => showStep(currentStep));
  select("#add-ingredient").addEventListener("click", () => { addIngredient(); dirty = true; });
  select("#add-step").addEventListener("click", () => { addStep(); dirty = true; });
  form.addEventListener("click", (event) => {
    const removePhoto = event.target.closest("[data-remove-step-photo]");
    if (removePhoto) {
      const row = removePhoto.closest(".step-edit-row");
      const state = stepPhotos.get(row);
      state.request++;
      state.pendingUrl = "";
      state.uploading = false;
      state.url = "";
      state.file = null;
      syncFileInput(row.querySelector("[data-step-photo]"), null);
      updateStepPhoto(row);
      releaseUnusedPhotos();
      dirty = true;
    }
    const removeRow = event.target.closest("[data-remove-row]");
    if (!removeRow) return;
    const row = removeRow.closest(".ingredient-edit-row, .step-edit-row");
    if (row.parentElement.children.length === 1) { toast("Оставьте хотя бы одну строку"); return; }
    const state = stepPhotos.get(row);
    if (state) state.request++;
    row.remove();
    numberSteps();
    releaseUnusedPhotos();
    dirty = true;
  });
  form.addEventListener("input", (event) => {
    dirty = true;
    event.target.setCustomValidity?.("");
  });
  form.addEventListener("change", (event) => {
    if (event.target.name === "rating") updateRating();
    if (event.target.matches("[data-step-photo]")) {
      const row = event.target.closest(".step-edit-row");
      choosePhoto(event.target, stepPhotos.get(row), () => updateStepPhoto(row));
    }
  });
  select("#recipe-photo").addEventListener("change", (event) => choosePhoto(event.target, mainPhoto, updateMainPhoto));
  select("#remove-photo").addEventListener("click", () => {
    mainPhoto.request++;
    mainPhoto.pendingUrl = "";
    mainPhoto.uploading = false;
    mainPhoto.url = "";
    mainPhoto.file = null;
    syncFileInput(select("#recipe-photo"), null);
    updateMainPhoto();
    releaseUnusedPhotos();
    dirty = true;
  });
  select("#editor-next").addEventListener("click", () => {
    if (validateStep(currentStep)) { showStep(currentStep + 1); form.scrollIntoView({ block: "start" }); }
  });
  select("#editor-back").addEventListener("click", () => showStep(Math.max(0, currentStep - 1)));
  select("#cancel-recipe").addEventListener("click", () => leaveEditor("./recipes.html"));
  select("#save-draft").addEventListener("click", () => {
    if (photoStates().some((state) => state.uploading)) { toast("Дождитесь загрузки фотографий"); return; }
    draft = collect();
    select("#restore-draft").hidden = false;
    select("#draft-note").textContent = "Черновик доступен до закрытия или перезагрузки этой формы.";
    releaseUnusedPhotos();
    toast("Черновик подготовлен. Его можно вернуть, пока открыта форма.");
  });
  select("#restore-draft").addEventListener("click", async () => {
    if (draft && await confirmAction("Вернуть черновик?", "Текущие поля будут заменены подготовленным черновиком.")) {
      restore(draft);
      dirty = true;
      showStep(0);
      toast("Черновик восстановлен");
    }
  });
  select("#edit-nutrition").addEventListener("click", () => {
    all("[data-nutrition-field]").forEach((input) => {
      input.value = form.elements[input.dataset.nutritionField].value;
      input.setCustomValidity("");
    });
    select("#nutrition-error").textContent = "";
    nutritionDialog.showModal();
  });
  select("#clear-nutrition").addEventListener("click", () => {
    all("[data-nutrition-field]").forEach((input) => { input.value = ""; input.setCustomValidity(""); });
    select("#nutrition-error").textContent = "";
  });
  select("#nutrition-editor").addEventListener("submit", (event) => {
    event.preventDefault();
    const inputs = all("[data-nutrition-field]");
    const hasValues = inputs.some((input) => input.value !== "");
    for (const input of inputs) {
      input.setCustomValidity(hasValues && input.value === "" ? "Укажите значение или очистите все поля." : "");
      if (!input.checkValidity()) {
        input.reportValidity();
        select("#nutrition-error").textContent = "Проверьте значения КБЖУ.";
        return;
      }
    }
    inputs.forEach((input) => { form.elements[input.dataset.nutritionField].value = input.value; });
    updateNutritionSummary();
    dirty = true;
    nutritionDialog.close();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (photoStates().some((state) => state.uploading)) { toast("Дождитесь загрузки фотографий"); return; }
    for (let index = 0; index < 3; index++) if (!validateStep(index)) return;
    showPreview(collect());
  });
  preview.addEventListener("close", () => {
    previewImages.clear();
    select("#preview-recipe-content").innerHTML = "";
    releaseUnusedPhotos();
  });
  window.addEventListener("pageshow", (event) => { if (event.persisted) allowLeave = false; });
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) {
      for (const url of photoUrls) URL.revokeObjectURL(url);
      photoUrls.clear();
    }
  });
  window.addEventListener("beforeunload", (event) => {
    if ((dirty || draft) && !allowLeave) { event.preventDefault(); event.returnValue = ""; }
  });
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href]");
    if (!link || (!dirty && !draft) || allowLeave || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0 || link.target === "_blank" || link.hasAttribute("download")) return;
    const samePageAnchor = link.origin === location.origin && link.pathname === location.pathname && link.search === location.search && link.hash;
    if (samePageAnchor) return;
    event.preventDefault();
    leaveEditor(link.href);
  });
  restore(original || {});
  showStep(0);
  if (params.has("edit") && !original) select("#editor-error").textContent = "Рецепт недоступен. Можно заполнить новую форму.";
};
