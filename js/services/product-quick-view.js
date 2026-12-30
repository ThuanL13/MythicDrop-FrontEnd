/* Mythic Drop — product quick view and image zoom */

class ProductQuickView {
    requestVersion = 0;

    constructor() {
        this.dialog = document.createElement("dialog");
        this.dialog.id = "md-quick-view";
        this.dialog.setAttribute("aria-labelledby", "md-qv-title");

        document.body.appendChild(this.dialog);

        this.dialog.addEventListener("click", event => {
            if (event.target === this.dialog) {
                this.close();
            }
        });

        this.dialog.addEventListener("close", () => {
            if (!this.dialog.open) {
                document.body.classList.remove("md-quick-view-open");
            }
        });

        this.dialog.addEventListener("cancel", event => {
            event.preventDefault();
            this.close();
        });

        window.addEventListener("hashchange", () => this.close());
        window.addEventListener("popstate", () => this.close());
    }

    element(tag, className = "", text = "") {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = text;
        return element;
    }

    button(text, className, action) {
        const button = this.element("button", className, text);
        button.type = "button";
        button.addEventListener("click", action);
        return button;
    }

    close() {
        ++this.requestVersion;

        if (this.dialog.open) {
            this.dialog.close();
        }

        document.body.classList.remove("md-quick-view-open");
    }

    createPanel(title) {
        this.dialog.replaceChildren();

        const panel = this.element("div", "md-qv-panel");

        const heading = this.element("h2", "md-qv-title", title);
        heading.id = "md-qv-title";

        const close = this.button(
            "×",
            "md-qv-close",
            () => this.close()
        );

        close.setAttribute("aria-label", "Close product quick view");

        panel.append(close, heading);
        this.dialog.appendChild(panel);

        return panel;
    }

    async open(productId) {
        const version = ++this.requestVersion;

        const panel = this.createPanel("Discover your next treasure");

        const loading = this.element(
            "p",
            "md-qv-muted",
            "Loading product information…"
        );

        loading.setAttribute("role", "status");
        panel.appendChild(loading);

        if (!this.dialog.open) {
            this.dialog.showModal();
        }

        document.body.classList.add("md-quick-view-open");

        try {
            // Retrieve current price and stock from the API.
            const response = await axios.get(
                `${config.baseUrl}/products/${productId}`
            );

            if (version !== this.requestVersion ||
                !this.dialog.open) {
                return;
            }

            this.render(response.data);

        } catch (error) {
            if (version !== this.requestVersion ||
                !this.dialog.open) {
                return;
            }

            const errorPanel = this.createPanel("Product unavailable");

            errorPanel.appendChild(this.element(
                "p",
                "md-qv-muted",
                "Unable to load this product. Please try again."
            ));

            errorPanel.appendChild(this.button(
                "Close",
                "md-qv-primary",
                () => this.close()
            ));
        }
    }

    render(product) {
        const panel = this.createPanel(product.name);

        const layout = this.element("div", "md-qv-layout");
        const gallery = this.element("div", "md-qv-gallery");

        const imageButton = this.button(
            "",
            "md-qv-image-button",
            () => {
                const zoomed = imageButton.classList.toggle("zoomed");

                imageButton.setAttribute("aria-pressed", String(zoomed));

                hint.textContent = zoomed
                    ? "Click image to zoom out"
                    : "Click image to zoom in";
            }
        );

        imageButton.setAttribute("aria-label", "Toggle product image zoom");
        imageButton.setAttribute("aria-pressed", "false");

        const image = this.element("img", "md-qv-image");
        image.alt = product.name;

        image.onerror = function () {
            this.onerror = null;
            this.src = "images/products/placeholder.svg";
        };

        image.src = "images/products/" + product.imageUrl;

        imageButton.appendChild(image);

        const hint = this.element(
            "p",
            "md-qv-image-hint",
            "Click image to zoom in"
        );

        gallery.append(imageButton, hint);

        const details = this.element("div", "md-qv-details");

        details.appendChild(this.element(
            "p",
            "md-qv-eyebrow",
            "THE COLLECTOR'S REALM"
        ));

        details.appendChild(this.element(
            "p",
            "md-qv-type",
            product.subCategory || "Collectible"
        ));

        details.appendChild(this.element(
            "p",
            "md-qv-description",
            product.description || "Explore this collectible."
        ));

        const stock = Number(product.stock);
        const available = stock > 0;

        details.appendChild(this.element(
            "p",
            available ? "md-qv-stock" : "md-qv-stock unavailable",
            available ? `${stock} available` : "Out of stock"
        ));

        details.appendChild(this.element(
            "strong",
            "md-qv-price",
            cartService.formatMoney(product.price)
        ));

        const add = this.button(
            available ? "Add to bag" : "Out of stock",
            "md-qv-primary",
            () => {
                // Close first to avoid overlapping native dialogs.
                this.close();

                // Reuse existing authentication and cart logic.
                addProductFromCard(product.productId);
            }
        );

        add.disabled = !available;

        details.appendChild(add);

        details.appendChild(this.button(
            "Continue exploring",
            "md-qv-secondary",
            () => this.close()
        ));

        layout.append(gallery, details);
        panel.appendChild(layout);

        panel.querySelector(".md-qv-close").focus();
    }
}

let productQuickView;

function openProductQuickView(productId) {
    productQuickView.open(productId);
}

document.addEventListener("DOMContentLoaded", () => {
    productQuickView = new ProductQuickView();
});
