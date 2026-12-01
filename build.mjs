import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ui from "./ui.js";

const directory = path.dirname(fileURLToPath(import.meta.url));
const read = (name) => fs.readFileSync(path.join(directory, name), "utf8");
const recipes = JSON.parse(read("src/demo/recipes.json"));
const popular = ["pumpkin-soup", "tomato-pasta", "syrniki", "salmon"].map((id) => recipes.find((recipe) => recipe.id === id)).filter(Boolean);
const categories = ["Завтраки", "Супы", "Основные блюда", "Рыба", "Салаты", "Выпечка", "Десерты"];
const navigation = [
  ["index", "Главная", "book", "nav-home"],
  ["recipes", "Рецепты", "utensils", ""],
  ["weekly-menu", "Меню на неделю", "calendar", ""],
  ["shopping-list", "Список покупок", "cart", ""],
  ["favorites", "Избранное", "heart", ""]
];
const titles = {
  index: "Главная", recipes: "Рецепты", recipe: "Рецепт", favorites: "Избранное",
  ingredients: "Подбор по ингредиентам", "weekly-menu": "Меню на неделю",
  "shopping-list": "Список покупок", "add-recipe": "Добавление рецепта", profile: "Моя кухня",
  "print-recipe": "Печать рецепта", "print-shopping": "Печать списка покупок"
};

function expand(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error("Unknown template value: " + key);
    return values[key];
  });
}

for (const [page, title] of Object.entries(titles)) {
  const active = ["recipe", "ingredients"].includes(page) ? "recipes" : page;
  const values = {
    recipeCards: (page === "index" ? popular : recipes).map((recipe) => ui.card(recipe)).join("\n"),
    categoryLinks: categories.filter((name) => name !== "Рыба").map((name) => `<a href="./recipes.html?category=${encodeURIComponent(name)}">${name}</a>`).join(""),
    categoryOptions: '<option value="">Все категории</option>' + categories.map((name) => `<option>${name}</option>`).join(""),
    categoryOptionsRequired: '<option value="">Выберите категорию</option>' + categories.map((name) => `<option>${name}</option>`).join(""),
    navigation: '<ul>' + navigation.map(([file, label, icon, className]) => `<li class="${className}"><a href="./${file}.html"${file === active ? ' aria-current="page"' : ""}>${ui.icon(icon)}<span${file === "weekly-menu" ? ' data-mobile-label="Меню"' : file === "shopping-list" ? ' data-mobile-label="Покупки"' : ""}>${label}</span></a></li>`).join("") + '</ul>'
  };
  for (const name of ["search", "plus", "close", "leaf", "calendar", "cart", "arrow", "heart", "trash", "print", "check", "book", "filter"]) values[name + "Icon"] = ui.icon(name);
  const print = page.startsWith("print-");
  const planning = ["weekly-menu", "shopping-list"].includes(page);
  const html = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#c64b24">
  <title>${title} · Кулинарная книга</title>
  <link rel="icon" href="./assets/4378-29495.svg" type="image/svg+xml">
  <link rel="stylesheet" href="./styles.css">
  ${page === "recipes" ? '<link rel="stylesheet" href="./catalog.css">' : ""}
  ${page === "recipe" ? '<link rel="stylesheet" href="./recipe.css">' : ""}
  ${page === "add-recipe" ? '<link rel="stylesheet" href="./editor.css">' : ""}
  ${planning ? '<link rel="stylesheet" href="./planning.css">' : ""}
  <script src="./demo-data.js" defer></script>
  <script src="./demo-state.js" defer></script>
  <script src="./ui.js" defer></script>
  ${page === "recipes" ? '<script src="./catalog.js" defer></script>' : ""}
  ${page === "recipe" ? '<script src="./recipe.js" defer></script>' : ""}
  ${planning ? '<script src="./planning.js" defer></script>' : ""}
  ${page === "add-recipe" ? '<script src="./editor.js" defer></script>' : ""}
  <script src="./app.js" defer></script>
</head>
<body data-page="${page}"${print ? ' class="print-layout"' : ""}>
  <a class="skip-link" href="#content">К содержимому</a>
${print ? "" : expand(read("src/partials/header.html"), values)}
${expand(read("src/pages/" + page + ".html"), values).replace("<main ", '<main id="content" ')}
${print ? "" : expand(read("src/partials/footer.html"), values)}
<div class="toast" id="toast" role="status" hidden></div>
<dialog id="confirm-dialog" class="compact-dialog"><h2 id="confirm-title">Подтверждение</h2><p id="confirm-message"></p><div class="dialog-actions"><button class="button secondary" type="button" data-cancel-confirm>Отмена</button><button class="button primary" type="button" data-accept-confirm>Подтвердить</button></div></dialog>
</body>
</html>
`;
  fs.writeFileSync(path.join(directory, page + ".html"), html);
}
fs.writeFileSync(path.join(directory, "demo-data.js"), "// Демонстрационные данные для ЛР3. Источник: src/demo/recipes.json.\nwindow.RiceptRecipes = " + JSON.stringify(recipes, null, 2) + ";\n");
console.log("Built " + Object.keys(titles).length + " HTML pages.");
