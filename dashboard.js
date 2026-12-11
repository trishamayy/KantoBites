
const SUPABASE_URL = "https://hmrhkacojocdntbgfinm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mVyRGeyBV1JosyGltzS88Q_3_ZtVyb7";

const client = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

const money = new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP"
});

const elements = {
    totalProducts: document.getElementById("totalProducts"),
    inventoryItems: document.getElementById("inventoryItems"),
    totalOrders: document.getElementById("totalOrders"),
    totalCustomers: document.getElementById("totalCustomers"),
    chart: document.querySelector(".chart-placeholder"),
    bestSellers: document.querySelector(".dashboard-grid .dashboard-panel:nth-child(2) .empty-state"),
    recentOrders: document.querySelector(".dashboard-grid .dashboard-panel:nth-child(3) .empty-state"),
    lowStock: document.querySelector(".dashboard-grid .dashboard-panel:nth-child(4) .empty-state"),
    message: document.getElementById("dashboardMessage"),
    logout: document.getElementById("logoutButton")
};

function showMessage(container, message) {
    if (container) container.textContent = message;
}

function addRow(container, title, description) {
    if (!container) return;

    const row = document.createElement("div");
    row.className = "dashboard-data-row";

    const heading = document.createElement("strong");
    heading.textContent = title;

    const detail = document.createElement("p");
    detail.textContent = description;

    row.append(heading, detail);
    container.appendChild(row);
}

async function getCount(table) {
    const { count, error } = await client
        .from(table)
        .select("*", { count: "exact", head: true });

    if (error) throw error;
    return count ?? 0;
}

async function loadCounters() {
    const counters = [
        ["product", elements.totalProducts],
        ["inventory", elements.inventoryItems],
        ["orders", elements.totalOrders],
        ["customer", elements.totalCustomers]
    ];

    for (const [table, element] of counters) {
        if (!element) continue;

        try {
            element.textContent = await getCount(table);
        } catch (error) {
            console.error(`Dashboard ${table} count:`, error);
            element.textContent = "Unavailable";
        }
    }
}

async function loadRecentOrders() {
    const container = elements.recentOrders;
    if (!container) return;

    try {
        const { data: orders, error } = await client
            .from("orders")
            .select("order_id, customer_id, order_date, order_status, total_amount")
            .order("order_date", { ascending: false })
            .limit(5);

        if (error) throw error;

        container.replaceChildren();

        if (!orders || orders.length === 0) {
            showMessage(container, "No recent orders to display.");
            return;
        }

        const customerIds = [...new Set(
            orders.map(order => order.customer_id).filter(Boolean)
        )];

        const { data: customers, error: customerError } = await client
            .from("customer")
            .select("customer_id, customer_name")
            .in("customer_id", customerIds);

        if (customerError) throw customerError;

        const customerMap = Object.fromEntries(
            (customers || []).map(customer => [
                customer.customer_id,
                customer.customer_name
            ])
        );

        orders.forEach(order => {
            const customer = customerMap[order.customer_id] || "Unknown Customer";
            const date = order.order_date
                ? new Date(order.order_date).toLocaleDateString("en-PH")
                : "Date unavailable";

            addRow(
                container,
                `Order #${order.order_id} — ${customer}`,
                `${order.order_status} | ${money.format(Number(order.total_amount || 0))} | ${date}`
            );
        });
    } catch (error) {
        console.error("Recent orders:", error);
        showMessage(container, "Unable to load recent orders.");
    }
}

