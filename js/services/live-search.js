/* Mythic Drop — live product search */

class LiveSearch {
    results = [];
    activeIndex = -1;
    timer = null;
    version = 0;
    inventory = null;
    loadedAt = 0;
    pending = null;

    constructor() {
        // Delegated events also work when the login header is rebuilt.
        document.addEventListener("input", event => {
            if (event.target.id === "store-search") {
                this.schedule(event.target);
            }
        });

        document.addEventListener("focusin", event => {
            if (event.target.id === "store-search" &&
                event.target.value.trim().length >= 2) {
                this.schedule(event.target);
            }
        });

        document.addEventListener("keydown", event => {
            this.handleKeyboard(event);
        });

        document.addEventListener("click", event => {
            if (!event.target.closest(".md-search")) {
                this.close();
            }
        });

        document.addEventListener("submit", event => {
            if (event.target.matches(".md-search")) {
                this.close();
            }
        }, true);

        window.addEventListener("popstate", () => this.close());
        window.addEventListener("hashchange", () => this.close());
    }

    get input() {
        return document.getElementById("store-search");
    }

    get panel() {
        return document.getElementById("md-search-suggestions");
    }

    element(tag, className = "", text = "") {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = text;
        return element;
    }

    // Reuse a recent inventory snapshot instead of requesting
    // the entire inventory after every keystroke.
    async getInventory() {
        if (this.inventory &&
            Date.now() - this.loadedAt < 60000) {
            return this.inventory;
        }

        if (!this.pending) {
            this.pending = axios.get(config.baseUrl + "/products")
                .then(response => {
                    this.inventory = response.data;
                    this.loadedAt = Date.now();
                    return this.inventory;
                })
                .finally(() => {
                    this.pending = null;
                });
        }

        return this.pending;
    }

    schedule(input) {
        this.close();

        const term = input.value.trim();

        if (term.length < 2) return;

        const version = this.version;

        this.timer = setTimeout(() => {
            this.search(term, input, version);
        }, 180);
    }

    async search(term, input, version) {
        try {
            const products = await this.getInventory();

            // Ignore outdated responses and replaced header elements.
            if (version !== this.version ||
                input !== this.input ||
                input.value.trim() !== term ||
                document.activeElement !== input) {
                return;
            }

            const query = term.toLowerCase();

            const matches = products.filter(product =>
                [product.name,
                    product.description,
                    product.subCategory].some(value =>
                    String(value ?? "")
                        .toLowerCase()
                        .includes(query)
                )
            );

            // Prioritize products whose names match the search.
            matches.sort((a, b) => {
                const score = product => {
                    const name = product.name.toLowerCase();

                    if (name === query) return 0;
                    if (name.startsWith(query)) return 1;
                    if (name.includes(query)) return 2;

                    return 3;
                };

                return score(a) - score(b);
            });

            this.results = matches.slice(0, 6);
            this.render(input, term, matches.length);

        } catch (error) {
            if (version === this.version &&
                input === this.input &&
                document.activeElement === input) {
                this.results = [];
                this.render(input, term, 0, true);
            }
        }
    }

    render(input, term, total, failed = false) {
        this.panel?.remove();

        const panel = this.element(
            "div", "md-search-suggestions"
        );

        panel.id = "md-search-suggestions";

        const heading = this.element(
            "p", "md-suggestion-heading",
            "PRODUCT SUGGESTIONS"
        );

        panel.appendChild(heading);

        const list = this.element(
            "div", "md-suggestion-list"
        );

        list.id = "md-suggestion-list";
        list.setAttribute("role", "listbox");
        list.setAttribute("aria-label", "Product suggestions");

        this.results.forEach((product, index) => {
            const option = this.element(
                "div", "md-suggestion-option"
            );

            option.id = "md-suggestion-" + index;
            option.setAttribute("role", "option");
            option.setAttribute("aria-selected", "false");

            const image = this.element(
                "img", "md-suggestion-image"
            );

            image.alt = "";
            image.onerror = function () {
                this.onerror = null;
                this.src = "images/products/placeholder.svg";
            };

            image.src = "images/products/" + product.imageUrl;

            const details = this.element(
                "div", "md-suggestion-details"
            );

            details.append(
                this.element("strong", "", product.name),
                this.element(
                    "small", "",
                    product.subCategory || "Collectible"
                )
            );

            const price = this.element(
                "span", "md-suggestion-price",
                "$" + Number(product.price).toFixed(2)
            );

            option.append(image, details, price);

            // Keep keyboard focus in the search field.
            option.addEventListener("mousedown", event => {
                event.preventDefault();
            });

            option.addEventListener("click", () => {
                this.select(index);
            });

            list.appendChild(option);
        });

        panel.appendChild(list);

        if (this.results.length === 0) {
            panel.appendChild(this.element(
                "p", "md-suggestion-empty",
                failed
                    ? "Suggestions unavailable. Try regular search."
                    : "No matching products found."
            ));
        }

        const all = this.element(
            "button", "md-suggestion-all",
            failed
                ? "Search products →"
                : `View all ${total} results →`
        );

        all.type = "button";

        all.addEventListener("click", () => {
            this.submit(term);
        });

        panel.appendChild(all);

        input.closest(".md-search").appendChild(panel);

        input.setAttribute("role", "combobox");
        input.setAttribute("aria-autocomplete", "list");
        input.setAttribute("aria-controls", list.id);
        input.setAttribute("aria-expanded", "true");
        input.setAttribute("autocomplete", "off");

        this.activeIndex = -1;
    }

    highlight(index) {
        this.activeIndex = index;

        this.panel?.querySelectorAll(
            ".md-suggestion-option"
        ).forEach((option, i) => {
            const selected = i === index;

            option.classList.toggle("active", selected);
            option.setAttribute("aria-selected", selected);
        });

        const active = document.getElementById(
            "md-suggestion-" + index
        );

        if (active) {
            this.input.setAttribute(
                "aria-activedescendant", active.id
            );

            active.scrollIntoView({block: "nearest"});
        }
    }

    select(index) {
        const product = this.results[index];

        if (product) {
            this.submit(product.name);
        }
    }

    submit(term) {
        this.close();

        // Preserve the existing router and browser history.
        loadHome("", term, true);
    }

    close() {
        clearTimeout(this.timer);
        ++this.version;

        this.panel?.remove();
        this.results = [];
        this.activeIndex = -1;

        this.input?.setAttribute("aria-expanded", "false");
        this.input?.removeAttribute("aria-activedescendant");
    }

    handleKeyboard(event) {
        const input = this.input;

        if (!input || event.isComposing) return;

        // Do not interrupt checkout, login or shopping bag dialogs.
        if (document.querySelector("dialog[open]") ||
            document.querySelector(".modal.show")) {
            return;
        }

        if ((event.ctrlKey || event.metaKey) &&
            event.key.toLowerCase() === "k") {

            event.preventDefault();
            input.focus();
            input.select();
            return;
        }

        if (event.target !== input) return;

        if (event.key === "Escape") {
            event.preventDefault();
            this.close();
            return;
        }

        if (!this.panel || !this.results.length) return;

        if (event.key === "ArrowDown") {
            event.preventDefault();

            this.highlight(
                (this.activeIndex + 1) % this.results.length
            );
        }

        if (event.key === "ArrowUp") {
            event.preventDefault();

            this.highlight(
                this.activeIndex <= 0
                    ? this.results.length - 1
                    : this.activeIndex - 1
            );
        }

        if (event.key === "Enter" && this.activeIndex >= 0) {
            event.preventDefault();
            this.select(this.activeIndex);
        }
    }
}

const liveSearch = new LiveSearch();
