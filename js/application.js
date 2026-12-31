
function showLoginForm()
{
    templateBuilder.build('login-form', {}, 'login');
}

function showRegisterForm() {
    templateBuilder.build("register-form", {}, "login");
}

async function registerAccount(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const status = form.querySelector("#register-status");
    const submit = form.querySelector('[type="submit"]');
    const username = form.querySelector("#register-username").value.trim();
    const password = form.querySelector("#register-password").value;
    const confirm = form.querySelector("#register-confirm").value;
    if (!username || password !== confirm || new TextEncoder().encode(password).length > 72) {
        status.textContent = "Enter a username and matching passwords of at most 72 UTF-8 bytes.";
        return;
    }
    submit.disabled = true;
    try {
        await userService.register(username, password, confirm);
        if (!form.isConnected) return;
        status.textContent = "Account created. Select Back to login to sign in.";
        form.reset();
    } catch (error) {
        if (!form.isConnected) return;
        status.textContent = error.response?.status === 409
            ? "That username is already taken." : "Registration failed. Check your entries and try again.";
    } finally {
        submit.disabled = false;
    }
}

function hideModalForm()
{
    templateBuilder.clear('login');
}

function login()
{
    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;

    userService.login(username, password);
    hideModalForm()
}

function showImageDetailForm(product, imageUrl)
{
    const imageDetail = {
        name: product,
        imageUrl: imageUrl
    };

    templateBuilder.build('image-detail',imageDetail,'login')
}

// Render the home template before initializing category and product controls.
let homeRequest = 0;
function loadHome(categoryName = "", searchTerm = "", catalogOnly = false) {
    return storeRouter.navigate(catalogOnly || categoryName || searchTerm ? "products" : "home",
        {category:categoryName, search:searchTerm});
}

// The router calls this renderer without creating a new history entry.
async function renderHome(categoryName = "", searchTerm = "", catalogOnly = false, filters = {}) {
    const request = ++homeRequest;
    productService.resetFilters();
    productService.searchTerm = searchTerm;
    const search = document.getElementById("store-search");
    if (search) search.value = searchTerm;
    const main = document.getElementById("main");
    main.innerHTML = '<p class="md-empty" role="status">Loading the storefront…</p>';
    window.scrollTo(0, 0);
    try {
        const [template, categories, inventory] = await Promise.all([
            axios.get("templates/home.html"),
            axios.get(config.baseUrl + "/categories"),
            axios.get(config.baseUrl + "/products")
        ]);
        if (request !== homeRequest || !main.querySelector(".md-empty")) return;
        main.innerHTML = Mustache.render(template.data, {});
        storeCatalog = inventory.data;
        loadCategories(categories.data);
        const category = storeCategories.find(c => c.name === categoryName);
        if (categoryName && !category) {
            templateBuilder.append("error", {error:"This collection is unavailable."}, "errors");
        }
        const select = document.getElementById("category-select");
        select.value = category ? String(category.categoryId) : "0";
        productService.addCategoryFilter(select.value);
        refreshSubcategories(select.value);
        updateCatalogHeading();
        // Restore valid values from the URL after the category controls are ready.
        const type = document.getElementById("subcategory-select");
        type.value = filters.type || "";
        if (type.selectedIndex < 0) type.value = "";
        productService.addSubcategoryFilter(type.value);
        const min = document.getElementById("min-price");
        const max = document.getElementById("max-price");
        min.value = filters.min || "";
        max.value = filters.max || "";
        if (!min.validity.valid || !max.validity.valid ||
            (min.value !== "" && max.value !== "" && Number(min.value) > Number(max.value))) {
            min.value = "";
            max.value = "";
        }
        productService.addMinPriceFilter(min.value);
        productService.addMaxPriceFilter(max.value);
        if (catalogOnly) {
            document.getElementById("store-hero").hidden = true;
            document.getElementById("store-collections").hidden = true;
        }
        return productService.search(category || type.value || min.value !== "" || max.value !== "" ? undefined : storeCatalog);
    } catch (error) {
        if (request === homeRequest && main.querySelector(".md-empty")) {
            main.textContent = "The storefront could not be loaded. Check that the API is running.";
            templateBuilder.append("error", {error:"Loading the catalog failed."}, "errors");
        }
    }
}

