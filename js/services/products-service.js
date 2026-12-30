let productService;

class ProductService {
    filter = {};
    searchTerm = "";
    requestVersion = 0;

    resetFilters() {
        this.filter = {};
        this.searchTerm = "";
        ++this.requestVersion;
    }
    addCategoryFilter(cat) { if (String(cat) === "0") this.clearCategoryFilter(); else this.filter.cat = cat; }
    addMinPriceFilter(price) { if (price === "" || price == null) this.clearMinPriceFilter(); else this.filter.minPrice = price; }
    addMaxPriceFilter(price) { if (price === "" || price == null) this.clearMaxPriceFilter(); else this.filter.maxPrice = price; }
    addSubcategoryFilter(type) { if (!type) this.clearSubcategoryFilter(); else this.filter.subCategory = type; }
    clearCategoryFilter() { delete this.filter.cat; }
    clearMinPriceFilter() { delete this.filter.minPrice; }
    clearMaxPriceFilter() { delete this.filter.maxPrice; }
    clearSubcategoryFilter() { delete this.filter.subCategory; }

    async search(preloadedProducts) {
        const target = document.getElementById("content");
        const count = document.getElementById("catalog-count");
        if (!target || !count) return;
        const version = ++this.requestVersion;
        count.textContent = "Loading products…";
        storefrontMotion.showSkeletons(target);
        try {
            const query = new URLSearchParams(this.filter).toString();
            const products = preloadedProducts ?? (await axios.get(config.baseUrl + "/products" + (query ? "?" + query : ""))).data;
            const term = this.searchTerm.trim().toLowerCase();
            const filtered = products.filter(p => !term || [p.name, p.description, p.subCategory].some(v => String(v ?? "").toLowerCase().includes(term)));
            const data = {noResults: filtered.length === 0, products: filtered.map(p => ({
                ...p, formattedPrice: Number(p.price).toFixed(2),
                unavailable: Number(p.stock) <= 0,
                stockLabel: Number(p.stock) <= 0 ? "Out of stock" : "In stock",
                stockClass: Number(p.stock) <= 0 ? "md-out-of-stock" : ""
            }))};
            const response = await axios.get("templates/product.html");
            // Ignore late responses when a newer filter or another page wins.
            if (version !== this.requestVersion || target !== document.getElementById("content")) return;
            target.innerHTML = Mustache.render(response.data, data);
            storefrontMotion.finishLoading(target);

            count.textContent = filtered.length + (filtered.length === 1 ? " product" : " products");
        } catch (error) {
            if (version !== this.requestVersion || target !== document.getElementById("content")) return;
            storefrontMotion.failLoading(target);

            count.textContent = "Products could not be loaded.";
            templateBuilder.append("error", {error: "Searching products failed."}, "errors");
        }
    }

    // Existing login code calls this method. Buttons now invite guests to sign in.
    enableButtons() {}
}

document.addEventListener("DOMContentLoaded", () => { productService = new ProductService(); });
