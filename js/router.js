// Lightweight hash routing for the existing Mythic Drop storefront.
class StoreRouter {
    protectedPages = ["bag", "profile", "checkout", "confirmation", "orders"];
    allowedPages = ["home", "products", ...this.protectedPages];
    version = 0;
    currentHash = null;
    pendingRoute = null;
    receipts = new Map();

    getRoute() {
        const [path, query = ""] = window.location.hash.slice(1).split("?");
        return {page: path.replace(/^\//, "") || "home",
            params: new URLSearchParams(query)};
    }

    buildUrl(page, parameters = {}) {
        const query = new URLSearchParams();
        Object.entries(parameters).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== "") {
                query.set(key, value);
            }
        });
        const suffix = query.toString();
        return window.location.pathname + window.location.search +
            "#/" + page + (suffix ? "?" + suffix : "");
    }

    updateUrl(page, parameters = {}, replace = false) {
        const url = this.buildUrl(page, parameters);
        const current = window.location.pathname + window.location.search + window.location.hash;
        if (url !== current) {
            if (replace) window.history.replaceState(null, "", url);
            else window.history.pushState(null, "", url);
        }
        this.currentHash = window.location.hash;
    }

    requiresLogin(page) {
        return this.protectedPages.includes(page);
    }

    navigate(page, parameters = {}, replace = false) {
        this.pendingRoute = null;
        this.updateUrl(page, parameters, replace);
        return this.renderCurrent();
    }

    start() {
        if (!window.location.hash) this.updateUrl("home", {}, true);
        const handleHistory = () => {
            // popstate and hashchange can both fire for one history entry.
            if (this.currentHash === window.location.hash) return;
            this.pendingRoute = null;
            this.renderCurrent();
        };
        window.addEventListener("popstate", handleHistory);
        window.addEventListener("hashchange", handleHistory);
        return this.renderCurrent();
    }

    isCurrent(version, token) {
        return version === this.version &&
            (!token || (userService.isLoggedIn() &&
                userService.getCurrentUser().token === token));
    }

    showLoading() {
        const main = document.getElementById("main");
        const loading = document.createElement("p");
        loading.className = "md-empty";
        loading.setAttribute("role", "status");
        loading.textContent = "Loading…";
        main.replaceChildren(loading);
    }

    showFailure(message) {
        const main = document.getElementById("main");
        const panel = document.createElement("section");
        panel.className = "md-empty";
        const text = document.createElement("p");
        text.textContent = message;
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "md-primary";
        retry.textContent = "Try again";
        retry.addEventListener("click", () => this.renderCurrent());
        panel.append(text, retry);
        main.replaceChildren(panel);
    }

    // Let a pending bag mutation or checkout finish before fetching a new snapshot.
    async waitForCart(version, token) {
        for (let i = 0; cartService.busy; i++) {
            if (!this.isCurrent(version, token)) return false;
            if (i >= 200) throw new Error("Shopping bag request timed out.");
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        return this.isCurrent(version, token);
    }

    async renderCurrent() {
        let {page, params} = this.getRoute();
        this.currentHash = window.location.hash;
        const version = ++this.version;
        ++homeRequest;
        clearTimeout(priceFilterTimer);
        hideModalForm();
        if (!this.allowedPages.includes(page)) {
            this.updateUrl("home", {}, true);
            page = "home";
            params = new URLSearchParams();
        }

        // Protected pages must not show another account's cached data.
        if (this.requiresLogin(page) && !userService.isLoggedIn()) {
            this.pendingRoute = page === "confirmation" ? null : {page, params:Object.fromEntries(params)};
            this.updateUrl("home", {}, true);
            const result = renderHome();
            showLoginForm();
            return result;
        }

        if (page === "home" || page === "products") {
            const result = await renderHome(
                params.get("category") || "",
                params.get("search") || "",
                page === "products",
                {
                    min: params.get("min") || "",
                    max: params.get("max") || "",
                    type: params.get("type") || ""
                }
            );

            if (this.isCurrent(version)) {
                storefrontMotion.animatePage();
            }

            return result;
        }

        const token = userService.getCurrentUser().token;
        this.showLoading();
        window.scrollTo(0, 0);

        try {
            if (page === "orders") {
                const id = params.get("id");
                if (id !== null && !/^[1-9][0-9]{0,9}$/.test(id)) {
                    return this.navigate("orders", {}, true);
                }
                const response = await axios.get(config.baseUrl + "/orders" + (id ? "/" + id : ""));
                if (!this.isCurrent(version, token)) return;
                renderOrderHistory(response.data, Boolean(id));
                storefrontMotion.animatePage();
                return;
            }
            if (page === "profile") {
                const [profile, template] = await Promise.all([
                    axios.get(config.baseUrl + "/profile"),
                    axios.get("templates/profile.html")
                ]);
                if (!this.isCurrent(version, token)) return;
                document.getElementById("main").innerHTML =
                    Mustache.render(template.data, profile.data);
                storefrontMotion.animatePage();

                return;
            }

            if (page === "confirmation") {
                const receipt = this.readReceipt(params.get("receipt"));
                if (!receipt) return this.navigate("bag", {}, true);
                // Verify the saved login before showing a cached receipt.
                await axios.get(config.baseUrl + "/profile");
                if (!this.isCurrent(version, token)) return;
                checkoutService.showConfirmation(
                    {orderId: receipt.orderId},
                    receipt.total);
                storefrontMotion.animatePage();

                return;
            }

            if (!(await this.waitForCart(version, token))) return;
            // Serialize the fresh read with the existing cart's requests.
            cartService.busy = true;
            let cart, profile;
            try {
                if (page === "checkout") {
                    [cart, profile] = await Promise.all([
                        axios.get(config.baseUrl + "/cart"),
                        axios.get(config.baseUrl + "/profile")
                    ]);
                } else {
                    cart = await axios.get(config.baseUrl + "/cart");
                }
                if (!this.isCurrent(version, token)) return;
                cartService.setCart(cart.data);
                cartService.updateCartDisplay();
            } finally {
                cartService.busy = false;
            }

            if (!this.isCurrent(version, token)) return;
            if (page === "checkout" && cartService.cart.items.length === 0) {
                return this.navigate("bag", {}, true);
            }
            if (page === "checkout") {
                checkoutService.renderCheckout(profile.data);
            } else {
                cartService.renderCartPage();
            }
            storefrontMotion.animatePage();
        } catch (error) {
            if (!this.isCurrent(version, token)) return;
            if (error.response?.status === 401) {
                userService.logout();
                showLoginForm();
            } else {
                this.showFailure("Unable to load this page. Please check the API and try again.");
            }
        }
    }

    // Save only the successfully reviewed filters in the URL.
    saveCatalogFilters() {
        const route = this.getRoute();
        if (!["home", "products"].includes(route.page)) return;
        const category = document.getElementById("category-select");
        const selected = storeCategories.find(c => String(c.categoryId) === category?.value);
        this.updateUrl(route.page, {
            category: selected?.name,
            search: productService.searchTerm,
            min: document.getElementById("min-price")?.value,
            max: document.getElementById("max-price")?.value,
            type: document.getElementById("subcategory-select")?.value
        });
    }

    afterLogin() {
        const route = this.pendingRoute;
        this.pendingRoute = null;
        if (route) return this.navigate(route.page, route.params, true);
    }

    // Store only the order reference and reviewed total, never address or payment data.
    confirmOrder(order, total) {
        const user = userService.getCurrentUser();
        const key = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
        const receipt = {userId: user.userId, username: user.username,
            orderId: order?.orderId ?? null, total: Number(total)};
        this.receipts.set(key, receipt);
        try { sessionStorage.setItem("md-receipt-" + key, JSON.stringify(receipt)); }
        catch (_) { /* In-memory fallback for browsers that block storage. */ }
        // Replace checkout, so Back returns to the shopping bag, not the submitted form.
        return this.navigate("confirmation", {receipt:key}, true);
    }

    readReceipt(key) {
        if (!key) return null;
        let receipt = this.receipts.get(key);
        try {
            receipt = receipt || JSON.parse(sessionStorage.getItem("md-receipt-" + key));
        } catch (_) { return null; }
        const user = userService.getCurrentUser();
        if (!receipt || receipt.userId !== user.userId ||
            receipt.username !== user.username || !Number.isFinite(receipt.total)) return null;
        return receipt;
    }

    clearReceipts() {
        this.receipts.clear();
        try {
            Object.keys(sessionStorage).filter(key => key.startsWith("md-receipt-"))
                .forEach(key => sessionStorage.removeItem(key));
        } catch (_) { /* Storage is not required to sign out. */ }
    }
}

const storeRouter = new StoreRouter();
