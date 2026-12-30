/* Mythic Drop — animated adult nine-tailed spirit companion.
   This service is presentation-only. It never creates or changes an order. */
class SpiritPet {
    constructor() {
        this.hidden = this.read("md-spirit-hidden", false);
        this.sound = this.read("md-spirit-sound", false);
        this.motion = this.read("md-spirit-motion", true);
        this.media = window.matchMedia("(prefers-reduced-motion: reduce)");
        this.main = document.getElementById("main");
        this.scene = "";
        this.state = "idle";
        this.position = 0;
        this.reactionTimer = null;
        this.idleTimer = null;
        this.patrolTimer = null;
        this.walkTimer = null;
        this.mountFrame = null;
        this.create();
        this.connectShoppingEvents();

        // The same companion is moved, not duplicated, when a page is rendered.
        this.observer = new MutationObserver(() => this.queueMount());
        this.observer.observe(this.main, { childList: true, subtree: true });
        if (shoppingBagDrawer?.dialog) {
            this.observer.observe(shoppingBagDrawer.dialog, {
                childList: true, subtree: true, attributes: true,
                attributeFilter: ["open"]
            });
            shoppingBagDrawer.dialog.addEventListener("close", () => this.queueMount());
        }
        this.media.addEventListener("change", () => this.applySettings());
        document.addEventListener("visibilitychange", () => {
            if (document.hidden) this.stopTimers();
            else if (this.root.isConnected) this.beginIdle();
        });
        this.mount();
    }

    read(key, fallback) {
        try {
            const value = localStorage.getItem(key);
            return value === null ? fallback : value === "true";
        } catch (_) { return fallback; }
    }

    write(key, value) {
        try { localStorage.setItem(key, String(value)); } catch (_) {}
    }

    element(tag, className, content = "") {
        const el = document.createElement(tag);
        el.className = className;
        el.textContent = content;
        return el;
    }

    button(label, handler) {
        const button = this.element("button", "md-spirit-control", label);
        button.type = "button";
        button.addEventListener("click", handler);
        return button;
    }

    create() {
        this.root = this.element("section", "md-spirit-pet-panel");
        this.root.id = "md-spirit-companion";
        this.root.setAttribute("aria-label", "Spirit fox companion");

        this.stage = this.element("div", "md-spirit-stage");
        this.fox = this.button("", () => this.pet());
        this.fox.className = "md-spirit-fox-button";
        this.fox.setAttribute("aria-label", "Pet your nine-tailed spirit fox");

        this.art = this.element("span", "md-spirit-art");
        this.art.setAttribute("aria-hidden", "true");
        this.fox.append(this.art);
        this.stage.append(this.fox);

        this.details = this.element("div", "md-spirit-details");
        this.title = this.element("h3", "md-spirit-title", "Spirit Companion");
        this.message = this.element("p", "md-spirit-message", "May fortune guide your journey.");
        this.details.append(this.title, this.message);

        this.controls = this.element("div", "md-spirit-controls");
        this.soundButton = this.button("", () => {
            this.sound = !this.sound;
            this.write("md-spirit-sound", this.sound);
            this.applySettings();
            if (this.sound && !this.hidden) this.playBell();
        });
        this.motionButton = this.button("", () => {
            this.motion = !this.motion;
            this.write("md-spirit-motion", this.motion);
            this.applySettings();
        });
        this.hideButton = this.button("", () => {
            this.hidden = !this.hidden;
            this.write("md-spirit-hidden", this.hidden);
            this.applySettings();
            if (!this.hidden) this.beginIdle();
        });
        this.controls.append(this.soundButton, this.motionButton, this.hideButton);
        this.details.append(this.controls);
        this.root.append(this.stage, this.details);

        // A curious fox looks at the visitor. It only follows within its own
        // small stage, never across links, forms, or product controls.
        this.fox.addEventListener("pointerenter", event => {
            if (event.pointerType !== "touch" && !["happy","celebrate","walking"].includes(this.state)) {
                this.react("curious", "The spirit senses your presence.", 2400);
            }
        });
        this.stage.addEventListener("pointermove", event => {
            if (event.pointerType !== "mouse" || !this.canMove() ||
                this.state !== "idle" || this.scene !== "catalog") return;
            const rect = this.stage.getBoundingClientRect();
            const next = event.clientX - rect.left > rect.width / 2 ? 1 : 0;
            if (next !== this.position) this.walk(next);
        });
        this.applySettings();
    }

    queueMount() {
        if (this.mountFrame !== null) return;
        this.mountFrame = requestAnimationFrame(() => {
            this.mountFrame = null;
            this.mount();
        });
    }

