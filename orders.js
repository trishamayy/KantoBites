
const SUPABASE_URL = "https://hmrhkacojocdntbgfinm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mVyRGeyBV1JosyGltzS88Q_3_ZtVyb7";

const client = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const customerSelect = document.getElementById("customer");
const productSelect = document.getElementById("product");
const orderForm = document.getElementById("orderForm");
const message = document.getElementById("message");
const ordersTable = document.getElementById("ordersTable");

const validStatuses = [
    "Pending",
    "Confirmed",
    "Preparing",
    "Ready for Pickup",
    "Out for Delivery",
    "Completed",
    "Cancelled"
];

const requestedStatus = new URLSearchParams(window.location.search).get("status");
const activeStatusFilter = validStatuses.includes(requestedStatus)
    ? requestedStatus
    : null;

/* ACTIONS FOR EACH ORDER STATUS */
function getAllowedActions(status) {
    const actions = {
        "Pending": [
            { label: "Confirm Order", value: "Confirmed" },
            { label: "Cancel Order", value: "Cancelled" }
        ],
        "Confirmed": [
            { label: "Start Preparing", value: "Preparing" },
            { label: "Cancel Order", value: "Cancelled" }
        ],
        "Preparing": [
            { label: "Mark as Ready for Pickup", value: "Ready for Pickup" },
            { label: "Mark as Out for Delivery", value: "Out for Delivery" },
            { label: "Cancel Order", value: "Cancelled" }
        ],
        "Ready for Pickup": [
            { label: "Mark as Completed", value: "Completed" }
        ],
        "Out for Delivery": [
            { label: "Mark as Completed", value: "Completed" }
        ],
        "Completed": [],
        "Cancelled": []
    };

    return actions[status] || [];
}

/* ACTION COLUMN LAYOUT */
function applyOrdersTableStyles() {
    if (document.getElementById("ordersActionStyles")) return;

    const style = document.createElement("style");
    style.id = "ordersActionStyles";

    style.textContent = `
        .orders-table-wrap {
            width: 100%;
            max-width: 100%;
            overflow-x: auto;
        }

        .orders-table-wrap table {
            width: 100% !important;
            min-width: 1050px !important;
            table-layout: fixed !important;
        }

        .orders-table-wrap th:nth-child(1),
        .orders-table-wrap td:nth-child(1) {
            width: 7% !important;
        }

        .orders-table-wrap th:nth-child(2),
        .orders-table-wrap td:nth-child(2) {
            width: 15% !important;
        }

        .orders-table-wrap th:nth-child(3),
        .orders-table-wrap td:nth-child(3) {
            width: 13% !important;
        }

        .orders-table-wrap th:nth-child(4),
        .orders-table-wrap td:nth-child(4) {
            width: 14% !important;
        }

        .orders-table-wrap th:nth-child(5),
        .orders-table-wrap td:nth-child(5) {
            width: 10% !important;
        }

        .orders-table-wrap th:nth-child(6),
        .orders-table-wrap td:nth-child(6) {
            width: 9% !important;
        }

        .orders-table-wrap th:nth-child(7),
        .orders-table-wrap td:nth-child(7) {
            width: 32% !important;
        }

        #ordersTable td:last-child {
            min-width: 245px !important;
            white-space: normal !important;
            padding: 12px 10px !important;
        }

        .order-action-controls {
            display: flex;
            align-items: center;
            gap: 7px;
            width: 100%;
            min-width: 0;
        }

        #ordersTable select.status-select {
            flex: 1 1 auto !important;
            width: 1px !important;
            min-width: 0 !important;
            max-width: none !important;
            height: 39px !important;
            margin: 0 !important;
            padding: 6px 7px !important;
            font-size: 11px !important;
        }

        #ordersTable .update-status-button,
        #ordersTable .view-details-button {
            flex: 0 0 auto;
            min-width: 72px;
            min-height: 39px;
            margin: 0;
            padding: 8px 9px;
            border: 1px solid #A93622;
            border-radius: 8px;
            background: #A93622;
            color: #ffffff;
            font-family: inherit;
            font-size: 11px;
            font-weight: 700;
            cursor: pointer;
        }

        #ordersTable .update-status-button:hover,
        #ordersTable .view-details-button:hover {
            background: #8F2D20;
            border-color: #8F2D20;
        }

        #ordersTable .update-status-button:disabled {
            opacity: .55;
            cursor: not-allowed;
        }

        #ordersTable .view-details-button {
            min-width: 110px;
        }

        .order-details-overlay {
            position: fixed;
            inset: 0;
            z-index: 9999;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: rgba(30, 25, 22, .55);
        }

        .order-details-modal {
            width: 100%;
            max-width: 520px;
            max-height: 85vh;
            overflow-y: auto;
            padding: 25px;
            border-radius: 14px;
            background: #ffffff;
            box-shadow: 0 15px 45px rgba(0,0,0,.18);
        }

        .order-details-modal h2 {
            margin: 0 0 18px;
            color: #33251E;
            font-size: 20px;
        }

        .order-details-modal p {
            margin: 9px 0;
            color: #51463E;
            font-size: 13px;
            line-height: 1.5;
        }

        .order-details-modal table {
            width: 100%;
            min-width: 0 !important;
            margin-top: 18px;
            border-collapse: collapse;
            table-layout: auto !important;
        }

        .order-details-modal th,
        .order-details-modal td {
            padding: 10px 7px;
            border-bottom: 1px solid #E8E3DC;
            text-align: left;
            font-size: 12px;
        }

        .order-details-modal th {
            background: #FBE9DF;
            color: #33251E;
        }

        .order-details-close {
            display: block;
            margin: 20px 0 0 auto;
            padding: 10px 20px;
            border: 0;
            border-radius: 8px;
            background: #A93622;
            color: #ffffff;
            font-weight: 700;
            cursor: pointer;
        }

        @media (max-width: 700px) {
            .order-action-controls {
                min-width: 245px;
            }
        }
    `;

    document.head.appendChild(style);
}

