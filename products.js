
const SUPABASE_URL = "https://hmrhkacojocdntbgfinm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mVyRGeyBV1JosyGltzS88Q_3_ZtVyb7";

const form = document.getElementById("productForm");
const table = document.getElementById("productTable");
const message = document.getElementById("message");
const categorySelect = document.getElementById("categorySelect");
const cancelButton = document.getElementById("cancelEditButton");
const formTitle = document.getElementById("formTitle");
const saveButton = document.getElementById("saveButton");

const productImageInput = document.getElementById("productImage");
const productImagePreview = document.getElementById("productImagePreview");
const productImagePreviewWrap = document.getElementById("productImagePreviewWrap");
const clearProductImageBtn = document.getElementById("clearProductImage");

let client = null;
let categories = [];
let products = [];
let editingId = null;
let isSaving = false;
let selectedImageDataUrl = null;

function showMessage(text, isError = false) {
    if (!message) return;

    message.textContent = text;
    message.style.color = isError ? "#b42318" : "#ea580c";
}

function showTableMessage(text) {
    if (table) {
        table.innerHTML = `<tr><td colspan="8">${text}</td></tr>`;
    }
}

function normalizeProductName(name) {
    return String(name || "")
        .trim()
        .replace(/\s+/g, " ")
        .toLowerCase();
}

async function checkSession() {
    const { data, error } = await client.auth.getSession();

    if (error || !data.session) {
        window.location.href = "index.html";
        return false;
    }

    return true;
}

async function loadCategories() {
    categorySelect.innerHTML =
        '<option value="">Loading categories...</option>';

    const { data, error } = await client
        .from("category")
        .select("*");

    if (error) {
        categorySelect.innerHTML =
            '<option value="">Unable to load categories</option>';

        showMessage("Category error: " + error.message, true);
        return false;
    }

    categories = data || [];

    categorySelect.innerHTML =
        '<option value="">Select Category</option>';

    categories.forEach(category => {
        const id = category.category_id ?? category.id;
        const name =
            category.category_name ??
            category.category ??
            category.name ??
            "Category " + id;

        const option = document.createElement("option");
        option.value = String(id);
        option.textContent = name;

        categorySelect.appendChild(option);
    });

    return true;
}

function getCategoryName(id) {
    const category = categories.find(item =>
        String(item.category_id ?? item.id) === String(id)
    );

    if (!category) return "—";

    return (
        category.category_name ??
        category.category ??
        category.name ??
        "—"
    );
}

function resetForm() {
    form.reset();
    editingId = null;
    setImagePreview(null);

    formTitle.innerHTML =
        '<i data-lucide="package-plus"></i> Add New Product';

    saveButton.innerHTML =
        '<i data-lucide="save"></i> Save Product';

    cancelButton.hidden = true;

    if (window.lucide) {
        lucide.createIcons();
    }
}

function setImagePreview(src) {
    if (src) {
        selectedImageDataUrl = src;
        productImagePreview.src = src;
        productImagePreviewWrap.style.display = "flex";
    } else {
        selectedImageDataUrl = null;

        if (productImagePreview) {
            productImagePreview.src = "";
        }

        if (productImagePreviewWrap) {
            productImagePreviewWrap.style.display = "none";
        }

        if (productImageInput) {
            productImageInput.value = "";
        }
    }
}

function resizeImageToDataUrl(file, maxWidth = 600) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
            const img = new Image();

            img.onload = () => {
                const scale = img.width > maxWidth
                    ? maxWidth / img.width
                    : 1;

                const canvas = document.createElement("canvas");
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);

                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

                resolve(canvas.toDataURL("image/jpeg", 0.8));
            };

            img.onerror = reject;
            img.src = reader.result;
        };

        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

if (productImageInput) {
    productImageInput.addEventListener("change", async function () {
        const file = this.files && this.files[0];

        if (!file) return;

        try {
            const dataUrl = await resizeImageToDataUrl(file);
            setImagePreview(dataUrl);
        } catch (error) {
            showMessage("Could not read image file.", true);
        }
    });
}

if (clearProductImageBtn) {
    clearProductImageBtn.addEventListener("click", function () {
        setImagePreview(null);
    });
}

function saveLocalProductImage(productName, dataUrl) {
    try {
        const map = JSON.parse(
            localStorage.getItem("kantobites_product_images") || "{}"
        );

        if (dataUrl) {
            map[productName] = dataUrl;
        } else {
            delete map[productName];
        }

        localStorage.setItem(
            "kantobites_product_images",
            JSON.stringify(map)
        );
    } catch (error) {
        console.warn("Could not save product image locally:", error);
    }
}