function openCollection(name) { loadHome(name, "", true); }
function submitStoreSearch(event) {
    event.preventDefault();
    loadHome("", document.getElementById("store-search").value.trim(), true);
}
function scrollToCatalog() {
    document.getElementById("catalog-heading")?.scrollIntoView({block:"start",behavior:"smooth"});
}

function updateCatalogHeading() {
    const select = document.getElementById("category-select");
    const heading = document.getElementById("catalog-heading");
    const title = document.getElementById("catalog-title");

    if (!select || !heading || !title) return;

    // Display the current collection or search title.
    title.textContent = productService.searchTerm
        ? 'Results for "' + productService.searchTerm + '"'
        : select.value === "0"
            ? "Explore all products"
            : select.selectedOptions[0].text;

    // Assign a visual atmosphere to each collection.
    const themes = {
        "Console Games": "console",
        "PC Games": "pc",
        "Gaming Accessories": "accessories",
        "Handheld Consoles": "handheld",
        "Gunpla Model Kits": "gunpla",
        "Pokémon TCG": "pokemon",
        "Yu-Gi-Oh! TCG": "yugioh",
        "Magic: The Gathering": "magic",
        "Collectibles": "collectibles"
    };

    // Find the selected category using actual API data.
    const category = storeCategories.find(
        item => String(item.categoryId) === select.value
    );

    // Apply the corresponding collection theme.
    heading.dataset.realm = themes[category?.name] || "all";
}

function addProductFromCard(productId) {
    if (!userService.isLoggedIn()) { showLoginForm(); return; }
    cartService.addToCart(productId);
}

function editProfile()
{
    return storeRouter.navigate("profile");
}

function saveProfile()
{
    const firstName = document.getElementById("firstName").value;
    const lastName = document.getElementById("lastName").value;
    const phone = document.getElementById("phone").value;
    const email = document.getElementById("email").value;
    const address = document.getElementById("address").value;
    const city = document.getElementById("city").value;
    const state = document.getElementById("state").value;
    const zip = document.getElementById("zip").value;

    const profile = {
        firstName,
        lastName,
        phone,
        email,
        address,
        city,
        state,
        zip
    };

    profileService.updateProfile(profile);
}

function showCart()
{
    return storeRouter.navigate("bag");
}

function clearCart()
{
    cartService.clearCart();
}

function setCategory(control) {
    productService.addCategoryFilter(control.value);
    productService.clearSubcategoryFilter();
    refreshSubcategories(control.value);
    updateCatalogHeading();
    applyPriceFilters();
}
function setSubcategory(control) {
    productService.addSubcategoryFilter(control.value);
    applyPriceFilters();
}
let priceFilterTimer;

function applyPriceFilters() {
    clearTimeout(priceFilterTimer);
    const min = document.getElementById("min-price");
    const max = document.getElementById("max-price");
    const error = document.getElementById("price-error");
    if (!min || !max || !error) return;
    if (!min.validity.valid || !max.validity.valid ||
        (min.value !== "" && Number(min.value) < 0) ||
        (max.value !== "" && Number(max.value) < 0)) {
        error.textContent = "Enter a valid, non-negative price.";
        return;
    }
    if (min.value !== "" && max.value !== "" && Number(min.value) > Number(max.value)) {
        error.textContent = "Maximum price must be at least the minimum price.";
        return;
    }
    error.textContent = "";
    productService.addMinPriceFilter(min.value);
    productService.addMaxPriceFilter(max.value);
    storeRouter.saveCatalogFilters();
    productService.search();
}

function schedulePriceFilters() {
    clearTimeout(priceFilterTimer);
    priceFilterTimer = setTimeout(applyPriceFilters, 400);
}
function setMinPrice() { schedulePriceFilters(); }
function setMaxPrice() { schedulePriceFilters(); }
function handlePriceKey(event) {
    if (event.key === "Enter") {
        event.preventDefault();
        applyPriceFilters();
    }
}
function resetStoreFilters() {
    productService.resetFilters();
    const search = document.getElementById("store-search");
    if (search) search.value = "";
    document.getElementById("category-select").value = "0";
    document.getElementById("min-price").value = "";
    document.getElementById("max-price").value = "";
    refreshSubcategories("0");
    updateCatalogHeading();
    applyPriceFilters();
}

function closeError(control)
{
    setTimeout(() => {
        control.click();
    },3000);
}

document.addEventListener('DOMContentLoaded', () => {

    storeRouter.start();
});


