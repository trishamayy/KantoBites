
const SUPABASE_URL = "https://hmrhkacojocdntbgfinm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mVyRGeyBV1JosyGltzS88Q_3_ZtVyb7";

const client = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

const reportMessage = document.getElementById("reportMessage");

function formatCurrency(amount) {
    return Number(amount || 0).toLocaleString("en-PH", {
        style: "currency",
        currency: "PHP"
    });
}

function showMessage(message, isError = false) {
    reportMessage.textContent = message;
    reportMessage.style.color = isError ? "#dc2626" : "#68776e";
}

async function checkSession() {
    const { data, error } = await client.auth.getSession();

    if (error || !data.session) {
        window.location.href = "index.html";
        return false;
    }

    return true;
}

function createLink(text, url) {
    const link = document.createElement("a");
    link.className = "report-link";
    link.href = url;
    link.textContent = text;
    return link;
}

async function loadReports() {
    showMessage("Loading reports...");

    try {
        const [
            ordersResult,
            customersResult,
            productsResult,
            inventoryResult,
            detailsResult,
            paymentsResult
        ] = await Promise.all([
            client.from("orders").select(
                "order_id, order_status, total_amount"
            ),
            client.from("customer").select("customer_id"),
            client.from("product").select("product_id, product_name"),
            client.from("inventory").select(
                "product_id, quantity_available, low_stock_level"
            ),
            client.from("order_details").select(
                "order_id, product_id, quantity, subtotal"
            ),
            client.from("payment").select(
                "order_id, amount_paid, payment_status"
            )
        ]);

        const results = [
            ordersResult,
            customersResult,
            productsResult,
            inventoryResult,
            detailsResult,
            paymentsResult
        ];

        const failed = results.find(result => result.error);

        if (failed) {
            throw failed.error;
        }

        const orders = ordersResult.data || [];
        const customers = customersResult.data || [];
        const products = productsResult.data || [];
        const inventory = inventoryResult.data || [];
        const details = detailsResult.data || [];
        const payments = paymentsResult.data || [];

        // Completed order sales
        const completed = orders.filter(
            order => order.order_status === "Completed"
        );

        const totalSales = completed.reduce(
            (sum, order) => sum + Number(order.total_amount || 0),
            0
        );

        document.getElementById("totalSales").textContent =
            formatCurrency(totalSales);

        document.getElementById("completedOrders").textContent =
            completed.length;

        // Payments recorded: Paid and Partially Paid records
        const validPayments = payments.filter(payment =>
            ["Paid", "Partially Paid"].includes(payment.payment_status)
        );

        const paymentsRecorded = validPayments.reduce(
            (sum, payment) => sum + Number(payment.amount_paid || 0),
            0
        );

        document.getElementById("paymentsRecorded").textContent =
            formatCurrency(paymentsRecorded);

        // Outstanding balance: cancelled orders are excluded
        const activeOrders = orders.filter(
            order => order.order_status !== "Cancelled"
        );

        const outstandingBalance = activeOrders.reduce((total, order) => {
            const orderPayments = validPayments
                .filter(payment =>
                    Number(payment.order_id) === Number(order.order_id)
                )
                .reduce(
                    (sum, payment) => sum + Number(payment.amount_paid || 0),
                    0
                );

            const balance = Math.max(
                0,
                Number(order.total_amount || 0) - orderPayments
            );

            return total + balance;
        }, 0);

        document.getElementById("outstandingBalance").textContent =
            formatCurrency(outstandingBalance);

        // Customer and product counts
        document.getElementById("totalCustomers").textContent =
            customers.length;

        document.getElementById("totalProducts").textContent =
            products.length;

        // Inventory summary
        const totalUnits = inventory.reduce(
            (sum, item) => sum + Number(item.quantity_available || 0),
            0
        );

        const lowStock = inventory.filter(
            item => Number(item.quantity_available || 0) <=
                    Number(item.low_stock_level || 0)
        );

        document.getElementById("totalInventory").textContent = totalUnits;

        document.getElementById("lowStockProducts").textContent =
            lowStock.length;

        // Order status summary with clickable status links
        const statuses = [
            "Pending",
            "Confirmed",
            "Preparing",
            "Ready for Pickup",
            "Out for Delivery",
            "Completed",
            "Cancelled"
        ];

        const statusBody = document.getElementById("orderStatusBody");
        statusBody.innerHTML = "";

        statuses.forEach(status => {
            const count = orders.filter(
                order => order.order_status === status
            ).length;

            const row = document.createElement("tr");
            const statusCell = document.createElement("td");
            const countCell = document.createElement("td");

            statusCell.appendChild(
                createLink(
                    status,
                    "orders.html?status=" + encodeURIComponent(status)
                )
            );

            countCell.textContent = count;

            row.append(statusCell, countCell);
            statusBody.appendChild(row);
        });

        // Product sales performance: completed orders only
        const productSales = {};

        products.forEach(product => {
            productSales[product.product_id] = {
                id: product.product_id,
                name: product.product_name,
                quantity: 0,
                sales: 0
            };
        });

        details.forEach(detail => {
            const order = orders.find(
                item => Number(item.order_id) === Number(detail.order_id)
            );

            if (!order || order.order_status !== "Completed") return;

            const product = productSales[detail.product_id];

            if (product) {
                product.quantity += Number(detail.quantity || 0);
                product.sales += Number(detail.subtotal || 0);
            }
        });

        const productSalesBody =
            document.getElementById("productSalesBody");

        productSalesBody.innerHTML = "";

        const sortedProductSales = Object.values(productSales)
            .sort((a, b) => b.quantity - a.quantity);

        if (sortedProductSales.length === 0) {
            productSalesBody.innerHTML =
                '<tr><td colspan="3">No product records found.</td></tr>';
        } else {
            sortedProductSales.forEach(product => {
                const row = document.createElement("tr");

                const nameCell = document.createElement("td");
                const quantityCell = document.createElement("td");
                const salesCell = document.createElement("td");

                nameCell.appendChild(
                    createLink(
                        product.name,
                        "products.html?product_id=" +
                        encodeURIComponent(product.id)
                    )
                );

                quantityCell.textContent = product.quantity;
                salesCell.textContent = formatCurrency(product.sales);

                row.append(nameCell, quantityCell, salesCell);
                productSalesBody.appendChild(row);
            });
        }

        // Inventory records with product links
        const inventoryBody = document.getElementById("inventoryBody");
        inventoryBody.innerHTML = "";

        if (inventory.length === 0) {
            inventoryBody.innerHTML =
                '<tr><td colspan="4">No inventory records found.</td></tr>';
        } else {
            inventory.forEach(item => {
                const product = products.find(
                    p => Number(p.product_id) === Number(item.product_id)
                );

                const quantity = Number(item.quantity_available || 0);
                const lowLevel = Number(item.low_stock_level || 0);

                let stockStatus = "Available";

                if (quantity <= 0) {
                    stockStatus = "Sold Out";
                } else if (quantity <= lowLevel) {
                    stockStatus = "Limited";
                }

                const row = document.createElement("tr");

                const productCell = document.createElement("td");
                const quantityCell = document.createElement("td");
                const lowLevelCell = document.createElement("td");
                const statusCell = document.createElement("td");

                const productName = product
                    ? product.product_name
                    : "Unknown Product";

                if (product) {
                    productCell.appendChild(
                        createLink(
                            productName,
                            "inventory.html?product_id=" +
                            encodeURIComponent(item.product_id)
                        )
                    );
                } else {
                    productCell.textContent = productName;
                }

                quantityCell.textContent = quantity;
                lowLevelCell.textContent = lowLevel;
                statusCell.textContent = stockStatus;

                row.append(
                    productCell,
                    quantityCell,
                    lowLevelCell,
                    statusCell
                );

                inventoryBody.appendChild(row);
            });
        }

        showMessage("Reports loaded successfully.");

    } catch (error) {
        console.error("Reports loading error:", error.message);
        showMessage("Unable to load reports: " + error.message, true);
    }
}

// Sign Out
document.getElementById("logoutButton").addEventListener(
    "click",
    async () => {
        const { error } = await client.auth.signOut();

        if (error) {
            showMessage("Sign out failed: " + error.message, true);
            return;
        }

        window.location.href = "index.html";
    }
);

// Refresh Reports
document.getElementById("refreshReports").addEventListener(
    "click",
    loadReports
);

async function initializeReports() {
    const authenticated = await checkSession();

    if (!authenticated) return;

    await loadReports();
}

initializeReports();
