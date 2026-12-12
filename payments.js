
const SUPABASE_URL = "https://hmrhkacojocdntbgfinm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mVyRGeyBV1JosyGltzS88Q_3_ZtVyb7";

const client = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

const EXPECTED_ADMIN_ID = "50304e72-eeae-4887-b63e-f0963ea48ef2";

const paymentForm = document.getElementById("paymentForm");
const orderSelect = document.getElementById("orderSelect");
const paymentMethod = document.getElementById("paymentMethod");
const paymentMethodHint = document.getElementById("paymentMethodHint");
const amountPaid = document.getElementById("amountPaid");
const paymentStatus = document.getElementById("paymentStatus");
const formMessage = document.getElementById("formMessage");
const paymentsTableBody = document.getElementById("paymentsTableBody");
const loadingMessage = document.getElementById("loadingMessage");

const outstandingSection = document.getElementById("outstandingSection");
const outstandingMessage = document.getElementById("outstandingMessage");
const outstandingTableBody = document.getElementById("outstandingTableBody");
const paymentRecordsSection = document.getElementById("paymentRecordsSection");

const showOutstandingOnly =
    new URLSearchParams(window.location.search).get("filter") === "outstanding";

let orders = [];
let currentAdminId = null;

function showMessage(message, isError = false) {
    if (!formMessage) return;

    formMessage.textContent = message;
    formMessage.style.color = isError ? "#dc2626" : "#ea580c";
}

function formatCurrency(amount) {
    return Number(amount || 0).toLocaleString("en-PH", {
        style: "currency",
        currency: "PHP"
    });
}

function formatDate(date) {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-PH", {
        year: "numeric",
        month: "short",
        day: "numeric"
    });
}

function getDatabasePaymentMethod(orderMethod) {
    if (
        orderMethod === "Cash on Delivery" ||
        orderMethod === "Cash Payment"
    ) {
        return "Cash";
    }

    if (orderMethod === "GCash") {
        return "GCash";
    }

    return "";
}

async function checkSession() {
    const { data, error } = await client.auth.getUser();

    if (error || !data.user) {
        showMessage(
            "No active login session. Please log in again.",
            true
        );
        return false;
    }

    currentAdminId = data.user.id;

    const isExpectedAdmin = currentAdminId === EXPECTED_ADMIN_ID;

    showMessage(
        "Current Login User ID: " + currentAdminId +
        " | Admin ID Match: " + (isExpectedAdmin ? "YES" : "NO"),
        !isExpectedAdmin
    );

    return true;
}

async function verifyAdminSession() {
    const { data, error } = await client.auth.getUser();

    if (error || !data.user) {
        throw new Error(
            "Your login session has expired. Please log in again."
        );
    }

    if (data.user.id !== EXPECTED_ADMIN_ID) {
        throw new Error(
            "The active account is not the authorized administrator."
        );
    }

    return data.user;
}

/* PAYMENT METHOD FIX */
function updatePaymentMethod() {
    const selectedOrder = orders.find(
        order => String(order.order_id) === orderSelect.value
    );

    if (!selectedOrder) {
        paymentMethod.value = "";
        paymentMethod.disabled = true;

        paymentMethodHint.textContent =
            "Select an order to choose a payment method.";

        return;
    }

    const originalMethod = selectedOrder.payment_method;
    const databaseMethod = getDatabasePaymentMethod(originalMethod);

    paymentMethod.disabled = false;

    if (databaseMethod) {
        paymentMethod.value = databaseMethod;

        paymentMethodHint.textContent =
            `Customer selected: ${originalMethod}. You may change the payment method if necessary.`;
    } else {
        paymentMethod.value = "";

        paymentMethodHint.textContent =
            "Select the payment method actually used by the customer.";
    }
}

async function loadOrders() {
    const { data, error } = await client
        .from("orders")
        .select(`
            order_id,
            customer_id,
            total_amount,
            order_status,
            payment_method,
            customer(customer_name)
        `)
        .order("order_id", { ascending: false });

    if (error) {
        orderSelect.innerHTML =
            '<option value="">Unable to load orders</option>';

        console.error("Load orders error:", error.message);
        return;
    }

    orders = data || [];

    orderSelect.innerHTML =
        '<option value="">Select an order</option>';

    orders.forEach(order => {
        const option = document.createElement("option");

        option.value = order.order_id;

        option.textContent =
            `Order #${order.order_id} — ${formatCurrency(order.total_amount)} (${order.order_status})`;

        if (order.order_status === "Cancelled") {
            option.disabled = true;
            option.textContent += " — Not eligible for payment";
        }

        orderSelect.appendChild(option);
    });

    updatePaymentMethod();
}

orderSelect.addEventListener("change", updatePaymentMethod);

async function getPaymentSummary() {
    const { data, error } = await client
        .from("payment")
        .select("order_id, amount_paid, payment_status");

    if (error) throw error;

    const summary = {};

    (data || []).forEach(payment => {
        const orderId = Number(payment.order_id);

        if (!summary[orderId]) {
            summary[orderId] = 0;
        }

        if (
            ["Paid", "Partially Paid"].includes(payment.payment_status)
        ) {
            summary[orderId] += Number(payment.amount_paid || 0);
        }
    });

    return summary;
}