async function loadLowStock() {
    const container = elements.lowStock;
    if (!container) return;

    try {
        const { data: inventory, error } = await client
            .from("inventory")
            .select("product_id, quantity_available, low_stock_level")
            .order("quantity_available");

        if (error) throw error;

        const lowStock = (inventory || []).filter(item =>
            Number(item.quantity_available) <= Number(item.low_stock_level)
        );

        container.replaceChildren();

        if (lowStock.length === 0) {
            showMessage(container, "No low-stock products.");
            return;
        }

        const ids = lowStock.map(item => item.product_id);

        const { data: products, error: productError } = await client
            .from("product")
            .select("product_id, product_name")
            .in("product_id", ids);

        if (productError) throw productError;

        const productMap = Object.fromEntries(
            (products || []).map(product => [
                product.product_id,
                product.product_name
            ])
        );

        lowStock.forEach(item => {
            addRow(
                container,
                productMap[item.product_id] || "Unknown Product",
                `Stock: ${item.quantity_available} | Low-stock level: ${item.low_stock_level}`
            );
        });
    } catch (error) {
        console.error("Low-stock alerts:", error);
        showMessage(container, "Unable to load stock alerts.");
    }
}

async function loadBestSellers() {
    const container = elements.bestSellers;
    if (!container) return;

    try {
        const { data: completedOrders, error } = await client
            .from("orders")
            .select("order_id")
            .eq("order_status", "Completed");

        if (error) throw error;

        const orderIds = (completedOrders || []).map(order => order.order_id);

        container.replaceChildren();

        if (orderIds.length === 0) {
            showMessage(container, "No completed product sales yet.");
            return;
        }

        const { data: details, error: detailsError } = await client
            .from("order_details")
            .select("product_id, quantity")
            .in("order_id", orderIds);

        if (detailsError) throw detailsError;

        const totals = {};

        (details || []).forEach(item => {
            totals[item.product_id] =
                (totals[item.product_id] || 0) + Number(item.quantity || 0);
        });

        const topProducts = Object.entries(totals)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);

        if (topProducts.length === 0) {
            showMessage(container, "No completed product sales yet.");
            return;
        }

        const productIds = topProducts.map(item => Number(item[0]));

        const { data: products, error: productError } = await client
            .from("product")
            .select("product_id, product_name")
            .in("product_id", productIds);

        if (productError) throw productError;

        const productMap = Object.fromEntries(
            (products || []).map(product => [
                product.product_id,
                product.product_name
            ])
        );

        topProducts.forEach(([id, quantity], index) => {
            addRow(
                container,
                `${index + 1}. ${productMap[id] || "Unknown Product"}`,
                `${quantity} pieces sold in completed orders`
            );
        });
    } catch (error) {
        console.error("Best-selling products:", error);
        showMessage(container, "Unable to load product sales data.");
    }
}

async function loadSalesOverview() {
    const container = elements.chart;
    if (!container) return;

    try {
        const { data: orders, error } = await client
            .from("orders")
            .select("total_amount")
            .eq("order_status", "Completed");

        if (error) throw error;

        const totalSales = (orders || []).reduce(
            (sum, order) => sum + Number(order.total_amount || 0),
            0
        );

        container.replaceChildren();

        const title = document.createElement("h3");
        title.textContent = money.format(totalSales);

        const description = document.createElement("p");
        description.textContent =
            `Total sales from ${(orders || []).length} completed orders`;

        container.append(title, description);
    } catch (error) {
        console.error("Sales overview:", error);
        showMessage(container, "Unable to load sales overview.");
    }
}

async function loadDashboard() {
    try {
        const { data, error } = await client.auth.getSession();

        if (error) throw error;

        if (!data.session) {
            window.location.href = "index.html";
            return;
        }

        showMessage(elements.message, "Your administrator session is active.");

        await loadCounters();

        await Promise.all([
            loadRecentOrders(),
            loadLowStock(),
            loadBestSellers(),
            loadSalesOverview()
        ]);

    } catch (error) {
        console.error("Dashboard loading error:", error);
        showMessage(
            elements.message,
            "Dashboard could not be loaded. Please sign in again."
        );
    }
}

if (elements.logout) {
    elements.logout.addEventListener("click", async () => {
        const { error } = await client.auth.signOut();

        if (error) {
            alert("Unable to sign out: " + error.message);
            return;
        }

        window.location.href = "index.html";
    });
}

loadDashboard();