    findDestination() {
        const dialog = shoppingBagDrawer?.dialog;
        const drawer = dialog?.open && dialog.querySelector(".md-drawer-panel");
        if (drawer) {
            return { scene: "drawer", parent: drawer, before: drawer.querySelector(".md-drawer-items") };
        }

        const category = this.main.querySelector("#category-select");
        const filters = category?.closest(".filter-box");
        if (filters && this.main.querySelector("#content.content")) {
            let sidebar = filters.closest(".md-spirit-sidebar");
            if (!sidebar) {
                sidebar = this.element("aside", "md-spirit-sidebar");
                filters.before(sidebar);
                sidebar.append(filters);
            }
            return { scene: "catalog", parent: sidebar, before: null };
        }

        const confirmation = this.main.querySelector(".md-order-confirmation");
        if (confirmation) {
            return { scene: "confirmation", parent: confirmation,
                before: confirmation.querySelector(".md-bag-primary") };
        }
        const bag = this.main.querySelector("#md-shopping-bag");
        if (bag) return { scene: "bag", parent: bag, before: bag.querySelector(".md-bag-layout, .md-bag-empty") };
        const checkout = this.main.querySelector("#md-checkout");
        if (checkout) return { scene: "checkout", parent: checkout, before: checkout.querySelector(".md-checkout-layout") };
        const profile = this.main.querySelector("#content.content-form");
        if (profile && profile.querySelector("#firstName")) {
            const heading = profile.querySelector("h1");
            return { scene: "profile", parent: profile, before: heading?.nextElementSibling || null };
        }
        return null; // Do not mount on loading/error screens.
    }

    mount() {
        const destination = this.findDestination();
        if (!destination) {
            if (this.root.isConnected) this.root.remove();
            this.stopTimers();
            return;
        }

        // No DOM writes on an ordinary catalog or companion update.
        if (this.root.parentElement === destination.parent &&
            this.scene === destination.scene) return;

        const priorScene = this.scene;
        const isNewScene = priorScene !== destination.scene;
        this.scene = destination.scene;
        this.root.dataset.scene = this.scene;
        destination.parent.insertBefore(this.root, destination.before);
        this.setPosition(0);
        if (!this.hidden && isNewScene) {
            this.beginIdle();
            // Walk in place while entering a new location; no layout overlap.
            if (priorScene && this.canMove() && this.scene !== "drawer") this.walk(1);
        } else if (!this.hidden && !this.idleTimer) {
            this.beginIdle();
        }
    }

    canMove() {
        return !this.hidden && this.motion && !this.media.matches && !document.hidden;
    }

    applySettings() {
        this.root.dataset.hidden = String(this.hidden);
        this.root.dataset.motion = String(this.motion && !this.media.matches);
        this.stage.hidden = this.hidden;
        this.title.hidden = this.hidden;
        this.message.hidden = this.hidden;
        this.soundButton.hidden = this.hidden;
        this.motionButton.hidden = this.hidden;
        this.soundButton.textContent = this.sound ? "Sound on" : "Sound off";
        this.soundButton.setAttribute("aria-pressed", String(this.sound));
        this.motionButton.textContent = this.media.matches ? "Reduced motion" : (this.motion ? "Motion on" : "Motion off");
        this.motionButton.disabled = this.media.matches;
        this.motionButton.setAttribute("aria-pressed", String(this.motion && !this.media.matches));
        this.hideButton.textContent = this.hidden ? "Show spirit" : "Hide spirit";
        this.hideButton.setAttribute("aria-expanded", String(!this.hidden));
        if (!this.canMove()) {
            clearTimeout(this.walkTimer);
            clearTimeout(this.patrolTimer);
            this.walkTimer = this.patrolTimer = null;
            if (this.state === "walking") this.setState("idle", "May fortune guide your journey.");
            this.setPosition(0);
        } else if (!this.patrolTimer && this.root.isConnected) {
            this.schedulePatrol();
        }
        if (this.hidden) this.stopTimers();
    }

    setState(state, message) {
        this.state = state;
        this.root.dataset.state = state;
        if (message) this.message.textContent = message;
    }

    setPosition(position) {
        this.position = position;
        this.root.dataset.position = String(position);
    }

    stopTimers() {
        for (const key of ["reactionTimer", "idleTimer", "patrolTimer", "walkTimer"]) {
            clearTimeout(this[key]);
            this[key] = null;
        }
    }

