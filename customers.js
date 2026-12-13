
const SUPABASE_URL = "https://hmrhkacojocdntbgfinm.supabase.co";
const SUPABASE_KEY = "sb_publishable_mVyRGeyBV1JosyGltzS88Q_3_ZtVyb7";

const ADMIN_USER_ID = "50304e72-eeae-4887-b63e-f0963ea48ef2";

const client = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
    }
});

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
let currentAdmin = null;
let isSaving = false;

// DISPLAY MESSAGE
function showMessage(text, success = false) {
    if (!message) return;

    message.textContent = text;
    message.style.color = success ? "#286044" : "#A93622";
    message.style.display = "block";
}

// ESCAPE HTML
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// CUSTOMER TYPE HELPERS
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

// VERIFY AUTHENTICATED ADMIN
async function checkSession() {
    const { data, error } = await client.auth.getUser();

    if (error || !data?.user) {
        showMessage("Your session has expired. Please sign in again.");
        window.location.replace("index.html");
        return false;
    }

    if (data.user.id !== ADMIN_USER_ID) {
        await client.auth.signOut();

        showMessage("Unauthorized account. Admin access only.");
        window.location.replace("index.html");
        return false;
    }

    currentAdmin = data.user;

    console.log("Verified KantoBites Admin:", currentAdmin.id);

    return true;
}

// RECHECK ADMIN BEFORE DATABASE CHANGES
async function verifyAdmin() {
    const { data, error } = await client.auth.getUser();

    if (error || !data?.user) {
        showMessage("Your session has expired. Please sign in again.");
        return false;
    }

    if (data.user.id !== ADMIN_USER_ID) {
        showMessage("Unauthorized account. Admin access only.");
        return false;
    }

    currentAdmin = data.user;
    return true;
}

// LOAD RESTAURANT AND RESELLER TYPES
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
        console.error("Customer type error:", error);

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