function getLocalProductImage(productName) {
    try {
        const map = JSON.parse(
            localStorage.getItem("kantobites_product_images") || "{}"
        );

        return map[productName] || null;
    } catch (error) {
        return null;
    }
}

function editProduct(product) {
    if (!product) {
        showMessage("Product not found.", true);
        return;
    }

    document.getElementById("productName").value =
        product.product_name ?? "";

    categorySelect.value = String(product.category_id ?? "");

    document.getElementById("unit").value =
        product.unit_of_measurement ?? "";

    document.getElementById("retailPrice").value =
        product.retail_price ?? "";

    document.getElementById("bulkPrice").value =
        product.bulk_price ?? "";

    document.getElementById("availability").value =
        product.availability_status ?? "Available";

    setImagePreview(
        product.image_url ||
        getLocalProductImage(product.product_name) ||
        null
    );

    editingId = product.product_id;

    formTitle.textContent = "Edit Product";
    saveButton.textContent = "Update Product";
    cancelButton.hidden = false;

    showMessage("Editing: " + product.product_name);

    form.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    document.getElementById("productName").focus({
        preventScroll: true
    });
}

function createCell(value) {
    const cell = document.createElement("td");
    cell.textContent = value ?? "—";
    return cell;
}

function createActionButton(label, action, productId, className) {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = label;
    button.className = className;
    button.dataset.action = action;
    button.dataset.productId = String(productId);

    return button;
}

async function loadProducts() {
    showTableMessage("Loading products...");

    const { data, error } = await client
        .from("product")
        .select("*")
        .order("product_id", { ascending: true });

    if (error) {
        showTableMessage("Unable to load products.");
        showMessage("Product error: " + error.message, true);
        return false;
    }

    products = data || [];
    table.innerHTML = "";

    if (products.length === 0) {
        showTableMessage("No products found.");
        return true;
    }

    products.forEach(product => {
        const row = document.createElement("tr");

        row.appendChild(createCell(product.product_id));
        row.appendChild(createCell(product.product_name));
        row.appendChild(createCell(getCategoryName(product.category_id)));
        row.appendChild(createCell(product.unit_of_measurement));

        row.appendChild(createCell(
            product.retail_price == null
                ? "—"
                : "₱" + product.retail_price
        ));

        row.appendChild(createCell(
            product.bulk_price == null
                ? "—"
                : "₱" + product.bulk_price
        ));

        row.appendChild(createCell(product.availability_status));

        const actionCell = document.createElement("td");

        const editButton = createActionButton(
            "Edit",
            "edit",
            product.product_id,
            "secondary"
        );

        const deleteButton = createActionButton(
            "Delete",
            "delete",
            product.product_id,
            "danger"
        );

        actionCell.append(editButton, deleteButton);
        row.appendChild(actionCell);
        table.appendChild(row);
    });

    return true;
}

async function deleteProduct(product) {
    const confirmed = confirm(
        "Are you sure you want to delete " +
        product.product_name +
        "?\n\nIf this product is connected to inventory, Supabase may prevent deletion to protect your records."
    );

    if (!confirmed) return;

    const { error } = await client
        .from("product")
        .delete()
        .eq("product_id", product.product_id);

    if (error) {
        const isForeignKeyError =
            error.code === "23503" ||
            error.message.toLowerCase().includes("foreign key constraint");

        if (isForeignKeyError) {
            showMessage(
                "Cannot delete this product because it is linked to Inventory. Keep the record and set its availability to Sold Out if you no longer offer it.",
                true
            );
        } else {
            showMessage("Delete error: " + error.message, true);
        }

        return;
    }

    if (String(editingId) === String(product.product_id)) {
        resetForm();
    }

    await loadProducts();
    showMessage("Product deleted successfully.");
}

table.addEventListener("click", async function (event) {
    const target = event.target instanceof Element
        ? event.target
        : event.target.parentElement;

    if (!target) return;

    const button = target.closest("button[data-action]");

    if (!button || !table.contains(button)) return;

    event.preventDefault();
    event.stopPropagation();

    const productId = button.dataset.productId;

    const product = products.find(item =>
        String(item.product_id) === String(productId)
    );

    if (!product) {
        showMessage("Selected product could not be found.", true);
        return;
    }

    if (button.dataset.action === "edit") {
        editProduct(product);
        return;
    }

    if (button.dataset.action === "delete") {
        await deleteProduct(product);
    }
});

