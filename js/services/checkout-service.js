let checkoutService;

class CheckoutService {

    submitting = false;
    loading = false;

    // Format prices consistently with the shopping bag.
    money(amount) {
        return cartService.formatMoney(amount);
    }

    // Create safe text elements.
    element(tag, className = "", text = "") {
        return cartService.createElement(tag, className, text);
    }

    button(text, className, action) {
        const button = this.element("button", className, text);

        button.type = "button";
        button.addEventListener("click", action);

        return button;
    }

    // Retrieve the latest cart and saved shipping profile.
    loadCheckout() {
        return storeRouter.navigate("checkout");
    }

    // Verify that the shipping address is complete.
    hasShippingAddress(profile) {
        return ["address", "city", "state", "zip"]
            .every(field =>
                typeof profile[field] === "string" &&
                profile[field].trim() !== ""
            );
    }

    renderCheckout(profile) {
        const main = document.getElementById("main");

        main.replaceChildren();

        const page = this.element("section", "md-checkout-page");
        page.id = "md-checkout";

        // Display the customer's current checkout stage.
        const progress = this.element("div", "md-checkout-progress");

        progress.setAttribute("aria-label", "Checkout progress");

        ["Shopping bag", "Review order", "Confirmation"]
            .forEach((label, index) => {
                const step = this.element(
                    "div",
                    "md-checkout-step"
                );

                if (index === 0) {
                    step.classList.add("completed");
                }

                if (index === 1) {
                    step.classList.add("active");
                    step.setAttribute("aria-current", "step");
                }

                step.appendChild(
                    this.element(
                        "span",
                        "md-step-number",
                        index === 0 ? "✓" : String(index + 1)
                    )
                );

                step.appendChild(
                    this.element("span", "", label)
                );

                progress.appendChild(step);
            });

        page.appendChild(progress);


        page.appendChild(
            this.element("p", "md-checkout-eyebrow", "THE COLLECTOR'S REALM")
        );

        page.appendChild(
            this.element("h1", "", "Complete your journey.")
        );

        const layout = this.element("div", "md-checkout-layout");

        const shipping = this.element("section", "md-checkout-panel");

        shipping.appendChild(
            this.element("h2", "", "Shipping information")
        );

        const complete = this.hasShippingAddress(profile);

        if (complete) {
            const address = this.element("div", "md-shipping-address");

            const name = [
                profile.firstName,
                profile.lastName
            ].filter(Boolean).join(" ");

            [
                name,
                profile.address,
                `${profile.city}, ${profile.state} ${profile.zip}`,
                profile.email,
                profile.phone
            ].filter(Boolean).forEach(line => {
                address.appendChild(this.element("p", "", line));
            });

            shipping.appendChild(address);
        } else {
            shipping.appendChild(
                this.element(
                    "p",
                    "md-checkout-warning",
                    "Please complete your shipping address before placing an order."
                )
            );
        }

        shipping.appendChild(
            this.button(
                "Edit shipping information",
                "md-bag-link",
                () => editProfile()
            )
        );

        shipping.appendChild(
            this.button(
                "Return to shopping bag",
                "md-bag-link",
                () => showCart()
            )
        );

        layout.appendChild(shipping);

        // Display the products and totals returned by the API.
        const summary = this.element(
            "aside", "md-checkout-panel"
        );

        summary.appendChild(
            this.element("h2", "", "Order summary")
        );


        cartService.cart.items.forEach(item => {
            const row = this.element("div", "md-checkout-item");

            // Display the product thumbnail.
            const image = this.element("img", "md-checkout-thumbnail");

            image.alt = item.product.name;
            image.onerror = function () {
                this.onerror = null;
                this.src = "./images/products/placeholder.svg";
            };

            image.src = `./images/products/${item.product.imageUrl}`;

            row.appendChild(image);

            // Display the product name and quantity.
            const details = this.element("div", "md-checkout-details");

            details.appendChild(
                this.element("strong", "", item.product.name)
            );

            details.appendChild(
                this.element("span", "", `Quantity: ${item.quantity}`)
            );

            row.appendChild(details);

            // Display the line total returned by the API.
            row.appendChild(
                this.element(
                    "strong", "md-checkout-price",
                    this.money(
                        item.lineTotal ??
                        Number(item.product.price) * item.quantity
                    )
                )
            );

            summary.appendChild(row);
        });


        const shippingRow = this.element(
            "div", "md-bag-summary-row"
        );

        shippingRow.appendChild(this.element("span", "", "Shipping"));
        shippingRow.appendChild(this.element("span", "", "$0.00"));

        summary.appendChild(shippingRow);

        const total = this.element(
            "div", "md-bag-summary-row md-bag-total"
        );

        total.appendChild(this.element("strong", "", "Total"));

        total.appendChild(
            this.element("strong", "", this.money(cartService.cart.total))
        );

        summary.appendChild(total);

        const placeOrder = this.button(
            "Place order",
            "md-bag-primary",
            () => this.placeOrder()
        );

        placeOrder.id = "md-place-order";
        placeOrder.disabled = !complete;

        summary.appendChild(placeOrder);

        summary.appendChild(
            this.element(
                "p",
                "md-checkout-note",
                "Demo checkout. No payment will be collected."
            )
        );

        const status = this.element("p", "md-checkout-status");
        status.id = "md-checkout-status";
        status.setAttribute("role", "status");

        summary.appendChild(status);

        layout.appendChild(summary);
        page.appendChild(layout);
        main.appendChild(page);

        window.scrollTo(0, 0);
    }

