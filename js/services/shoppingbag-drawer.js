let shoppingBagDrawer;

class ShoppingBagDrawer {

    constructor() {
        this.dialog = document.createElement("dialog");
        this.dialog.id = "md-bag-drawer";
        this.dialog.className = "md-bag-drawer";
        this.dialog.setAttribute("aria-labelledby", "md-drawer-title");

        document.body.appendChild(this.dialog);

        // Close when clicking outside the drawer.
        this.dialog.addEventListener("click", event => {
            if (event.target === this.dialog) {
                this.close();
            }
        });

        this.dialog.addEventListener("close", () => {
            document.body.classList.remove("md-drawer-open");
        });

        // Close when navigating through browser history.
        window.addEventListener("popstate", () => this.close());
        window.addEventListener("hashchange", () => this.close());
    }

    element(tag, className = "", text = "") {
        return cartService.createElement(tag, className, text);
    }

    button(text, className, action, disabled = false) {
        const button = this.element("button", className, text);

        button.type = "button";
        button.disabled = disabled;
        button.addEventListener("click", action);

        return button;
    }

    // Display the drawer without changing the current page.
    async open(refresh = true) {
        if (!userService.isLoggedIn()) {
            showLoginForm();
            return;
        }

        this.render();

        if (!this.dialog.open) {
            this.dialog.showModal();
            document.body.classList.add("md-drawer-open");
        }

        if (refresh && !cartService.busy) {
            await cartService.loadCart();
            this.render();
        }
    }

    close() {
        if (this.dialog.open) {
            this.dialog.close();
        }
    }

    // Reuse the current router instead of creating another page system.
    navigate(page) {
        this.close();
        storeRouter.navigate(page);
    }

    async changeQuantity(productId, quantity) {
        if (cartService.busy) {
            return;
        }

        const request = cartService.updateQuantity(
            productId, quantity
        );

        this.render();

        await request;

        this.render();
    }

    render() {
        if (!userService.isLoggedIn()) {
            this.close();
            return;
        }

        this.dialog.replaceChildren();

        const panel = this.element("section", "md-drawer-panel");

        const header = this.element("header", "md-drawer-header");
        const heading = this.element("div");

        heading.appendChild(
            this.element("p", "md-drawer-eyebrow", "THE COLLECTOR'S REALM")
        );

        const title = this.element("h2", "", "Your shopping bag");
        title.id = "md-drawer-title";

        heading.appendChild(title);

        const count = cartService.getItemCount();

        heading.appendChild(
            this.element(
                "p",
                "md-drawer-muted",
                `${count} ${count === 1 ? "item" : "items"}`
            )
        );

        header.appendChild(heading);

        const closeButton = this.button(
            "×",
            "md-drawer-close",
            () => this.close()
        );

        closeButton.setAttribute("aria-label", "Close shopping bag");

        header.appendChild(closeButton);
        panel.appendChild(header);

        const items = this.element("div", "md-drawer-items");

        if (cartService.cart.items.length === 0) {
            const empty = this.element("div", "md-drawer-empty");

            const icon = this.element(
                "i", "fa-solid fa-bag-shopping"
            );

            icon.setAttribute("aria-hidden", "true");

            empty.appendChild(icon);
            empty.appendChild(
                this.element("h3", "", "Your realm awaits.")
            );
            empty.appendChild(
                this.element(
                    "p",
                    "md-drawer-muted",
                    "Discover something extraordinary."
                )
            );

            empty.appendChild(
                this.button(
                    "Continue exploring",
                    "md-drawer-primary",
                    () => this.close()
                )
            );

            items.appendChild(empty);
        } else {
            cartService.cart.items.forEach(item => {
                items.appendChild(this.buildItem(item));
            });
        }

        panel.appendChild(items);

        if (cartService.cart.items.length > 0) {
            panel.appendChild(this.buildFooter());
        }

        this.dialog.appendChild(panel);
    }