    beginIdle() {
        this.stopTimers();
        if (this.hidden || document.hidden || !this.root.isConnected) return;
        this.setState("idle", "May fortune guide your journey.");
        // After inactivity, the fox settles into its own curled sleeping pose.
        this.idleTimer = setTimeout(() => {
            this.idleTimer = null;
            clearTimeout(this.walkTimer);
            clearTimeout(this.patrolTimer);
            this.walkTimer = this.patrolTimer = null;
            this.setState("sleeping", "Resting in the mountain mist.");
        }, 20000);
        this.schedulePatrol();
    }

    schedulePatrol() {
        clearTimeout(this.patrolTimer);
        if (!this.canMove() || this.scene !== "catalog") return;
        this.patrolTimer = setTimeout(() => {
            this.patrolTimer = null;
            if (this.state === "idle" && this.root.isConnected) this.walk(1 - this.position);
        }, 9000);
    }

    walk(position) {
        if (!this.canMove() || !this.root.isConnected || this.state !== "idle") return;
        clearTimeout(this.walkTimer);
        this.root.dataset.direction = position === 1 ? "right" : "left";
        this.setState("walking", "Exploring the mist.");
        this.setPosition(position);
        this.walkTimer = setTimeout(() => {
            this.walkTimer = null;
            if (this.state === "walking") this.setState("idle", "May fortune guide your journey.");
        }, 1100);
    }

    react(state, message, duration = 3200) {
        if (this.hidden || !this.root.isConnected) return;
        this.stopTimers();
        this.setState(state, message);
        this.reactionTimer = setTimeout(() => this.beginIdle(), duration);
    }

    pet() {
        this.react("happy", "Your spirit companion is pleased.");
        this.particles();
        this.playBell();
    }

    celebrate(message) {
        this.mount();
        if (this.hidden || !this.root.isConnected) return;
        this.react("celebrate", message, 4600);
        this.particles();
        this.playBell();
    }

    particles() {
        if (!this.canMove()) return;
        this.stage.querySelectorAll(".md-spirit-spark").forEach(node => node.remove());
        for (let i = 0; i < 8; i++) {
            const spark = this.element("span", "md-spirit-spark", "✦");
            spark.setAttribute("aria-hidden", "true");
            spark.style.setProperty("--spark-x", Math.round(Math.cos(i * Math.PI / 4) * 48) + "px");
            spark.style.setProperty("--spark-y", Math.round(Math.sin(i * Math.PI / 4) * 32) + "px");
            spark.style.setProperty("--spark-color", i % 2 ? "var(--md-gold)" : "var(--md-red)");
            this.stage.append(spark);
            setTimeout(() => spark.remove(), 900);
        }
    }

    async playBell() {
        if (!this.sound || this.hidden) return;
        try {
            const Context = window.AudioContext || window.webkitAudioContext;
            if (!Context) return;
            this.audio ||= new Context();
            if (this.audio.state === "suspended") await this.audio.resume();
            if (!this.sound || this.hidden || this.audio.state !== "running") return;
            const tone = this.audio.createOscillator();
            const gain = this.audio.createGain();
            const now = this.audio.currentTime;
            tone.type = "sine";
            tone.frequency.value = 880;
            gain.gain.setValueAtTime(.045, now);
            gain.gain.exponentialRampToValueAtTime(.001, now + .6);
            tone.connect(gain);
            gain.connect(this.audio.destination);
            tone.start(now);
            tone.stop(now + .6);
            tone.onended = () => { tone.disconnect(); gain.disconnect(); };
        } catch (_) { /* Sound must never interrupt shopping. */ }
    }

    connectShoppingEvents() {
        // The drawer already checks successful additions. Wrap that existing
        // method without replacing its behavior or performing a second request.
        const add = cartService.addToCart.bind(cartService);
        cartService.addToCart = async (...args) => {
            const token = userService.getCurrentUser().token;
            const before = cartService.getItemCount();
            const wasBusy = cartService.busy;
            const result = await add(...args);
            if (!wasBusy && token && token === userService.getCurrentUser().token &&
                    cartService.getItemCount() > before) {
                this.celebrate("A new treasure joins your collection.");
            }
            return result;
        };

        // Celebrate a newly confirmed order only, not receipt refresh/history.
        const confirm = storeRouter.confirmOrder.bind(storeRouter);
        storeRouter.confirmOrder = async (...args) => {
            const result = await confirm(...args);
            if (this.main.querySelector(".md-order-confirmation") &&
                    storeRouter.getRoute().page === "confirmation") {
                this.celebrate("Your journey is sealed. Fortune follows you.");
            }
            return result;
        };
    }
}

let spiritPet;
document.addEventListener("DOMContentLoaded", () => {
    spiritPet = new SpiritPet();
});