async function loadOutstandingBalances() {
    outstandingTableBody.innerHTML = "";
    outstandingMessage.textContent = "Loading outstanding balances...";

    try {
        const paymentSummary = await getPaymentSummary();

        const outstandingOrders = orders.filter(order => {
            if (order.order_status === "Cancelled") return false;

            const total = Number(order.total_amount || 0);
            const paid = paymentSummary[Number(order.order_id)] || 0;

            return total - paid > 0.009;
        });

        if (outstandingOrders.length === 0) {
            outstandingMessage.textContent =
                "No outstanding balances found. All eligible orders are fully paid.";
            return;
        }

        outstandingMessage.textContent =
            `${outstandingOrders.length} order(s) with outstanding balances.`;

        outstandingOrders.forEach(order => {
            const paid = paymentSummary[Number(order.order_id)] || 0;

            const remaining = Math.max(
                0,
                Number(order.total_amount || 0) - paid
            );

            const row = document.createElement("tr");

            const values = [
                order.order_id,
                order.customer?.customer_name || "Unknown Customer",
                formatCurrency(order.total_amount),
                formatCurrency(paid),
                formatCurrency(remaining)
            ];

            values.forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);
            });

            outstandingTableBody.appendChild(row);
        });

    } catch (error) {
        console.error("Outstanding balance error:", error);

        outstandingMessage.textContent =
            "Unable to load outstanding balances: " + error.message;
    }
}

async function loadPayments() {
    loadingMessage.textContent = "Loading payment records...";
    paymentsTableBody.innerHTML = "";

    const { data, error } = await client
        .from("payment")
        .select("*")
        .order("payment_id", { ascending: false });

    if (error) {
        loadingMessage.textContent =
            "Unable to load payment records.";

        console.error("Load payments error:", error.message);
        return;
    }

    loadingMessage.textContent = data.length
        ? ""
        : "No payment records found.";

    data.forEach(payment => {
        const row = document.createElement("tr");

        const values = [
            payment.payment_id,
            payment.order_id,
            formatDate(payment.payment_date),
            payment.payment_method,
            formatCurrency(payment.amount_paid),
            payment.payment_status
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value ?? "—";
            row.appendChild(cell);
        });

        paymentsTableBody.appendChild(row);
    });
}

paymentForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    showMessage("");

    const selectedOrderId = Number(orderSelect.value);
    const amount = Number(amountPaid.value);
    const status = paymentStatus.value;

    if (!selectedOrderId) {
        showMessage("Please select an order.", true);
        return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
        showMessage("Enter a valid amount greater than zero.", true);
        return;
    }

    const selectedOrder = orders.find(
        order => Number(order.order_id) === selectedOrderId
    );

    if (!selectedOrder) {
        showMessage(
            "Selected order could not be found. Reload the page.",
            true
        );
        return;
    }

    if (selectedOrder.order_status === "Cancelled") {
        showMessage(
            "Payments cannot be recorded for cancelled orders.",
            true
        );
        return;
    }

    const method = paymentMethod.value;

    if (!["Cash", "GCash"].includes(method)) {
        showMessage("Please select a valid payment method.", true);
        return;
    }

    if (status === "Unpaid") {
        showMessage(
            "An unpaid order should not be recorded as a collected payment.",
            true
        );
        return;
    }

    const submitButton =
        paymentForm.querySelector('button[type="submit"]');

    submitButton.disabled = true;
    submitButton.textContent = "Checking payment...";

    try {
        await verifyAdminSession();

        const { data: existingPayments, error: paymentError } = await client
            .from("payment")
            .select("amount_paid, payment_status")
            .eq("order_id", selectedOrderId);

        if (paymentError) throw paymentError;

        const confirmedAmount = (existingPayments || [])
            .filter(payment =>
                ["Paid", "Partially Paid"].includes(payment.payment_status)
            )
            .reduce(
                (total, payment) =>
                    total + Number(payment.amount_paid || 0),
                0
            );

        const orderTotal = Number(selectedOrder.total_amount || 0);

        const remainingBalance = Math.max(
            0,
            orderTotal - confirmedAmount
        );

        if (remainingBalance <= 0) {
            showMessage(
                "This order is already fully paid. Duplicate payment blocked.",
                true
            );
            return;
        }

        if (amount > remainingBalance) {
            showMessage(
                `Payment exceeds the remaining balance of ${formatCurrency(remainingBalance)}.`,
                true
            );
            return;
        }

        if (status === "Paid" && amount < remainingBalance) {
            showMessage(
                `The remaining balance is ${formatCurrency(remainingBalance)}. Use Partially Paid if this is not the full balance.`,
                true
            );
            return;
        }

        if (status === "Partially Paid" && amount >= remainingBalance) {
            showMessage(
                "This amount covers the remaining balance. Select Paid instead.",
                true
            );
            return;
        }

        submitButton.textContent = "Saving payment...";

        const { error: insertError } = await client
            .from("payment")
            .insert([{
                order_id: selectedOrderId,
                payment_method: method,
                amount_paid: amount,
                payment_status: status,
                payment_date: new Date().toISOString()
            }]);

        if (insertError) throw insertError;

        showMessage("Payment record saved successfully!");

        paymentForm.reset();

        await loadPayments();
        await loadOrders();
        await loadOutstandingBalances();

    } catch (error) {
        console.error("Payment error:", error);

        showMessage(
            "Unable to save payment: " + error.message,
            true
        );

    } finally {
        submitButton.disabled = false;
        submitButton.innerHTML =
            '<i data-lucide="save"></i> Save Payment';

        if (window.lucide) {
            lucide.createIcons();
        }
    }
});

const logoutLink = document.getElementById("logoutLink");

if (logoutLink) {
    logoutLink.addEventListener("click", async event => {
        event.preventDefault();

        await client.auth.signOut();
        window.location.href = "index.html";
    });
}

async function initializePayments() {
    const authenticated = await checkSession();

    if (!authenticated) return;

    if (showOutstandingOnly) {
        paymentForm.closest(".module-card").hidden = true;
        paymentRecordsSection.hidden = true;
        outstandingSection.hidden = false;
    }

    await loadOrders();
    await loadPayments();
    await loadOutstandingBalances();
}

initializePayments();
