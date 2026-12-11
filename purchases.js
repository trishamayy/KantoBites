
const SUPABASE_URL = "https://hmrhkacojocdntbgfinm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mVyRGeyBV1JosyGltzS88Q_3_ZtVyb7";

const client = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

const purchaseForm = document.getElementById("purchaseForm");
const supplierSelect = document.getElementById("supplierSelect");
const productSelect = document.getElementById("productSelect");
const quantityReceived = document.getElementById("quantityReceived");
const unitCost = document.getElementById("unitCost");
const submitButton = document.getElementById("submitButton");
const formMessage = document.getElementById("formMessage");
const loadingMessage = document.getElementById("loadingMessage");
const purchasesTableBody = document.getElementById("purchasesTableBody");
const logoutLink = document.getElementById("logoutLink");

let suppliers = [];
let products = [];

function showMessage(message, isError = false) {
    formMessage.textContent = message;
    formMessage.style.color = isError ? "#dc2626" : "#198754";
}

function formatCurrency(amount) {
    return Number(amount || 0).toLocaleString("en-PH", {
        style: "currency",
        currency: "PHP"
    });
}

function formatDate(date) {
    if (!date) return "—";

    return new Date(date).toLocaleString("en-PH", {
        year: "numeric",
        month: "short",
        day: "numeric"
    });
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

async function checkSession() {
    const { data, error } = await client.auth.getSession();

    if (error || !data.session) {
        window.location.href = "index.html";
        return false;
    }

    return true;
}

async function loadSuppliers() {
    const { data, error } = await client
        .from("supplier")
        .select("supplier_id, supplier_name")
        .order("supplier_id", { ascending: true });

    if (error) {
        console.error("Supplier loading error:", error);
        supplierSelect.innerHTML =
            '<option value="">Unable to load suppliers</option>';
        return;
    }

    suppliers = data || [];

    supplierSelect.innerHTML =
        '<option value="">Select Supplier</option>';

    suppliers.forEach(supplier => {
        const option = document.createElement("option");
        option.value = supplier.supplier_id;
        option.textContent = supplier.supplier_name;
        supplierSelect.appendChild(option);
    });
}

async function loadProducts() {
    const { data, error } = await client
        .from("product")
        .select("product_id, product_name")
        .order("product_id", { ascending: true });

    if (error) {
        console.error("Product loading error:", error);
        productSelect.innerHTML =
            '<option value="">Unable to load products</option>';
        return;
    }

    products = data || [];

    productSelect.innerHTML =
        '<option value="">Select Finished Product</option>';

    products.forEach(product => {
        const option = document.createElement("option");
        option.value = product.product_id;
        option.textContent = product.product_name;
        productSelect.appendChild(option);
    });
}

async function loadPurchases() {
    loadingMessage.textContent = "Loading purchases...";
    purchasesTableBody.innerHTML = "";

    const { data: purchaseData, error: purchaseError } = await client
        .from("purchase")
        .select("purchase_id, supplier_id, purchase_date, purchase_status, total_amount")
        .order("purchase_id", { ascending: false });

    if (purchaseError) {
        console.error("Purchase loading error:", purchaseError);
        loadingMessage.textContent =
            "Unable to load purchase records: " + purchaseError.message;
        return;
    }

    const { data: detailData, error: detailError } = await client
        .from("purchase_details")
        .select("purchase_detail_id, purchase_id, product_id, quantity_received, unit_cost, subtotal")
        .order("purchase_detail_id", { ascending: true });

    if (detailError) {
        console.error("Purchase details loading error:", detailError);
        loadingMessage.textContent =
            "Unable to load purchase details: " + detailError.message;
        return;
    }

    const purchaseDetails = detailData || [];

    if (!purchaseData || purchaseData.length === 0) {
        loadingMessage.textContent = "No purchase records found.";
        return;
    }

    const supplierMap = new Map(
        suppliers.map(supplier => [
            Number(supplier.supplier_id),
            supplier.supplier_name
        ])
    );

    const productMap = new Map(
        products.map(product => [
            Number(product.product_id),
            product.product_name
        ])
    );

    purchaseData.forEach(purchase => {
        const supplierName =
            supplierMap.get(Number(purchase.supplier_id)) || "Unknown Supplier";

        const details = purchaseDetails.filter(
            detail => Number(detail.purchase_id) === Number(purchase.purchase_id)
        );

        const productNames = details.length
            ? details.map(detail =>
                `<span class="detail-line">${escapeHTML(
                    productMap.get(Number(detail.product_id)) || "Unknown Product"
                )}</span>`
            ).join("")
            : "—";

        const quantities = details.length
            ? details.map(detail =>
                `<span class="detail-line">${Number(detail.quantity_received)}</span>`
            ).join("")
            : "—";

        const unitCosts = details.length
            ? details.map(detail =>
                `<span class="detail-line">${formatCurrency(detail.unit_cost)}</span>`
            ).join("")
            : "—";

        const subtotals = details.length
            ? details.map(detail =>
                `<span class="detail-line">${formatCurrency(detail.subtotal)}</span>`
            ).join("")
            : "—";

        const status = purchase.purchase_status || "—";

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${Number(purchase.purchase_id)}</td>
            <td>${escapeHTML(supplierName)}</td>
            <td>${formatDate(purchase.purchase_date)}</td>
            <td>${productNames}</td>
            <td>${quantities}</td>
            <td>${unitCosts}</td>
            <td>${subtotals}</td>
            <td>
                ${escapeHTML(status)}
                ${
                    status === "For Verification"
                        ? `<br><button type="button" class="verify-button">
                            Mark Received &amp; Verified
                           </button>`
                        : ""
                }
            </td>
            <td>${formatCurrency(purchase.total_amount)}</td>
        `;

        const verifyButton = row.querySelector(".verify-button");

        if (verifyButton) {
            verifyButton.addEventListener("click", () => {
                verifyPurchase(purchase.purchase_id, verifyButton);
            });
        }

        purchasesTableBody.appendChild(row);
    });

    loadingMessage.textContent =
        `${purchaseData.length} purchase record(s) found.`;
}

async function verifyPurchase(purchaseId, button) {
    const confirmed = confirm(
        "Confirm that the received products and quantities have been checked before marking this purchase as Received & Verified?"
    );

    if (!confirmed) return;

    button.disabled = true;
    button.textContent = "Updating...";

    const { data, error } = await client
        .from("purchase")
        .update({
            purchase_status: "Received & Verified"
        })
        .eq("purchase_id", purchaseId)
        .eq("purchase_status", "For Verification")
        .select("purchase_id");

    if (error) {
        console.error("Purchase verification error:", error);
        alert("Unable to verify purchase: " + error.message);
        await loadPurchases();
        return;
    }

    if (!data || data.length === 0) {
        alert("This purchase was already updated. Please refresh the records.");
        await loadPurchases();
        return;
    }

    alert(
        "Purchase status updated to Received & Verified. Please check Inventory & Stock to confirm whether the stock quantity was updated."
    );

    await loadPurchases();
}

purchaseForm.addEventListener("submit", async function(event) {
    event.preventDefault();
    showMessage("");

    const selectedSupplier = Number(supplierSelect.value);
    const selectedProduct = Number(productSelect.value);
    const quantity = Number(quantityReceived.value);
    const cost = Number(unitCost.value);

    if (!selectedSupplier || !selectedProduct) {
        showMessage("Please select a supplier and finished product.", true);
        return;
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
        showMessage("Quantity received must be a whole number greater than zero.", true);
        return;
    }

    if (!Number.isFinite(cost) || cost <= 0) {
        showMessage("Unit cost must be greater than zero.", true);
        return;
    }

    const subtotal = Number((quantity * cost).toFixed(2));

    submitButton.disabled = true;
    submitButton.textContent = "Creating Purchase...";

    let purchaseId = null;

    try {
        // Save the purchase header in public.purchase.
        const { data: purchaseData, error: purchaseError } = await client
            .from("purchase")
            .insert([{
                supplier_id: selectedSupplier,
                purchase_date: new Date().toISOString(),
                purchase_status: "For Verification",
                total_amount: subtotal
            }])
            .select("purchase_id")
            .single();

        if (purchaseError) throw purchaseError;

        purchaseId = purchaseData.purchase_id;

        // Save the product details using the exact public.purchase_details columns.
        const { error: detailError } = await client
            .from("purchase_details")
            .insert([{
                purchase_id: purchaseId,
                product_id: selectedProduct,
                quantity_received: quantity,
                unit_cost: cost,
                subtotal: subtotal
            }]);

        if (detailError) {
            // Attempt to remove the purchase header if its detail could not be saved.
            const { error: cleanupError } = await client
                .from("purchase")
                .delete()
                .eq("purchase_id", purchaseId)
                .eq("purchase_status", "For Verification");

            if (cleanupError) {
                console.error("Purchase cleanup error:", cleanupError);
            }

            throw detailError;
        }

        showMessage(
            `Purchase #${purchaseId} created successfully. Subtotal: ${formatCurrency(subtotal)}. Awaiting verification.`
        );

        purchaseForm.reset();

        await loadPurchases();

    } catch (error) {
        console.error("Create purchase error:", error);
        showMessage("Unable to create purchase: " + error.message, true);

    } finally {
        submitButton.disabled = false;
        submitButton.innerHTML =
            '<i data-lucide="plus-circle"></i> Create Purchase';

        if (window.lucide) {
            lucide.createIcons();
        }
    }
});

if (logoutLink) {
    logoutLink.addEventListener("click", async function(event) {
        event.preventDefault();

        const { error } = await client.auth.signOut();

        if (error) {
            alert("Unable to sign out: " + error.message);
            return;
        }

        window.location.href = "index.html";
    });
}

async function initializePurchases() {
    const authenticated = await checkSession();

    if (!authenticated) return;

    await loadSuppliers();
    await loadProducts();
    await loadPurchases();
}

initializePurchases();
