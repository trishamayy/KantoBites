
const SUPABASE_URL = "https://hmrhkacojocdntbgfinm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mVyRGeyBV1JosyGltzS88Q_3_ZtVyb7";

const client = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const form = document.getElementById("customerForm");
const table = document.getElementById("customerTable");
const message = document.getElementById("message");
const typeSelect = document.getElementById("customerType");
const cancelButton = document.getElementById("cancelButton");

let customerTypes = [];
let editingId = null;

function showMessage(text, isError = false) {
  message.textContent = text;
  message.style.color = isError ? "#b42318" : "#286343";
}

function getTypeId(type) {
  return type.customer_type_id ?? type.id;
}

function getTypeName(type) {
  return type.customer_type_name ??
    type.type_name ??
    type.customer_type ??
    type.type ??
    type.name ??
    ("Type " + getTypeId(type));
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
  const { data, error } = await client
    .from("customer_type")
    .select("*")
    .order("customer_type_id", { ascending: true });

  if (error) {
    showMessage("Could not load customer types: " + error.message, true);
    typeSelect.innerHTML = '<option value="">Unable to load types</option>';
    return false;
  }

  customerTypes = data || [];
  typeSelect.innerHTML = '<option value="">Select Customer Type</option>';

  customerTypes.forEach(type => {
    const option = document.createElement("option");
    option.value = getTypeId(type);
    option.textContent = getTypeName(type);
    typeSelect.appendChild(option);
  });

  return true;
}

function findTypeName(id) {
  const type = customerTypes.find(item =>
    String(getTypeId(item)) === String(id)
  );

  return type ? getTypeName(type) : "Unknown Type";
}

async function loadCustomers() {
  table.innerHTML = '<tr><td colspan="6">Loading customers...</td></tr>';

  const { data, error } = await client
    .from("customer")
    .select("*")
    .order("customer_id", { ascending: true });

  if (error) {
    table.innerHTML = '<tr><td colspan="6">Unable to load customers.</td></tr>';
    showMessage("Customer loading error: " + error.message, true);
    return;
  }

  if (!data || data.length === 0) {
    table.innerHTML = '<tr><td colspan="6">No customers found.</td></tr>';
    return;
  }

  table.innerHTML = "";

  data.forEach(customer => {
    const row = document.createElement("tr");

    const values = [
      customer.customer_id,
      customer.customer_name,
      findTypeName(customer.customer_type_id),
      customer.contact_number,
      customer.address
    ];

    values.forEach(value => {
      const cell = document.createElement("td");
      cell.textContent = value ?? "—";
      row.appendChild(cell);
    });

    const actionCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "actions";

    const editButton = document.createElement("button");
    editButton.textContent = "Edit";
    editButton.className = "secondary";
    editButton.addEventListener("click", () => editCustomer(customer));

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.className = "danger";
    deleteButton.addEventListener("click", () => deleteCustomer(customer));

    actions.append(editButton, deleteButton);
    actionCell.appendChild(actions);
    row.appendChild(actionCell);
    table.appendChild(row);
  });
}

function editCustomer(customer) {
  editingId = customer.customer_id;

  document.getElementById("customerName").value = customer.customer_name || "";
  typeSelect.value = customer.customer_type_id ?? "";
  document.getElementById("contactNumber").value = customer.contact_number || "";
  document.getElementById("address").value = customer.address || "";

  document.getElementById("formTitle").textContent = "Edit Customer";
  document.getElementById("saveButton").textContent = "Update Customer";
  cancelButton.hidden = false;

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetForm() {
  form.reset();
  editingId = null;
  document.getElementById("formTitle").textContent = "Add New Customer";
  document.getElementById("saveButton").textContent = "Save Customer";
  cancelButton.hidden = true;
}

cancelButton.addEventListener("click", resetForm);

form.addEventListener("submit", async event => {
  event.preventDefault();

  const customerData = {
    customer_name: document.getElementById("customerName").value.trim(),
    customer_type_id: Number(typeSelect.value),
    contact_number: document.getElementById("contactNumber").value.trim(),
    address: document.getElementById("address").value.trim()
  };

  if (!customerData.customer_name || !customerData.customer_type_id) {
    showMessage("Please enter a customer name and select a customer type.", true);
    return;
  }

  const saveButton = document.getElementById("saveButton");
  saveButton.disabled = true;
  showMessage(editingId ? "Updating customer..." : "Saving customer...");

  const result = editingId
    ? await client.from("customer").update(customerData).eq("customer_id", editingId)
    : await client.from("customer").insert([customerData]);

  saveButton.disabled = false;

  if (result.error) {
    showMessage("Save failed: " + result.error.message, true);
    return;
  }

  showMessage(editingId ? "Customer updated successfully." : "Customer added successfully.");
  resetForm();
  await loadCustomers();
});

async function deleteCustomer(customer) {
  const confirmed = confirm(
    "Delete " + customer.customer_name + "? This cannot be undone."
  );

  if (!confirmed) return;

  const { error } = await client
    .from("customer")
    .delete()
    .eq("customer_id", customer.customer_id);

  if (error) {
    showMessage("Delete failed: " + error.message, true);
    return;
  }

  showMessage("Customer deleted successfully.");
  await loadCustomers();
}

document.getElementById("logoutLink").addEventListener("click", async event => {
  event.preventDefault();
  await client.auth.signOut();
  window.location.href = "index.html";
});

async function initializeCustomers() {
  const authenticated = await checkSession();
  if (!authenticated) return;

  const typesLoaded = await loadCustomerTypes();
  if (!typesLoaded) return;

  await loadCustomers();
}

initializeCustomers();