    buildItem(item) {
        const product = item.product;
        const quantity = Number(item.quantity);

        const row = this.element("article", "md-drawer-item");

        const image = this.element("img", "md-drawer-image");

        image.alt = product.name;
        image.onerror = function () {
            this.onerror = null;
            this.src = "./images/products/placeholder.svg";
        };

        image.src = `./images/products/${product.imageUrl}`;

        row.appendChild(image);

        const details = this.element("div", "md-drawer-details");

        details.appendChild(
            this.element(
                "p",
                "md-drawer-muted",
                product.subCategory || ""
            )
        );

        details.appendChild(
            this.element("h3", "", product.name)
        );

        details.appendChild(
            this.element(
                "p",
                "md-drawer-muted",
                `${cartService.formatMoney(product.price)} each`
            )
        );

        const controls = this.element("div", "md-drawer-quantity");

        const minus = this.button(
            "−",
            "md-drawer-quantity-button",
            () => this.changeQuantity(product.productId, quantity - 1),
            quantity <= 1 || cartService.busy
        );

        minus.setAttribute(
            "aria-label",
            `Decrease quantity of ${product.name}`
        );

        const plus = this.button(
            "+",
            "md-drawer-quantity-button",
            () => this.changeQuantity(product.productId, quantity + 1),
            quantity >= Number(product.stock) || cartService.busy
        );

        plus.setAttribute(
            "aria-label",
            `Increase quantity of ${product.name}`
        );

        controls.appendChild(minus);

        controls.appendChild(
            this.element("span", "", String(quantity))
        );

        controls.appendChild(plus);

        details.appendChild(controls);

        details.appendChild(
            this.button(
                "Remove",
                "md-drawer-remove",
                () => this.changeQuantity(product.productId, 0),
                cartService.busy
            )
        );

        row.appendChild(details);

        const lineTotal = item.lineTotal ??
            Number(product.price) * quantity;

        row.appendChild(
            this.element(
                "strong",
                "md-drawer-price",
                cartService.formatMoney(lineTotal)
            )
        );

        return row;
    }

    buildFooter() {
        const footer = this.element("footer", "md-drawer-footer");

        const subtotal = this.element("div", "md-drawer-subtotal");

        subtotal.appendChild(
            this.element("span", "", "Subtotal")
        );

        subtotal.appendChild(
            this.element(
                "strong",
                "",
                cartService.formatMoney(cartService.cart.total)
            )
        );

        footer.appendChild(subtotal);

        footer.appendChild(
            this.element(
                "p",
                "md-drawer-muted",
                "Review shipping information at checkout."
            )
        );

        footer.appendChild(
            this.button(
                "Proceed to checkout",
                "md-drawer-primary",
                () => this.navigate("checkout"),
                cartService.busy
            )
        );

        footer.appendChild(
            this.button(
                "View shopping bag",
                "md-drawer-secondary",
                () => this.navigate("bag"),
                cartService.busy
            )
        );

        return footer;
    }
}

// Open the drawer from the header.
function openShoppingBag() {
    shoppingBagDrawer.open();
}

document.addEventListener("DOMContentLoaded", () => {
    shoppingBagDrawer = new ShoppingBagDrawer();

    // Keep the drawer synchronized with the existing shopping bag.
    const originalUpdate = cartService.updateCartDisplay.bind(cartService);

    cartService.updateCartDisplay = function () {
        originalUpdate();

        if (shoppingBagDrawer.dialog.open) {
            shoppingBagDrawer.render();
        }
    };

    // Open the drawer only when a product was successfully added.
    const originalAdd = cartService.addToCart.bind(cartService);

    cartService.addToCart = async function (productId) {
        const token = userService.getCurrentUser().token;

        if (!token || cartService.busy) {
            return;
        }

        const before = cartService.getItemCount();

        await originalAdd(productId);

        if (userService.getCurrentUser().token === token &&
            cartService.getItemCount() > before) {
            shoppingBagDrawer.open(false);
        }
    };

    // Never leave a customer's shopping bag visible after logout.
    const originalLogout = userService.logout.bind(userService);

    userService.logout = function () {
        shoppingBagDrawer.close();
        return originalLogout();
    };
});
