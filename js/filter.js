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

    categories.forEach(category => {
        select.add(new Option(category.name, category.categoryId));
        const tile = document.createElement("button");
        tile.type = "button";
        tile.className = "md-collection";
        tile.addEventListener("click", () => openCollection(category.name));
        const items = storeCatalog.filter(p => Number(p.categoryId) === Number(category.categoryId));
        const sample = items.find(p => p.featured && p.imageUrl) || items.find(p => p.imageUrl);
        const img = document.createElement("img");
        img.alt = "";
        img.src = "images/products/" + (sample?.imageUrl || "placeholder.svg");
        img.onerror = () => { img.onerror = null; img.src = "images/products/placeholder.svg"; };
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