/* MESSAGE */
function showMessage(text, isError = false) {
    message.textContent = text;
    message.style.color = isError ? "#C0392B" : "#174D3A";
}

/* HTML SAFETY */
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

/* CHECK LOGIN */
async function checkSession() {
    const { data, error } = await client.auth.getSession();

    if (error || !data.session) {
        window.location.href = "index.html";
        return false;
    }

    return true;
}

/* LOAD CUSTOMERS */
async function loadCustomers() {
    const { data, error } = await client
        .from("customer")
        .select("customer_id, customer_name, customer_type_id")
        .order("customer_name");

    if (error) {
        showMessage("Unable to load customers: " + error.message, true);
        return;
    }

    customerSelect.innerHTML = '<option value="">Select customer</option>';

    (data || []).forEach(customer => {
        const option = document.createElement("option");
        option.value = customer.customer_id;
        option.textContent = customer.customer_name;
        option.dataset.type = customer.customer_type_id;
        customerSelect.appendChild(option);
    });
}

/* LOAD PRODUCTS */
async function loadProducts() {
    const { data, error } = await client
        .from("product")
        .select("product_id, product_name, retail_price, bulk_price, availability_status")
        .order("product_name");

    if (error) {
        showMessage("Unable to load products: " + error.message, true);
        return;
    }

    productSelect.innerHTML = '<option value="">Select product</option>';

    (data || [])
        .filter(product => product.availability_status !== "Sold Out")
        .forEach(product => {
            const option = document.createElement("option");
            option.value = product.product_id;
            option.textContent = product.product_name;
            option.dataset.retail = product.retail_price ?? "";
            option.dataset.bulk = product.bulk_price ?? "";
            productSelect.appendChild(option);
        });
}

/* LOAD ORDERS */
async function loadOrders() {
    ordersTable.innerHTML = '<tr><td colspan="7">Loading orders...</td></tr>';

    let query = client
        .from("orders")
        .select(`
            order_id,
            order_date,
            order_status,
            total_amount,
            payment_method,
            customer(customer_name)
        `)
        .order("order_id", { ascending: false });

    if (activeStatusFilter) {
        query = query.eq("order_status", activeStatusFilter);
    }

    const { data, error } = await query;

    if (error) {
        ordersTable.innerHTML =
            '<tr><td colspan="7">Unable to load orders.</td></tr>';
        showMessage("Unable to load orders: " + error.message, true);
        return;
    }

    if (!data || data.length === 0) {
        ordersTable.innerHTML =
            '<tr><td colspan="7">No matching orders found.</td></tr>';
        return;
    }

    ordersTable.innerHTML = data.map(order => {
        const customerName = order.customer?.customer_name || "Unknown";

        const date = order.order_date
            ? new Date(order.order_date).toLocaleString()
            : "—";

        const paymentMethod = order.payment_method || "Not recorded";
        const currentStatus = order.order_status || "Pending";
        const allowedActions = getAllowedActions(currentStatus);

        let actionHTML;

        if (allowedActions.length > 0) {
            const options = allowedActions.map(action => `
                <option value="${escapeHTML(action.value)}">
                    ${escapeHTML(action.label)}
                </option>
            `).join("");

            actionHTML = `
                <div class="order-action-controls">
                    <select
                        class="status-select"
                        data-order-id="${escapeHTML(order.order_id)}"
                        data-current-status="${escapeHTML(currentStatus)}"
                    >
                        <option value="">Choose action</option>
                        ${options}
                    </select>

                    <button
                        type="button"
                        class="update-status-button"
                        data-order-id="${escapeHTML(order.order_id)}"
                    >
                        Apply
                    </button>
                </div>
            `;
        } else {
            actionHTML = `
                <button
                    type="button"
                    class="view-details-button"
                    data-order-id="${escapeHTML(order.order_id)}"
                >
                    View Details
                </button>
            `;
        }

        return `
            <tr>
                <td>${escapeHTML(order.order_id)}</td>
                <td>${escapeHTML(customerName)}</td>
                <td>${escapeHTML(date)}</td>
                <td>
                    <span class="payment-method">
                        ${escapeHTML(paymentMethod)}
                    </span>
                </td>
                <td>${escapeHTML(currentStatus)}</td>
                <td>₱${Number(order.total_amount || 0).toFixed(2)}</td>
                <td>${actionHTML}</td>
            </tr>
        `;
    }).join("");
}