// LOAD ACTIVE CUSTOMERS
async function loadCustomers() {
    customerTable.innerHTML =
        '<tr><td colspan="7">Loading customers...</td></tr>';

    const { data, error } = await client
        .from("customer")
        .select("*")
        .eq("is_active", true)
        .order("customer_id");

    if (error) {
        customerTable.innerHTML =
            '<tr><td colspan="7">Unable to load customers.</td></tr>';

        showMessage("Could not load customers: " + error.message);
        console.error("Load customers error:", error);

        return false;
    }

    if (!data || data.length === 0) {
        customerTable.innerHTML =
            '<tr><td colspan="7">No active customers found.</td></tr>';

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
                <button
                    type="button"
                    onclick="editCustomer(${Number(customer.customer_id)})">
                    Edit
                </button>
                <button
                    type="button"
                    onclick="deleteCustomer(${Number(customer.customer_id)})">
                    Delete
                </button>
            </td>
        </tr>
    `).join("");

    return true;
}

// EDIT CUSTOMER
async function editCustomer(id) {
    if (!(await verifyAdmin())) return;

    const { data, error } = await client
        .from("customer")
        .select("*")
        .eq("customer_id", id)
        .eq("is_active", true)
        .single();

    if (error) {
        showMessage("Could not load customer: " + error.message);
        console.error("Edit customer error:", error);
        return;
    }

    editingId = id;

    customerName.value = data.customer_name || "";
    typeSelect.value = data.customer_type_id || "";
    contactNumber.value = data.contact_number || "";
    address.value = data.address || "";

    formTitle.innerHTML =
        '<i data-lucide="user-round-pen"></i> Edit Customer';

    saveButton.innerHTML =
        '<i data-lucide="save"></i> Update Customer';

    cancelButton.hidden = false;
    cancelButton.style.display = "inline-flex";

    if (window.lucide) lucide.createIcons();

    window.scrollTo({ top: 0, behavior: "smooth" });
}

// RESET FORM
function resetForm() {
    customerForm.reset();
    editingId = null;

    formTitle.innerHTML =
        '<i data-lucide="user-plus"></i> Add New Customer';

    saveButton.innerHTML =
        '<i data-lucide="save"></i> Save Customer';

    cancelButton.hidden = true;
    cancelButton.style.display = "none";

    if (window.lucide) lucide.createIcons();
}

// ARCHIVE CUSTOMER
async function deleteCustomer(id) {
    if (!(await verifyAdmin())) return;

    const confirmed = confirm(
        "Are you sure you want to archive this customer?\n\n" +
        "The customer will be removed from the active Customer List.\n\n" +
        "Existing Orders and Payments will be preserved."
    );

    if (!confirmed) return;

    try {
        const { data, error } = await client
            .from("customer")
            .update({ is_active: false })
            .eq("customer_id", id)
            .eq("is_active", true)
            .select("customer_id");

        if (error) {
            showMessage("Could not archive customer: " + error.message);
            console.error("Archive error:", error);
            return;
        }

        if (!data || data.length === 0) {
            showMessage(
                "No customer was archived. Check the Admin UPDATE permission."
            );
            return;
        }

        if (String(editingId) === String(id)) {
            resetForm();
        }

        await loadCustomers();

        showMessage(
            "Customer archived successfully. Existing Orders and Payments are preserved.",
            true
        );

    } catch (error) {
        showMessage("Archive error: " + error.message);
        console.error(error);
    }
}

// SAVE OR UPDATE CUSTOMER
customerForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (isSaving) return;
    if (!(await verifyAdmin())) return;

    const selectedType = customerTypes.find(
        type => String(getTypeId(type)) === String(typeSelect.value)
    );

    if (!selectedType) {
        showMessage("Please select Restaurant or Reseller.");
        return;
    }

    const selectedName = getTypeName(selectedType).trim().toLowerCase();

    if (selectedName !== "restaurant" && selectedName !== "reseller") {
        showMessage("Only Restaurant and Reseller are allowed.");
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

    isSaving = true;
    saveButton.disabled = true;

    try {
        let result;

        if (editingId !== null) {
            result = await client
                .from("customer")
                .update(customerData)
                .eq("customer_id", editingId)
                .eq("is_active", true)
                .select("customer_id");

        } else {
            result = await client
                .from("customer")
                .insert([{
                    ...customerData,
                    is_active: true
                }])
                .select("customer_id");
        }

        if (result.error) {
            console.error("Save customer error:", result.error);

            if (result.error.code === "42501") {
                showMessage(
                    "Database permission denied. The Admin session was verified, but Supabase rejected the operation. The customer data was not saved."
                );
            } else {
                showMessage(
                    "Could not save customer: " + result.error.message
                );
            }

            return;
        }

        if (!result.data || result.data.length === 0) {
            showMessage(
                "No customer record was returned. Please refresh and check the customer list."
            );
            return;
        }

        const wasEditing = editingId !== null;

        resetForm();

        await loadCustomers();

        showMessage(
            wasEditing
                ? "Customer updated successfully."
                : "Customer added successfully.",
            true
        );

    } catch (error) {
        showMessage("Could not save customer: " + error.message);
        console.error("Customer save exception:", error);

    } finally {
        isSaving = false;
        saveButton.disabled = false;
    }
});

// MAKE FUNCTIONS AVAILABLE TO TABLE BUTTONS
window.editCustomer = editCustomer;
window.deleteCustomer = deleteCustomer;

// CANCEL EDIT
cancelButton.addEventListener("click", resetForm);

// SIGN OUT
if (logoutLink) {
    logoutLink.addEventListener("click", async event => {
        event.preventDefault();

        const { error } = await client.auth.signOut();

        if (error) {
            showMessage("Could not sign out: " + error.message);
            return;
        }

        window.location.replace("index.html");
    });
}

// INITIALIZE CUSTOMER MANAGEMENT
async function initializePage() {
    try {
        const loggedIn = await checkSession();

        if (!loggedIn) return;

        const [typesLoaded] = await Promise.all([
            loadCustomerTypes()
        ]);

        if (!typesLoaded) return;

        await loadCustomers();

    } catch (error) {
        showMessage("Page error: " + error.message);
        console.error("Initialization error:", error);
    }
}

initializePage();
