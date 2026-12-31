// Only render server data as text. Receipts are never written to browser storage.
function renderOrderHistory(data, detail) {
    const page = document.createElement("section");
    page.className = "md-history";
    const currency = new Intl.NumberFormat("en-US", {style:"currency", currency:"USD"});
    const money = value => currency.format(value);
    function add(parent, tag, value) {
        const node = document.createElement(tag);
        if (value !== undefined) node.textContent = value;
        parent.appendChild(node);
        return node;
    }
    function action(parent, label, go) {
        const button = add(parent, "button", label);
        button.type = "button";
        button.className = "md-primary";
        button.addEventListener("click", go);
    }
    const title = add(page, "h1", detail ? "Order #" + data.order.orderId : "My orders");
    title.tabIndex = -1;
    if (detail) {
        action(page, "← All orders", () => storeRouter.navigate("orders"));
    } else if (!data.length) {
        add(page, "p", "Your first order will appear here after checkout.");
        action(page, "Browse the collection", () => loadHome("", "", true));
    }
    for (const order of detail ? [data.order] : data) {
        const card = add(page, "article");
        const stamp = new Date(order.placedAt);
        add(card, "h2", detail ? "Receipt" : "Order #" + order.orderId);
        add(card, "p", stamp.toLocaleString("en-US", {dateStyle:"medium", timeStyle:"short"}) +
            " · " + order.itemCount + (order.itemCount === 1 ? " item" : " items"));
        if (detail) {
            for (const item of data.items) {
                const line = add(card, "div");
                line.className = "md-receipt-item";
                const image = add(line, "img");
                image.alt = ""; // Product name is already beside the image.
                image.width = image.height = 72;
                const fallback = "images/products/placeholder.svg";
                const file = item.imageUrl?.trim();
                if (file && !/[\\/]/.test(file) && file !== "." && file !== "..") {
                    image.onerror = () => {
                        image.onerror = null;
                        image.src = fallback;
                    };
                    image.src = "images/products/" + encodeURIComponent(file);
                } else {
                    image.src = fallback;
                }
                add(line, "span", item.name + " × " + item.quantity + " at " + money(item.unitPrice) +
                    (item.discount ? " − " + money(item.discount) : ""));
                add(line, "strong", money(item.lineTotal));
            }
            const shipping = add(card, "div");
            add(shipping, "span", "Shipping");
            add(shipping, "strong", money(order.shipping));
        }
        const footer = add(card, "div");
        add(footer, "strong", "Total " + money(order.total));
        if (!detail) action(footer, "View receipt", () => storeRouter.navigate("orders", {id:order.orderId}));
    }
    document.getElementById("main").replaceChildren(page);
    title.focus({preventScroll:true});
}
