let cartService;

class ShoppingCartService {

    cart = {
        items: [],
        total: 0
    };

    busy = false;

    // Format prices consistently throughout the shopping bag.
    formatMoney(amount)
    {
        return Number(amount).toLocaleString("en-US", {
            style: "currency",
            currency: "USD"
        });
    }

    // Store the latest shopping bag returned by the API.
    setCart(data)
    {
        this.cart = {
            items: Object.values(data.items || {}),
            total: data.total || 0
        };
    }

    // Count individual units rather than distinct products.
    getItemCount()
    {
        return this.cart.items.reduce(
            (total, item) => total + Number(item.quantity), 0
        );
    }

    updateCartDisplay() {
        const counter = document.getElementById("cart-items");
        if (counter) {
            const previousCount = Number(counter.textContent);
            const nextCount = this.getItemCount();

            counter.textContent = nextCount;

            storefrontMotion.animateCounter(
                counter,
                previousCount,
                nextCount
            );
        }
    }

    showError(message) {
        storefrontMotion.notify(
            "Shopping bag",
            message,
            "error"
        );
    }

    // Process one shopping bag request at a time.
    async performRequest(request, errorMessage)
    {
        if (this.busy || !userService.isLoggedIn())
        {
            return;
        }

        this.busy = true;

        // Remember the authenticated session.
        const token = userService.getCurrentUser().token;

        this.setControlsDisabled(true);

        try
        {
            const response = await request();

            // Ignore responses belonging to a previous session.
            if (userService.getCurrentUser().token !== token)
            {
                return;
            }

            this.setCart(response.data);
            this.updateCartDisplay();
        }
        catch (error)
        {
            if (userService.getCurrentUser().token === token)
            {
                if (userService.handleUnauthorized(error, token)) return;

                const status = error.response?.status;
                if (status === 403) {
                    this.showError("You do not have permission to make this change.");
                } else if (status === 404) {
                    this.showError("The requested product or bag could not be found. Refresh the page.");
                } else if (status === 400 || status === 409) {
                    this.showError(errorMessage);
                } else if (error.request && !error.response) {
                    this.showError("Connection lost. Check your bag before trying again.");
                } else {
                    this.showError("Could not confirm the shopping bag contents. Refresh your bag before trying again.");
                }
            }
        }
        finally
        {
            this.busy = false;

            if (document.getElementById("md-shopping-bag") &&
                userService.getCurrentUser().token === token)
            {
                this.renderCartPage();
            }

            this.setControlsDisabled(false);
        }
    }

    // Disable mutation controls while an API request is running.
    setControlsDisabled(disabled)
    {
        document.querySelectorAll("[data-bag-action]")
            .forEach(button => {
                button.disabled = disabled ||
                    button.dataset.unavailable === "true";
            });
    }


    async addToCart(productId)
    {
        if (this.busy || !userService.isLoggedIn())
        {
            return;
        }

        const token = userService.getCurrentUser().token;
        const previousCount = this.getItemCount();

        const url =
            `${config.baseUrl}/cart/products/${productId}`;

        const result = await this.performRequest(
            () => axios.post(url, {}),
            "Could not add this product. Check the quantity and available stock."
        );

        // Only celebrate a confirmed increase in the shopping bag.
        if (userService.getCurrentUser().token === token &&
            this.getItemCount() > previousCount)
        {
            // Allow the existing shopping bag drawer to open first.
            requestAnimationFrame(() => {

                if (userService.getCurrentUser().token !== token)
                {
                    return;
                }

                storefrontMotion.notify(
                    "Treasure added",
                    "Your shopping bag has been updated."
                );
            });
        }

        return result;
    }


    loadCart()
    {
        return this.performRequest(
            () => axios.get(`${config.baseUrl}/cart`),
            "Unable to load your shopping bag."
        );
    }

