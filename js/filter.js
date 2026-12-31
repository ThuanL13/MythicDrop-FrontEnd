let storeCategories = [];
let storeCatalog = [];

// Populate the collection selector and tiles using the real API results.
function loadCategories(categories) {
    storeCategories = categories;
    const select = document.getElementById("category-select");
    select.replaceChildren(new Option("All collections", "0"));
    const grid = document.getElementById("collection-grid");
    grid.replaceChildren();

    const shortNames = {
        "Console Games": "Console games", "PC Games": "PC games",
        "Gaming Accessories": "Accessories", "Gunpla Model Kits": "Gunpla",
        "Handheld Consoles": "Handhelds", "Pokémon TCG": "Pokémon TCG",
        "Yu-Gi-Oh! TCG": "Yu-Gi-Oh!", "Magic: The Gathering": "Magic"
    };

    const icons = new Map([
        ["Console Games", "console"],
        ["PC Games", "pc"],
        ["Gaming Accessories", "gear"],
        ["Gunpla Model Kits", "gunpla"],
        ["Handheld Consoles", "handheld"],
        ["Pokémon TCG", "pokemon"],
        ["Yu-Gi-Oh! TCG", "duel"],
        ["Magic: The Gathering", "magic"],
        ["Collectibles", "collectibles"]
    ]);

    categories.forEach(category => {
        select.add(new Option(category.name, category.categoryId));
        const tile = document.createElement("button");
        tile.type = "button";
        tile.className = "md-collection";
        tile.addEventListener("click", () => openCollection(category.name));
        const img = document.createElement("img");
        img.alt = "";
        img.src = "images/realms/" + (icons.get(category.name) || "other") + ".svg";
        img.onerror = () => img.remove();
        const label = document.createElement("span");
        label.textContent = shortNames[category.name] || category.name;
        tile.append(img, label);
        grid.append(tile);
    });
}

// Generate valid subcategories for the selected collection.
function refreshSubcategories(categoryId) {
    const select = document.getElementById("subcategory-select");
    const products = categoryId === "0" ? storeCatalog : storeCatalog.filter(p => String(p.categoryId) === categoryId);
    const types = [...new Set(products.map(p => p.subCategory).filter(Boolean))].sort((a,b) => a.localeCompare(b));
    select.replaceChildren(new Option("All types", ""));
    types.forEach(type => select.add(new Option(type, type)));
}
