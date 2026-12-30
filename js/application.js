function showLoginForm()
{
    templateBuilder.build('login-form', {}, 'login');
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
async function loadHome(categoryName = "", searchTerm = "", catalogOnly = false) {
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
        if (catalogOnly || category || searchTerm) {
            document.getElementById("store-hero").hidden = true;
            document.getElementById("store-collections").hidden = true;
        }
        productService.search(category ? undefined : storeCatalog);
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
    if (!select) return;
    document.getElementById("catalog-title").textContent = productService.searchTerm
        ? 'Results for "' + productService.searchTerm + '"'
        : select.value === "0" ? "Explore all products" : select.selectedOptions[0].text;
}
function addProductFromCard(productId) {
    if (!userService.isLoggedIn()) { showLoginForm(); return; }
    cartService.addToCart(productId);
}

function editProfile()
{
    ++homeRequest;
    profileService.loadProfile();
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
    ++homeRequest;
    cartService.loadCartPage();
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
function applyPriceFilters() {
    // Cancel any pending automatic search.
    clearTimeout(priceFilterTimer);

    const min = document.getElementById("min-price");
    const max = document.getElementById("max-price");
    const error = document.getElementById("price-error");

    // Stop if the customer has navigated away.
    if (!min || !max || !error) {
        return;
    }

    // Reject negative or invalid prices.
    if (!min.validity.valid || !max.validity.valid || (min.value !== "" && Number(min.value) < 0) ||
        (max.value !== "" && Number(max.value) < 0)) {
        error.textContent = "Enter a valid, non-negative price.";
        return;
    }

    // Ensure the maximum is not below the minimum.
    if (min.value !== "" && max.value !== "" && Number(min.value) > Number(max.value)) {
        error.textContent =
            "Maximum price must be at least the minimum price.";
        return;
    }

    error.textContent = "";

    productService.addMinPriceFilter(min.value);
    productService.addMaxPriceFilter(max.value);
    productService.search();
}

// Wait until the customer finishes typing before searching.
let priceFilterTimer;
function schedulePriceFilters() {
    clearTimeout(priceFilterTimer);

    priceFilterTimer = setTimeout(() => {
        applyPriceFilters();
    }, 400);
}
function setMinPrice() {
    schedulePriceFilters();
}

function setMaxPrice() {
    schedulePriceFilters();
}

// Apply immediately when the customer presses Enter.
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

    loadHome();
});