    updateQuantity(productId, quantity)
    {
        if (!Number.isInteger(quantity) || quantity < 0)
        {
            return;
        }

        const item = this.cart.items.find(
            item => Number(item.product.productId) ===
                Number(productId)
        );

        // Prevent customers from exceeding available stock.
        if (item && quantity > 0 &&
            quantity > Number(item.product.stock))
        {
            this.showError("The requested quantity exceeds available stock.");
            return;
        }

        const url =
            `${config.baseUrl}/cart/products/${productId}`;

        return this.performRequest(
            () => axios.put(url, { quantity }),
            "Unable to update the quantity. Check available stock."
        );
    }

    removeItem(productId)
    {
        // A quantity of zero removes the product.
        return this.updateQuantity(productId, 0);
    }

    clearCart()
    {
        return this.performRequest(
            () => axios.delete(`${config.baseUrl}/cart`),
            "Unable to clear your shopping bag."
        );
    }

    // Create elements safely without inserting product data as HTML.
    createElement(tag, className = "", text = "")
    {
        const element = document.createElement(tag);

        if (className)
        {
            element.className = className;
        }

        element.textContent = text;

        return element;
    }

    createButton(text, className, action, disabled = false)
    {
        const button = this.createElement(
            "button", className, text
        );

        button.type = "button";
        button.dataset.bagAction = "true";
        button.dataset.unavailable = String(disabled);
        button.disabled = disabled || this.busy;

        button.addEventListener("click", action);

        return button;
    }

    // Open the shopping bag and refresh its contents.
    loadCartPage()
    {
        return storeRouter.navigate("bag");
    }

    renderCartPage()
    {
        const main = document.getElementById("main");

        main.replaceChildren();

        const page = this.createElement(
            "section", "md-bag-page"
        );

        page.id = "md-shopping-bag";

        const heading = this.createElement(
            "div", "md-bag-heading"
        );

        heading.appendChild(
            this.createElement("h1", "", "Your shopping bag")
        );

        const count = this.getItemCount();

        heading.appendChild(
            this.createElement(
                "p",
                "md-bag-muted",
                `${count} ${count === 1 ? "item" : "items"}`
            )
        );

        page.appendChild(heading);

        // Display an empty state when no products remain.
        if (this.cart.items.length === 0)
        {
            const empty = this.createElement(
                "div", "md-bag-empty"
            );

            const icon = this.createElement(
                "i", "fa-solid fa-bag-shopping"
            );

            icon.setAttribute("aria-hidden", "true");

            empty.appendChild(icon);

            empty.appendChild(
                this.createElement(
                    "h2", "", "Your realm awaits."
                )
            );

            empty.appendChild(
                this.createElement(
                    "p", "md-bag-muted",
                    "Discover something extraordinary to add to your bag."
                )
            );

            empty.appendChild(
                this.createButton(
                    "Explore the collection",
                    "md-bag-primary",
                    () => loadHome()
                )
            );

            page.appendChild(empty);
            main.appendChild(page);

            return;
        }

        // Create the item list and order summary.
        const layout = this.createElement(
            "div", "md-bag-layout"
        );

        const items = this.createElement(
            "div", "md-bag-items"
        );

        this.cart.items.forEach(item => {
            this.buildItem(item, items);
        });

        const actions = this.createElement(
            "div", "md-bag-actions"
        );

        actions.appendChild(
            this.createButton(
                "Continue exploring",
                "md-bag-link",
                () => loadHome()
            )
        );

        actions.appendChild(
            this.createButton(
                "Clear bag",
                "md-bag-link",
                () => {
                    if (window.confirm("Remove all items from your bag?"))
                    {
                        this.clearCart();
                    }
                }
            )
        );

        items.appendChild(actions);

        layout.appendChild(items);
        layout.appendChild(this.buildSummary());

        page.appendChild(layout);
        main.appendChild(page);
    }

