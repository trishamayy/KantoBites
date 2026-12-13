
const SUPABASE_URL = "https://hmrhkacojocdntbgfinm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mVyRGeyBV1JosyGltzS88Q_3_ZtVyb7";

const AUTHORIZED_ADMIN_UID = "50304e72-eeae-4887-b63e-f0963ea48ef2";

const client = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

const inventoryTable = document.getElementById("inventoryTable");
const message = document.getElementById("message");
const refreshButton = document.getElementById("refreshButton");

const totalItems = document.getElementById("totalItems");
const totalUnits = document.getElementById("totalUnits");
const lowStockCount = document.getElementById("lowStockCount");

const params = new URLSearchParams(window.location.search);
const lowStockFilter = params.get("filter") === "low-stock";
const requestedProductId = params.get("product_id");

const productIdFilter =
    requestedProductId && /^\d+$/.test(requestedProductId)
        ? Number(requestedProductId)
        : null;

function showMessage(text) {
    if (message) message.textContent = text;
}

function updateSummary(data) {
    totalItems.textContent = data.length;

    const units = data.reduce((sum, item) => {
        return sum + Number(item.quantity_available || 0);
    }, 0);

    const lowStock = data.filter(item => {
        return Number(item.quantity_available || 0) <=
            Number(item.low_stock_level ?? 10);
    }).length;

    totalUnits.textContent = units;
    lowStockCount.textContent = lowStock;
}

function getStatus(quantity, lowStock) {
    if (quantity <= 0) {
        return { text: "Sold Out", className: "soldout" };
    }

    if (quantity <= lowStock) {
        return { text: "Limited", className: "limited" };
    }

    return { text: "Available", className: "available" };
}

function showFilterNotice() {
    const existing = document.getElementById("inventoryFilterNotice");

    if (existing) existing.remove();

    if (!lowStockFilter && productIdFilter === null) return;

    const notice = document.createElement("div");
    notice.id = "inventoryFilterNotice";

    notice.style.margin = "12px 0";
    notice.style.padding = "12px";
    notice.style.background = "#eaf5ed";
    notice.style.borderRadius = "8px";

    notice.textContent = lowStockFilter
        ? "Showing low-stock products. "
        : `Showing inventory for Product ID ${productIdFilter}. `;

    const link = document.createElement("a");

    link.href = "inventory.html";
    link.textContent = "View all inventory";

    // ORANGE LINK COLOR
    link.style.setProperty("color", "#E67E22", "important");
    link.style.setProperty("font-weight", "700", "important");
    link.style.setProperty("text-decoration", "none", "important");
    link.style.setProperty("cursor", "pointer", "important");

    // HOVER COLOR
    link.addEventListener("mouseenter", () => {
        link.style.setProperty("color", "#D35400", "important");
        link.style.setProperty("text-decoration", "underline", "important");
    });

    // NORMAL COLOR
    link.addEventListener("mouseleave", () => {
        link.style.setProperty("color", "#E67E22", "important");
        link.style.setProperty("text-decoration", "none", "important");
    });

    notice.appendChild(link);

    inventoryTable.closest("table")?.before(notice);
}