    // Submit the order once and wait for the backend.
    async placeOrder() {
        if (this.submitting || cartService.busy ||
            !userService.isLoggedIn()) {
            return;
        }

        const page = document.getElementById("md-checkout");
        const button = document.getElementById("md-place-order");
        const status = document.getElementById("md-checkout-status");

        if (!page || !button || button.disabled) {
            return;
        }

        this.submitting = true;
        cartService.busy = true;

        const token = userService.getCurrentUser().token;
        const orderTotal = cartService.cart.total;

        button.disabled = true;
        button.textContent = "Sealing your order…";

        page.querySelectorAll("button").forEach(control => {
            control.disabled = true;
        });

        status.textContent = "Processing your order.";

        let order;

        try {
            const response = await axios.post(
                `${config.baseUrl}/orders`, {}
            );

            order = response.data;
        } catch (error) {
            if (userService.getCurrentUser().token !== token ||
                userService.handleUnauthorized(error, token)) return;
            if (error.response?.status === 403) {
                status.textContent = "Your account does not have permission to place this order.";
                return;
            }
            // A network failure may leave the order outcome uncertain.
            const rejected = error.response &&
                [400, 404, 409].includes(error.response.status);

            status.textContent = rejected
                ? "Order rejected. Return to your bag and check stock and shipping information."
                : "Order status could not be confirmed. Check your bag before trying again.";

            return;
        } finally {
            this.submitting = false;
            cartService.busy = false;

            page.querySelectorAll("button").forEach(control => {
                control.disabled = false;
            });

            // Require a fresh checkout review before retrying.
            button.disabled = true;
            button.textContent = "Place order";
        }

        // Never display another customer's order.
        if (!userService.isLoggedIn() ||
            userService.getCurrentUser().token !== token) {
            return;
        }

        // The successful backend transaction has cleared the cart.
        cartService.setCart({
            items: {},
            total: 0
        });

        cartService.updateCartDisplay();

        if (document.getElementById("md-checkout") === page) {
            storeRouter.confirmOrder(order, orderTotal);
        }
    }

    // Show the seal only after successful order creation.
    showConfirmation(order, total) {
        const main = document.getElementById("main");

        main.replaceChildren();

        const page = this.element(
            "section", "md-order-confirmation"
        );

        const seal = this.element("div", "md-order-seal");

        seal.setAttribute("aria-label", "Order completed");

        ["訂", "單", "已", "成"].forEach(character => {
            seal.appendChild(
                this.element("span", "", character)
            );
        });

        page.appendChild(seal);

        page.appendChild(
            this.element("h1", "", "Your order is sealed.")
        );

        page.appendChild(
            this.element(
                "p", "",
                "Thank you for visiting the collector's realm."
            )
        );

        if (order && order.orderId != null) {
            page.appendChild(
                this.element(
                    "p", "md-order-number",
                    `Order #${order.orderId}`
                )
            );
        }

        page.appendChild(
            this.element(
                "p", "md-bag-muted",
                `Reviewed order total: ${this.money(total)}`
            )
        );

        page.appendChild(
            this.button(
                "Continue exploring",
                "md-bag-primary",
                () => loadHome()
            )
        );

        page.appendChild(this.button("My orders", "md-bag-primary", () => storeRouter.navigate("orders")));
        main.appendChild(page);

        window.scrollTo(0, 0);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    checkoutService = new CheckoutService();
});
