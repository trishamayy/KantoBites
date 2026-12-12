
const SUPABASE_URL = "https://hmrhkacojocdntbgfinm.supabase.co";
const SUPABASE_KEY = "sb_publishable_mVyRGeyBV1JosyGltzS88Q_3_ZtVyb7";

const client = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const customerForm = document.getElementById("customerForm");
const customerTable = document.getElementById("customerTable");
const message = document.getElementById("message");
const typeSelect = document.getElementById("customerType");
const cancelButton = document.getElementById("cancelButton");
const customerName = document.getElementById("customerName");
const contactNumber = document.getElementById("contactNumber");
const address = document.getElementById("address");
const formTitle = document.getElementById("formTitle");
const saveButton = document.getElementById("saveButton");
const logoutLink = document.getElementById("logoutLink");

let customerTypes = [];
let editingId = null;

function showMessage(text, success = false) {
    if (!message) return;

    message.textContent = text;
    message.style.color = success ? "#286044" : "#A93622";
    message.style.display = "block";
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

function getTypeId(type) {
    return type?.customer_type_id;
}

function getTypeName(type) {
    return (
        type?.customer_type_name ??
        type?.type_name ??
        type?.customer_type ??
        type?.name ??
        ""
    );
}

function findTypeName(typeId) {
    const found = customerTypes.find(
        type => String(getTypeId(type)) === String(typeId)
    );

    return found ? getTypeName(found) : "Unknown";
}

async function checkSession() {
    const { data, error } = await client.auth.getSession();

    if (error || !data.session) {
        window.location.href = "index.html";
        return false;
    }

    return true;
}

async function loadCustomerTypes() {
    typeSelect.innerHTML =
        '<option value="">Loading customer types...</option>';

    const { data, error } = await client
        .from("customer_type")
        .select("*")
        .order("customer_type_id");

    if (error) {
        typeSelect.innerHTML =
            '<option value="">Unable to load types</option>';

        showMessage("Could not load customer types: " + error.message);
        return false;
    }

    customerTypes = data || [];

    const allowedTypes = customerTypes.filter(type => {
        const name = getTypeName(type).trim().toLowerCase();
        return name === "restaurant" || name === "reseller";
    });

    typeSelect.innerHTML =
        '<option value="">Select Customer Type</option>';

    allowedTypes.forEach(type => {
        const option = document.createElement("option");
        option.value = getTypeId(type);
        option.textContent = getTypeName(type);
        typeSelect.appendChild(option);
    });

    return true;
}

async function loadCustomers() {
    customerTable.innerHTML =
        '<tr><td colspan="7">Loading customers...</td></tr>';

    const { data, error } = await client
        .from("customer")
        .select("*")
        .order("customer_id");

    if (error) {
        customerTable.innerHTML =
            '<tr><td colspan="7">Unable to load customers.</td></tr>';

        showMessage("Could not load customers: " + error.message);
        return false;
    }

    if (!data || data.length === 0) {
        customerTable.innerHTML =
            '<tr><td colspan="7">No customers found.</td></tr>';

        return true;
    }

    customerTable.innerHTML = data.map(customer => `
        <tr>
            <td>${escapeHTML(customer.customer_id)}</td>
            <td>${escapeHTML(customer.customer_name)}</td>
            <td>${escapeHTML(findTypeName(customer.customer_type_id))}</td>
            <td>${escapeHTML(customer.email || "")}</td>
            <td>${escapeHTML(customer.contact_number || "")}</td>
            <td>${escapeHTML(customer.address || "")}</td>
            <td>
                <button type="button"
                    onclick="editCustomer(${Number(customer.customer_id)})">
                    Edit
                </button>

                <button type="button"
                    onclick="deleteCustomer(${Number(customer.customer_id)})">
                    Delete
                </button>
            </td>
        </tr>
    `).join("");

    return true;
}

async function editCustomer(id) {
    const { data, error } = await client
        .from("customer")
        .select("*")
        .eq("customer_id", id)
        .single();

    if (error) {
        showMessage("Could not load customer: " + error.message);
        return;
    }

    editingId = id;

    customerName.value = data.customer_name || "";
    typeSelect.value = data.customer_type_id || "";
    contactNumber.value = data.contact_number || "";
    address.value = data.address || "";

    formTitle.textContent = "Edit Customer";
    saveButton.textContent = "Update Customer";
    cancelButton.hidden = false;
    cancelButton.style.display = "inline-flex";

    window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetForm() {
    customerForm.reset();
    editingId = null;

    formTitle.textContent = "Add New Customer";
    saveButton.textContent = "Save Customer";
    cancelButton.hidden = true;
    cancelButton.style.display = "none";
}

async function deleteCustomer(id) {
    if (!confirm("Are you sure you want to delete this customer?")) {
        return;
    }

    try {
        const { data, error } = await client
            .from("customer")
            .delete()
            .eq("customer_id", id)
            .select("customer_id");

        if (error) {
            showMessage("Could not delete customer: " + error.message);
            return;
        }

        if (!data || data.length === 0) {
            showMessage(
                "Customer was not deleted. Check your Supabase DELETE permissions and RLS policies."
            );

            await loadCustomers();
            return;
        }

        if (String(editingId) === String(id)) {
            resetForm();
        }

        const refreshed = await loadCustomers();

        if (refreshed) {
            showMessage("Customer deleted successfully.", true);
        }

    } catch (error) {
        showMessage("Delete error: " + error.message);
        console.error("Delete customer error:", error);
    }
}

customerForm.addEventListener("submit", async event => {
    event.preventDefault();

    const selectedType = customerTypes.find(
        type => String(getTypeId(type)) === String(typeSelect.value)
    );

    if (!selectedType) {
        showMessage("Please select Restaurant or Reseller.");
        return;
    }

    const selectedName = getTypeName(selectedType).trim().toLowerCase();

    if (selectedName !== "restaurant" && selectedName !== "reseller") {
        showMessage("Only Restaurant and Reseller can be selected.");
        return;
    }

    const customerData = {
        customer_name: customerName.value.trim(),
        customer_type_id: Number(typeSelect.value),
        contact_number: contactNumber.value.trim() || null,
        address: address.value.trim() || null
    };

    if (!customerData.customer_name) {
        showMessage("Please enter the customer name.");
        return;
    }

    saveButton.disabled = true;

    let result;

    try {
        if (editingId !== null) {
            result = await client
                .from("customer")
                .update(customerData)
                .eq("customer_id", editingId);
        } else {
            result = await client
                .from("customer")
                .insert([customerData]);
        }
    } catch (error) {
        saveButton.disabled = false;
        showMessage("Could not save customer: " + error.message);
        return;
    }

    saveButton.disabled = false;

    if (result.error) {
        showMessage("Could not save customer: " + result.error.message);
        return;
    }

    const wasEditing = editingId !== null;

    resetForm();

    const refreshed = await loadCustomers();

    if (refreshed) {
        showMessage(
            wasEditing
                ? "Customer updated successfully."
                : "Customer added successfully.",
            true
        );
    }
});

cancelButton.addEventListener("click", resetForm);

if (logoutLink) {
    logoutLink.addEventListener("click", async event => {
        event.preventDefault();

        await client.auth.signOut();
        window.location.href = "index.html";
    });
}

async function initializePage() {
    try {
        const loggedIn = await checkSession();

        if (!loggedIn) return;

        const typesLoaded = await loadCustomerTypes();

        if (!typesLoaded) return;

        await loadCustomers();

    } catch (error) {
        showMessage("Page error: " + error.message);
        console.error(error);
    }
}

initializePage();