/* FILTER NOTICE */
function showFilterNotice() {
    let notice = document.getElementById("orderFilterNotice");

    if (!notice) {
        notice = document.createElement("p");
        notice.id = "orderFilterNotice";
        notice.style.margin = "10px 0";
        notice.style.padding = "12px";
        notice.style.background = "#eaf5ed";
        notice.style.borderRadius = "6px";
        notice.style.color = "#174D3A";

        ordersTable.closest("table").parentElement.before(notice);
    }

    if (activeStatusFilter) {
        notice.innerHTML = `
            Showing orders with status:
            <strong>${escapeHTML(activeStatusFilter)}</strong>
            &nbsp; <a href="orders.html">View all orders</a>
        `;
    } else {
        notice.textContent = "Showing all orders.";
    }
}

/* UPDATE ORDER STATUS */
async function updateOrderStatus(orderId, currentStatus, newStatus) {
    const allowedActions = getAllowedActions(currentStatus);

    const selectedAction = allowedActions.find(
        action => action.value === newStatus
    );

    if (!selectedAction) {
        showMessage("Please select a valid order action.", true);
        return;
    }

    const confirmed = window.confirm(
        `Are you sure you want to ${selectedAction.label.toLowerCase()} for Order #${orderId}?`
    );

    if (!confirmed) return;

    showMessage("Updating order status...");

    const { data, error } = await client
        .from("orders")
        .update({ order_status: newStatus })
        .eq("order_id", Number(orderId))
        .eq("order_status", currentStatus)
        .select("order_id")
        .maybeSingle();

    if (error) {
        showMessage("Unable to update order: " + error.message, true);
        return;
    }

    if (!data) {
        showMessage(
            "Order was not updated. It may have changed already. Refresh and try again.",
            true
        );
        await loadOrders();
        return;
    }

    showMessage(`Order #${orderId}: ${selectedAction.label} successfully!`);
    await loadOrders();
}