    // Build an individual shopping bag item.
    buildItem(item, parent)
    {
        const product = item.product;
        const quantity = Number(item.quantity);

        const row = this.createElement(
            "article", "md-bag-item"
        );

        const imageButton = this.createElement(
            "button", "md-bag-image"
        );

        imageButton.type = "button";

        imageButton.setAttribute(
            "aria-label", `Enlarge image of ${product.name}`
        );

        const image = document.createElement("img");

        image.alt = product.name;

        image.onerror = function () {
            this.onerror = null;
            this.src = "./images/products/placeholder.svg";
        };

        image.src = `./images/products/${product.imageUrl}`;

        imageButton.appendChild(image);

        imageButton.addEventListener("click", () => {
            showImageDetailForm(product.name, image.src);
        });

        row.appendChild(imageButton);

        const details = this.createElement(
            "div", "md-bag-details"
        );

        details.appendChild(
            this.createElement(
                "p", "md-bag-muted", product.subCategory || ""
            )
        );

        details.appendChild(
            this.createElement("h3", "", product.name)
        );

        details.appendChild(
            this.createElement(
                "p", "md-bag-muted",
                `${this.formatMoney(product.price)} each`
            )
        );

        const controls = this.createElement(
            "div", "md-bag-quantity"
        );

        const minus = this.createButton(
            "−",
            "md-quantity-button",
            () => this.updateQuantity(
                product.productId, quantity - 1
            ),
            quantity <= 1
        );

        minus.setAttribute(
            "aria-label", `Decrease quantity of ${product.name}`
        );

        const plus = this.createButton(
            "+",
            "md-quantity-button",
            () => this.updateQuantity(
                product.productId, quantity + 1
            ),
            quantity >= Number(product.stock)
        );

        plus.setAttribute(
            "aria-label", `Increase quantity of ${product.name}`
        );

        controls.appendChild(minus);

        controls.appendChild(
            this.createElement(
                "span", "md-quantity-value", String(quantity)
            )
        );

        controls.appendChild(plus);

        details.appendChild(controls);

        details.appendChild(
            this.createButton(
                "Remove item",
                "md-bag-link",
                () => this.removeItem(product.productId)
            )
        );

        row.appendChild(details);

        // Use the line total calculated by the backend.
        const lineTotal = item.lineTotal ??
            Number(product.price) * quantity;

        row.appendChild(
            this.createElement(
                "strong",
                "md-bag-line-total",
                this.formatMoney(lineTotal)
            )
        );

        parent.appendChild(row);
    }

    buildSummary()
    {
        const summary = this.createElement(
            "aside", "md-bag-summary"
        );

        summary.appendChild(
            this.createElement("h2", "", "Order summary")
        );

        const subtotal = this.createElement(
            "div", "md-bag-summary-row"
        );

        subtotal.appendChild(
            this.createElement("span", "", "Subtotal")
        );

        subtotal.appendChild(
            this.createElement(
                "span", "", this.formatMoney(this.cart.total)
            )
        );

        summary.appendChild(subtotal);

        const shipping = this.createElement(
            "div", "md-bag-summary-row"
        );

        shipping.appendChild(
            this.createElement("span", "", "Shipping")
        );

        shipping.appendChild(
            this.createElement("span", "", "$0.00")
        );

        summary.appendChild(shipping);

        const total = this.createElement(
            "div", "md-bag-summary-row md-bag-total"
        );

        total.appendChild(
            this.createElement("strong", "", "Total")
        );

        total.appendChild(
            this.createElement(
                "strong", "", this.formatMoney(this.cart.total)
            )
        );

        summary.appendChild(total);

        // Open checkout using the current shopping bag.
        summary.appendChild(
            this.createButton(
                "Proceed to checkout",
                "md-bag-primary",
                () => checkoutService.loadCheckout()
            )
        );

        summary.appendChild(
            this.createElement(
                "p", "md-bag-muted",
                "Review your shipping information before placing your order."
            )
        );

        return summary;
    }
}

// Initialize the shopping bag when the website loads.
document.addEventListener("DOMContentLoaded", () => {
    cartService = new ShoppingCartService();

    if (userService.isLoggedIn())
    {
        cartService.loadCart();
    }
});
