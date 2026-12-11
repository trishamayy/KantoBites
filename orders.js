
const SUPABASE_URL = "https://hmrhkacojocdntbgfinm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mVyRGeyBV1JosyGltzS88Q_3_ZtVyb7";

const client = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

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

function showMessage(text, isError = false) {
    message.textContent = text;
    message.style.color = isError ? "red" : "green";
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

async function checkSession() {
    const { data, error } = await client.auth.getSession();

    if (error || !data.session) {
        window.location.href = "index.html";
        return false;
    }

    return true;
}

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

function getAllowedStatuses(currentStatus) {
    const transitions = {
        "Pending": ["Confirmed", "Cancelled"],
        "Confirmed": ["Preparing", "Cancelled"],
        "Preparing": ["Ready for Pickup", "Out for Delivery", "Cancelled"],
        "Ready for Pickup": ["Completed", "Cancelled"],
        "Out for Delivery": ["Completed", "Cancelled"],
        "Completed": [],
        "Cancelled": []
    };

    return transitions[currentStatus] || [];
}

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
        ordersTable.innerHTML = '<tr><td colspan="7">Unable to load orders.</td></tr>';
        showMessage("Unable to load orders: " + error.message, true);
        return;
    }

    if (!data || data.length === 0) {
        ordersTable.innerHTML = '<tr><td colspan="7">No matching orders found.</td></tr>';
        return;
    }

    ordersTable.innerHTML = data.map(order => {
        const customerName = order.customer?.customer_name || "Unknown";

        const date = order.order_date
            ? new Date(order.order_date).toLocaleString()
            : "—";

        const paymentMethod = order.payment_method || "Not recorded";
        const currentStatus = order.order_status || "Pending";
        const allowedStatuses = getAllowedStatuses(currentStatus);

        const options = [
            `<option value="${escapeHTML(currentStatus)}" selected>${escapeHTML(currentStatus)}</option>`,
            ...allowedStatuses.map(status =>
                `<option value="${escapeHTML(status)}">${escapeHTML(status)}</option>`
            )
        ].join("");

        const disabled = allowedStatuses.length === 0 ? "disabled" : "";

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
                <td>
                    <select
                        class="status-select"
                        data-order-id="${escapeHTML(order.order_id)}"
                        data-current-status="${escapeHTML(currentStatus)}"
                        ${disabled}
                    >
                        ${options}
                    </select>

                    <button
                        type="button"
                        class="update-status-button"
                        data-order-id="${escapeHTML(order.order_id)}"
                        ${disabled}
                    >
                        Update
                    </button>
                </td>
            </tr>
        `;
    }).join("");
}

function showFilterNotice() {
    let notice = document.getElementById("orderFilterNotice");

    if (!notice) {
        notice = document.createElement("p");
        notice.id = "orderFilterNotice";
        notice.style.margin = "10px 0";
        notice.style.padding = "12px";
        notice.style.background = "#eaf5ed";
        notice.style.borderRadius = "6px";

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

async function updateOrderStatus(orderId, currentStatus, newStatus) {
    if (!getAllowedStatuses(currentStatus).includes(newStatus)) {
        showMessage("This order status change is not allowed.", true);
        return;
    }

    const confirmed = window.confirm(
        `Change Order #${orderId} from ${currentStatus} to ${newStatus}?`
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
        showMessage("Order was not updated. It may have changed already. Refresh and try again.", true);
        await loadOrders();
        return;
    }

    showMessage(`Order #${orderId} updated to ${newStatus} successfully!`);
    await loadOrders();
}

ordersTable.addEventListener("click", async function(event) {
    const button = event.target.closest(".update-status-button");
    if (!button) return;

    const orderId = button.dataset.orderId;

    const select = ordersTable.querySelector(
        `.status-select[data-order-id="${orderId}"]`
    );

    if (!select) return;

    const currentStatus = select.dataset.currentStatus;
    const newStatus = select.value;

    if (newStatus === currentStatus) {
        showMessage("Please select a different status.", true);
        return;
    }

    await updateOrderStatus(orderId, currentStatus, newStatus);
});

orderForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    showMessage("Saving order...");

    const customerId = customerSelect.value;
    const productId = productSelect.value;
    const quantity = Number(document.getElementById("quantity").value);

    const selectedCustomer = customerSelect.options[customerSelect.selectedIndex];
    const selectedProduct = productSelect.options[productSelect.selectedIndex];

    if (!customerId || !productId || !Number.isInteger(quantity) || quantity < 1) {
        showMessage("Please select a customer, product, and valid quantity.", true);
        return;
    }

    const customerType = Number(selectedCustomer.dataset.type);
    const retailPrice = Number(selectedProduct.dataset.retail);
    const bulkPrice = Number(selectedProduct.dataset.bulk);

    const unitPrice =
        customerType === 1 || !Number.isFinite(bulkPrice) || bulkPrice <= 0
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

document.getElementById("refreshButton").addEventListener("click", loadOrders);

document.getElementById("signOutButton").addEventListener("click", async function() {
    const { error } = await client.auth.signOut();

    if (error) {
        showMessage("Sign out failed: " + error.message, true);
        return;
    }

    window.location.href = "index.html";
});

async function initializeOrdersPage() {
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