/* VIEW ORDER DETAILS */
async function viewOrderDetails(orderId) {
    showMessage("Loading order details...");

    const { data: order, error: orderError } = await client
        .from("orders")
        .select(`
            order_id,
            order_date,
            order_status,
            total_amount,
            payment_method,
            customer(customer_name)
        `)
        .eq("order_id", Number(orderId))
        .single();

    if (orderError) {
        showMessage("Unable to load order details: " + orderError.message, true);
        return;
    }

    const { data: details, error: detailsError } = await client
        .from("order_details")
        .select(`
            quantity,
            unit_price,
            subtotal,
            product(product_name)
        `)
        .eq("order_id", Number(orderId));

    if (detailsError) {
        showMessage("Unable to load order items: " + detailsError.message, true);
        return;
    }

    const overlay = document.createElement("div");
    overlay.className = "order-details-overlay";

    const itemRows = (details || []).map(item => `
        <tr>
            <td>${escapeHTML(item.product?.product_name || "Product")}</td>
            <td>${Number(item.quantity || 0)}</td>
            <td>₱${Number(item.unit_price || 0).toFixed(2)}</td>
            <td>₱${Number(item.subtotal || 0).toFixed(2)}</td>
        </tr>
    `).join("");

    const orderDate = order.order_date
        ? new Date(order.order_date).toLocaleString()
        : "—";

    overlay.innerHTML = `
        <div class="order-details-modal" role="dialog" aria-modal="true">
            <h2>Order #${escapeHTML(order.order_id)} Details</h2>

            <p><strong>Customer:</strong> ${escapeHTML(order.customer?.customer_name || "Unknown")}</p>
            <p><strong>Date:</strong> ${escapeHTML(orderDate)}</p>
            <p><strong>Status:</strong> ${escapeHTML(order.order_status)}</p>
            <p><strong>Payment Method:</strong> ${escapeHTML(order.payment_method || "Not recorded")}</p>

            <table>
                <thead>
                    <tr>
                        <th>Product</th>
                        <th>Qty</th>
                        <th>Unit Price</th>
                        <th>Subtotal</th>
                    </tr>
                </thead>
                <tbody>
                    ${itemRows || '<tr><td colspan="4">No order items found.</td></tr>'}
                </tbody>
            </table>

            <p style="text-align:right; margin-top:18px;">
                <strong>Total: ₱${Number(order.total_amount || 0).toFixed(2)}</strong>
            </p>

            <button type="button" class="order-details-close">Close</button>
        </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelector(".order-details-close").addEventListener("click", () => {
        overlay.remove();
    });

    overlay.addEventListener("click", event => {
        if (event.target === overlay) {
            overlay.remove();
        }
    });

    showMessage("Order details loaded.");
}

/* ACTION BUTTON EVENTS */
ordersTable.addEventListener("click", async function(event) {
    const applyButton = event.target.closest(".update-status-button");

    if (applyButton) {
        const orderId = applyButton.dataset.orderId;

        const select = ordersTable.querySelector(
            `.status-select[data-order-id="${orderId}"]`
        );

        if (!select) return;

        const currentStatus = select.dataset.currentStatus;
        const newStatus = select.value;

        if (!newStatus) {
            showMessage("Please choose an action first.", true);
            return;
        }

        applyButton.disabled = true;
        await updateOrderStatus(orderId, currentStatus, newStatus);
        applyButton.disabled = false;
        return;
    }

    const detailsButton = event.target.closest(".view-details-button");

    if (detailsButton) {
        await viewOrderDetails(detailsButton.dataset.orderId);
    }
});

/* CREATE ORDER */
orderForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    showMessage("Saving order...");

    const customerId = customerSelect.value;
    const productId = productSelect.value;
    const quantity = Number(document.getElementById("quantity").value);

    const selectedCustomer =
        customerSelect.options[customerSelect.selectedIndex];

    const selectedProduct =
        productSelect.options[productSelect.selectedIndex];

    if (
        !customerId ||
        !productId ||
        !Number.isInteger(quantity) ||
        quantity < 1
    ) {
        showMessage(
            "Please select a customer, product, and valid quantity.",
            true
        );
        return;
    }

    const customerType = Number(selectedCustomer.dataset.type);
    const retailPrice = Number(selectedProduct.dataset.retail);
    const bulkPrice = Number(selectedProduct.dataset.bulk);

    const unitPrice =
        customerType === 1 ||
        !Number.isFinite(bulkPrice) ||
        bulkPrice <= 0
            ? retailPrice
            : bulkPrice;

    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        showMessage("The selected product has an invalid price.", true);
        return;
    }

    const subtotal = Number((quantity * unitPrice).toFixed(2));

    const { data: newOrder, error: orderError } = await client
        .from("orders")
        .insert([{
            customer_id: Number(customerId),
            order_status: "Pending",
            subtotal: subtotal,
            total_amount: subtotal
        }])
        .select("order_id")
        .single();

    if (orderError) {
        showMessage("Order could not be created: " + orderError.message, true);
        return;
    }

    const { error: detailError } = await client
        .from("order_details")
        .insert([{
            order_id: newOrder.order_id,
            product_id: Number(productId),
            quantity: quantity,
            unit_price: unitPrice,
            subtotal: subtotal
        }]);

    if (detailError) {
        const { error: rollbackError } = await client
            .from("orders")
            .delete()
            .eq("order_id", newOrder.order_id);

        if (rollbackError) {
            showMessage(
                "Order detail failed and incomplete order could not be removed. " +
                detailError.message + " | " + rollbackError.message,
                true
            );
        } else {
            showMessage("Order detail could not be saved: " + detailError.message, true);
        }

        return;
    }

    showMessage("Order #" + newOrder.order_id + " created successfully!");
    orderForm.reset();
    await loadOrders();
});

/* REFRESH */
document.getElementById("refreshButton").addEventListener("click", loadOrders);

/* SIGN OUT */
document.getElementById("signOutButton").addEventListener("click", async function() {
    const { error } = await client.auth.signOut();

    if (error) {
        showMessage("Sign out failed: " + error.message, true);
        return;
    }

    window.location.href = "index.html";
});

/* INITIALIZE */
async function initializeOrdersPage() {
    applyOrdersTableStyles();

    const loggedIn = await checkSession();
    if (!loggedIn) return;

    showFilterNotice();

    await Promise.all([
        loadCustomers(),
        loadProducts(),
        loadOrders()
    ]);
}

initializeOrdersPage();
