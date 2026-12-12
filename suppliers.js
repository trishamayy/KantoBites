
const SUPABASE_URL = "https://hmrhkacojocdntbgfinm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mVyRGeyBV1JosyGltzS88Q_3_ZtVyb7";

const client = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

const supplierForm = document.getElementById("supplierForm");
const supplierName = document.getElementById("supplierName");
const contactNumber = document.getElementById("contactNumber");
const supplierAddress = document.getElementById("supplierAddress");
const suppliersTableBody = document.getElementById("suppliersTableBody");
const formMessage = document.getElementById("formMessage");
const loadingMessage = document.getElementById("loadingMessage");
const formTitle = document.getElementById("formTitle");
const submitButton = document.getElementById("submitButton");
const cancelEditButton = document.getElementById("cancelEditButton");
const logoutLink = document.getElementById("logoutLink");

let editingSupplierId = null;
let suppliers = [];

function showMessage(message, isError = false) {
    formMessage.textContent = message;
    formMessage.style.color = isError ? "#dc2626" : "#ea580c";
}

async function checkSession() {
    const { data, error } = await client.auth.getSession();

    if (error || !data.session) {
        window.location.href = "index.html";
        return false;
    }

    return true;
}

function resetForm() {
    supplierForm.reset();
    editingSupplierId = null;

    formTitle.textContent = "Add Supplier";
    submitButton.textContent = "Save Supplier";
    cancelEditButton.hidden = true;
}

function editSupplier(supplier) {
    if (!supplier) return;

    editingSupplierId = supplier.supplier_id;

    supplierName.value = supplier.supplier_name || "";
    contactNumber.value = supplier.contact_number || "";
    supplierAddress.value = supplier.address || "";

    formTitle.textContent = "Edit Supplier";
    submitButton.textContent = "Update Supplier";
    cancelEditButton.hidden = false;

    showMessage("Editing supplier #" + supplier.supplier_id);

    supplierForm.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
    supplierName.focus({ preventScroll: true });
}

async function loadSuppliers() {
    loadingMessage.textContent = "Loading suppliers...";
    suppliersTableBody.innerHTML = "";

    const { data, error } = await client
        .from("supplier")
        .select("*")
        .order("supplier_id", { ascending: true });

    if (error) {
        loadingMessage.textContent = "Unable to load suppliers.";
        console.error("Supplier loading error:", error);
        return;
    }

    suppliers = data || [];

    loadingMessage.textContent = suppliers.length
        ? ""
        : "No supplier records found.";

    suppliers.forEach(supplier => {
        const row = document.createElement("tr");

        const values = [
            supplier.supplier_id,
            supplier.supplier_name,
            supplier.contact_number || "—",
            supplier.address || "—"
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        const actionsCell = document.createElement("td");

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.textContent = "Edit";
        editButton.className = "action-button edit-button";
        editButton.dataset.action = "edit";
        editButton.dataset.id = supplier.supplier_id;

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.textContent = "Delete";
        deleteButton.className = "action-button delete-button";
        deleteButton.dataset.action = "delete";
        deleteButton.dataset.id = supplier.supplier_id;

        actionsCell.append(editButton, deleteButton);
        row.appendChild(actionsCell);

        suppliersTableBody.appendChild(row);
    });
}

// Handles Edit and Delete clicks from the supplier table.
suppliersTableBody.addEventListener("click", async function(event) {
    const button = event.target.closest("button[data-action]");

    if (!button || !suppliersTableBody.contains(button)) return;

    event.preventDefault();
    event.stopPropagation();

    const supplierId = Number(button.dataset.id);
    const supplier = suppliers.find(
        item => Number(item.supplier_id) === supplierId
    );

    if (!supplier) {
        showMessage("Supplier record not found. Please reload the page.", true);
        return;
    }

    if (button.dataset.action === "edit") {
        editSupplier(supplier);
    }

    if (button.dataset.action === "delete") {
        await deleteSupplier(supplier);
    }
});

async function deleteSupplier(supplier) {
    const confirmed = confirm(
        `Delete supplier "${supplier.supplier_name}"?`
    );

    if (!confirmed) return;

    const { error } = await client
        .from("supplier")
        .delete()
        .eq("supplier_id", supplier.supplier_id);

    if (error) {
        console.error("Delete supplier error:", error);
        showMessage("Unable to delete supplier: " + error.message, true);
        return;
    }

    if (editingSupplierId === supplier.supplier_id) {
        resetForm();
    }

    showMessage("Supplier deleted successfully!");
    await loadSuppliers();
}

supplierForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    showMessage("");

    const name = supplierName.value.trim();
    const contact = contactNumber.value.trim();
    const address = supplierAddress.value.trim();

    if (!name) {
        showMessage("Supplier name is required.", true);
        supplierName.focus();
        return;
    }

    submitButton.disabled = true;

    const supplierData = {
        supplier_name: name,
        contact_number: contact || null,
        address: address || null
    };

    try {
        let result;

        if (editingSupplierId !== null) {
            result = await client
                .from("supplier")
                .update(supplierData)
                .eq("supplier_id", editingSupplierId);
        } else {
            result = await client
                .from("supplier")
                .insert([supplierData]);
        }

        if (result.error) {
            console.error("Save supplier error:", result.error);
            showMessage("Unable to save supplier: " + result.error.message, true);
            return;
        }

        const wasEditing = editingSupplierId !== null;

        resetForm();
        showMessage(
            wasEditing
                ? "Supplier updated successfully!"
                : "Supplier added successfully!"
        );

        await loadSuppliers();

    } catch (error) {
        console.error("Supplier save error:", error);
        showMessage("An unexpected error occurred while saving.", true);
    } finally {
        submitButton.disabled = false;
    }
});

cancelEditButton.addEventListener("click", function(event) {
    event.preventDefault();

    resetForm();
    showMessage("Edit cancelled.");
});

if (logoutLink) {
    logoutLink.addEventListener("click", async function(event) {
        event.preventDefault();

        const { error } = await client.auth.signOut();

        if (error) {
            alert("Unable to sign out. Please try again.");
            console.error("Sign out error:", error);
            return;
        }

        window.location.href = "index.html";
    });
}

async function initializeSuppliers() {
    const authenticated = await checkSession();

    if (!authenticated) return;

    await loadSuppliers();
}

initializeSuppliers();
