/* Mythic Drop — Storefront animation helpers */
class StorefrontMotion {

    // Display placeholders while the API loads products.
    showSkeletons(target) {
        target.classList.remove("md-products-ready");
        target.setAttribute("aria-busy", "true");

        const fragment = document.createDocumentFragment();

        const blocks = [
            "image",
            "type",
            "title",
            "description",
            "short",
            "price"
        ];

        for (let i = 0; i < 8; i++) {
            const card = document.createElement("div");

            card.className = "md-skeleton-card";
            card.setAttribute("aria-hidden", "true");

            blocks.forEach(type => {
                const block = document.createElement("div");

                block.className =
                    "md-skeleton-block md-skeleton-" + type;

                card.appendChild(block);
            });

            fragment.appendChild(card);
        }

        target.replaceChildren(fragment);
    }

    // Animate products after a successful API response.
    finishLoading(target) {
        target.removeAttribute("aria-busy");
        target.classList.add("md-products-ready");
    }

    // Remove placeholders if the API request fails.
    failLoading(target) {
        target.removeAttribute("aria-busy");
        target.classList.remove("md-products-ready");

        const message = document.createElement("p");

        message.className = "md-empty";
        message.textContent =
            "Products could not be loaded. Please try again.";

        target.replaceChildren(message);
    }

    // Animate the counter only when its quantity changes.
    animateCounter(counter, previousCount, nextCount) {
        if (previousCount === nextCount) return;

        counter.classList.remove("md-counter-pulse");

        // Restart the animation for consecutive updates.
        void counter.offsetWidth;

        counter.classList.add("md-counter-pulse");
    }

    // Display a notification without inserting unsafe HTML.
    notify(title, message, type = "success") {

        // Native dialogs appear above ordinary page elements.
        // Put the notification inside the active dialog when needed.
        const dialogs = document.querySelectorAll("dialog[open]");
        const host = dialogs[dialogs.length - 1] || document.body;

        let region = Array.from(host.children).find(
            element => element.classList.contains("md-toast-region")
        );

        if (!region) {
            region = document.createElement("div");
            region.className = "md-toast-region";
            host.appendChild(region);
        }

        const toast = document.createElement("div");

        toast.className = "md-toast";

        if (type === "error") {
            toast.classList.add("md-toast-error");
        }

        toast.setAttribute(
            "role",
            type === "error" ? "alert" : "status"
        );

        const icon = document.createElement("span");

        icon.className = "md-toast-icon";
        icon.textContent = type === "error" ? "!" : "✓";
        icon.setAttribute("aria-hidden", "true");

        const body = document.createElement("div");
        body.className = "md-toast-body";

        const heading = document.createElement("strong");
        heading.className = "md-toast-title";
        heading.textContent = title;

        const description = document.createElement("p");
        description.className = "md-toast-message";
        description.textContent = message;

        const close = document.createElement("button");

        close.type = "button";
        close.className = "md-toast-close";
        close.textContent = "×";
        close.setAttribute("aria-label", "Dismiss notification");

        let timer;

        close.addEventListener("click", () => {
            clearTimeout(timer);
            this.dismissToast(toast);
        });

        body.append(heading, description);
        toast.append(icon, body, close);
        region.appendChild(toast);

        // Limit the number of visible notifications.
        while (region.children.length > 3) {
            region.firstElementChild.remove();
        }

        // Successful notifications disappear automatically.
        // Errors remain visible until dismissed.
        if (type !== "error") {
            timer = setTimeout(() => {
                this.dismissToast(toast);
            }, 4500);
        }
    }

    // Animate a notification before removing it.
    dismissToast(toast) {
        if (!toast.isConnected) return;

        toast.classList.add("md-toast-leaving");

        setTimeout(() => {
            toast.remove();
        }, 220);
    }

    // Animate the current page after it finishes rendering.
    animatePage() {
        const main = document.getElementById("main");

        if (!main) return;

        main.classList.remove("md-page-enter");

        void main.offsetWidth;

        main.classList.add("md-page-enter");
    }
}

const storefrontMotion = new StorefrontMotion();

/* Decorative plum blossom petals. */
document.addEventListener("DOMContentLoaded", () => {

    // Prevent duplicate decorative layers.
    if (document.getElementById("md-atmosphere")) {
        return;
    }

    const atmosphere = document.createElement("div");

    atmosphere.id = "md-atmosphere";
    atmosphere.setAttribute("aria-hidden", "true");

    // Keep the petals near the outer edges.
    const positions = [1, 2, 3, 97, 98, 99];

    positions.forEach((position, index) => {

        const petal = document.createElement("span");

        petal.className = "md-atmosphere-petal";

        petal.style.setProperty(
            "--petal-left",
            position + "%"
        );

        petal.style.setProperty(
            "--petal-size",
            (9 + index % 4 * 2) + "px"
        );

        petal.style.setProperty(
            "--petal-duration",
            (15 + index * 2) + "s"
        );

        petal.style.setProperty(
            "--petal-delay",
            (-index * 4) + "s"
        );

        atmosphere.appendChild(petal);
    });

    document.body.appendChild(atmosphere);
});