cancelButton.addEventListener("click", function (event) {
    event.preventDefault();

    resetForm();
    showMessage("Edit cancelled.");
});

form.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (isSaving) return;

    const productData = {
        product_name:
            document.getElementById("productName").value.trim(),

        category_id:
            Number(categorySelect.value),

        unit_of_measurement:
            document.getElementById("unit").value.trim(),

        retail_price:
            Number(document.getElementById("retailPrice").value),

        bulk_price:
            document.getElementById("bulkPrice").value === ""
                ? null
                : Number(document.getElementById("bulkPrice").value),

        availability_status:
            document.getElementById("availability").value,

        image_url:
            selectedImageDataUrl || null
    };

    if (
        !productData.product_name ||
        !productData.category_id ||
        !productData.unit_of_measurement
    ) {
        showMessage("Please complete all required fields.", true);
        return;
    }

    if (
        !Number.isFinite(productData.retail_price) ||
        productData.retail_price < 0 ||
        (
            productData.bulk_price !== null &&
            (
                !Number.isFinite(productData.bulk_price) ||
                productData.bulk_price < 0
            )
        )
    ) {
        showMessage("Please enter valid product prices.", true);
        return;
    }

    isSaving = true;
    saveButton.disabled = true;

    try {
        const { data: existingProducts, error: checkError } = await client
            .from("product")
            .select("product_id, product_name");

        if (checkError) {
            showMessage("Validation error: " + checkError.message, true);
            return;
        }

        const newName = normalizeProductName(productData.product_name);

        const hasDuplicate = (existingProducts || []).some(item => {
            const sameName =
                normalizeProductName(item.product_name) === newName;

            const isDifferentProduct =
                editingId === null ||
                String(item.product_id) !== String(editingId);

            return sameName && isDifferentProduct;
        });

        if (hasDuplicate) {
            showMessage(
                "A product with this name already exists.",
                true
            );
            return;
        }

        let result;

        if (editingId !== null) {
            result = await client
                .from("product")
                .update(productData)
                .eq("product_id", editingId)
                .select("product_id")
                .maybeSingle();
        } else {
            result = await client
                .from("product")
                .insert([productData])
                .select("product_id")
                .maybeSingle();
        }

        if (
            result.error &&
            result.error.message &&
            result.error.message.includes("image_url")
        ) {
            const { image_url, ...fallbackData } = productData;

            if (editingId !== null) {
                result = await client
                    .from("product")
                    .update(fallbackData)
                    .eq("product_id", editingId)
                    .select("product_id")
                    .maybeSingle();
            } else {
                result = await client
                    .from("product")
                    .insert([fallbackData])
                    .select("product_id")
                    .maybeSingle();
            }
        }

        if (result.error) {
            showMessage("Save error: " + result.error.message, true);
            return;
        }

        if (!result.data) {
            showMessage(
                "No product was updated. Please check your Supabase permissions.",
                true
            );
            return;
        }

        saveLocalProductImage(
            productData.product_name,
            selectedImageDataUrl
        );

        const wasEditing = editingId !== null;

        resetForm();

        const loaded = await loadProducts();

        if (loaded) {
            showMessage(
                wasEditing
                    ? "Product updated successfully."
                    : "Product added successfully."
            );
        }

    } catch (error) {
        showMessage("Error: " + error.message, true);
        console.error("Product save error:", error);

    } finally {
        isSaving = false;
        saveButton.disabled = false;
    }
});

const logoutLink = document.getElementById("logoutLink");

if (logoutLink) {
    logoutLink.addEventListener("click", async function (event) {
        event.preventDefault();

        await client.auth.signOut();
        window.location.href = "index.html";
    });
}

async function initializeProductsPage() {
    if (!form || !table || !categorySelect) {
        console.error("Required product page elements are missing.");
        return;
    }

    if (!window.supabase || !window.supabase.createClient) {
        showTableMessage("Supabase library failed to load.");

        showMessage(
            "Supabase library is not available. Check your internet connection and reload.",
            true
        );

        return;
    }

    client = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY
    );

    try {
        const authenticated = await checkSession();

        if (!authenticated) return;

        const categoriesLoaded = await loadCategories();
        const productsLoaded = await loadProducts();

        if (categoriesLoaded && productsLoaded) {
            showMessage("Products loaded successfully.");
        }

    } catch (error) {
        showTableMessage("Unable to initialize Products page.");

        showMessage(
            "Initialization error: " + error.message,
            true
        );

        console.error("Products initialization error:", error);
    }
}

initializeProductsPage();