async function loadInventory() {
    showMessage("Loading inventory...");

    inventoryTable.innerHTML =
        '<tr><td colspan="6">Loading records...</td></tr>';

    if (refreshButton) {
        refreshButton.disabled = true;
        refreshButton.textContent = "Loading...";
    }

    try {
        // CHECK ADMIN SESSION
        const { data: sessionData, error: sessionError } =
            await client.auth.getSession();

        if (sessionError) {
            throw new Error("Session error: " + sessionError.message);
        }

        const session = sessionData.session;

        if (!session) {
            window.location.href = "index.html";
            return;
        }

        const currentUID = session.user.id;

        console.log("Current Admin UID:", currentUID);
        console.log("Authorized Admin UID:", AUTHORIZED_ADMIN_UID);

        if (currentUID !== AUTHORIZED_ADMIN_UID) {
            throw new Error(
                "Admin account mismatch. Current UID: " + currentUID
            );
        }

        showMessage("Admin verified. Loading inventory records...");

        // LOAD INVENTORY
        const {
            data: inventoryData,
            error: inventoryError,
            count
        } = await client
            .from("inventory")
            .select(
                "inventory_id, product_id, quantity_available, low_stock_level, last_updated",
                { count: "exact" }
            )
            .order("product_id", { ascending: true });

        if (inventoryError) {
            throw new Error(
                "Inventory database error: " + inventoryError.message
            );
        }

        const allData = inventoryData || [];

        console.log("Inventory records returned:", allData.length);
        console.log("Inventory exact count:", count);
        console.log("Inventory data:", allData);

        // LOAD PRODUCT NAMES
        const { data: products, error: productError } =
            await client
                .from("product")
                .select("product_id, product_name");

        if (productError) {
            console.error("Product names error:", productError.message);
        }

        const productNames = new Map(
            (products || []).map(product => [
                Number(product.product_id),
                product.product_name
            ])
        );

        updateSummary(allData);

        // APPLY FILTERS
        let filteredData = allData;

        if (lowStockFilter) {
            filteredData = filteredData.filter(item =>
                Number(item.quantity_available || 0) <=
                Number(item.low_stock_level ?? 10)
            );
        }

        if (productIdFilter !== null) {
            filteredData = filteredData.filter(item =>
                Number(item.product_id) === productIdFilter
            );
        }

        showFilterNotice();

        // NO RECORDS
        if (filteredData.length === 0) {
            inventoryTable.innerHTML =
                '<tr><td colspan="6">No matching inventory records found.</td></tr>';

            showMessage(
                allData.length === 0
                    ? "Admin verified, but Supabase returned 0 inventory records. Check the inventory SELECT policy."
                    : "No matching inventory records found."
            );

            return;
        }

        // DISPLAY INVENTORY
        inventoryTable.innerHTML = "";

        filteredData.forEach(item => {
            const quantity = Number(item.quantity_available || 0);
            const lowStock = Number(item.low_stock_level ?? 10);
            const status = getStatus(quantity, lowStock);

            const row = document.createElement("tr");

            const values = [
                item.product_id,
                productNames.get(Number(item.product_id)) ||
                    "Product ID " + item.product_id,
                quantity,
                lowStock,
                status.text,
                item.last_updated
                    ? new Date(item.last_updated).toLocaleString("en-PH")
                    : "—"
            ];

            values.forEach((value, index) => {
                const cell = document.createElement("td");

                if (index === 4) {
                    const badge = document.createElement("span");
                    badge.className = "status " + status.className;
                    badge.textContent = status.text;
                    cell.appendChild(badge);
                } else {
                    cell.textContent = value ?? "—";
                }

                row.appendChild(cell);
            });

            inventoryTable.appendChild(row);
        });

        showMessage(
            productError
                ? `Inventory loaded: ${filteredData.length} record(s). Product names could not be loaded.`
                : `Inventory loaded successfully. ${filteredData.length} record(s) displayed.`
        );

    } catch (error) {
        console.error("Inventory loading failed:", error);

        inventoryTable.innerHTML =
            '<tr><td colspan="6">Unable to load inventory. Check the message above.</td></tr>';

        updateSummary([]);

        showMessage(error.message || "An unexpected error occurred.");

    } finally {
        if (refreshButton) {
            refreshButton.disabled = false;
            refreshButton.textContent = "Refresh Inventory";
        }
    }
}

// REFRESH BUTTON
if (refreshButton) {
    refreshButton.addEventListener("click", loadInventory);
}

// SIGN OUT
const logoutLink = document.getElementById("logoutLink");

if (logoutLink) {
    logoutLink.addEventListener("click", async event => {
        event.preventDefault();

        await client.auth.signOut();

        window.location.href = "index.html";
    });
}

// INITIAL LOAD
loadInventory();
