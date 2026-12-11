
const SUPABASE_URL = "https://hmrhkacojocdntbgfinm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mVyRGeyBV1JosyGltzS88Q_3_ZtVyb7";

const client = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

// PROFILE ELEMENTS
const adminEmail = document.getElementById("adminEmail");
const adminId = document.getElementById("adminId");
const profileMessage = document.getElementById("profileMessage");

// PASSWORD ELEMENTS
const passwordForm = document.getElementById("passwordForm");
const newPassword = document.getElementById("newPassword");
const confirmPassword = document.getElementById("confirmPassword");
const changePasswordButton = document.getElementById("changePasswordButton");
const passwordMessage = document.getElementById("passwordMessage");

// LOGOUT
const logoutLink = document.getElementById("logoutLink");

// DISPLAY MESSAGE
function showProfileMessage(message, isError = false) {
    profileMessage.textContent = message;
    profileMessage.style.color = isError ? "#b42318" : "#198754";
}

function showPasswordMessage(message, isError = false) {
    passwordMessage.textContent = message;
    passwordMessage.style.color = isError ? "#b42318" : "#198754";
}

// CHECK AUTHENTICATED ADMIN
async function loadAdminProfile() {
    adminEmail.value = "Loading email...";
    adminId.value = "Loading user ID...";

    try {
        const { data, error } = await client.auth.getUser();

        if (error || !data.user) {
            showProfileMessage(
                "Your session has expired. Please log in again.",
                true
            );

            window.location.replace("index.html");
            return false;
        }

        const user = data.user;

        adminEmail.value = user.email || "No email available";
        adminId.value = user.id || "No user ID available";

        showProfileMessage("Administrator information loaded successfully.");

        return true;

    } catch (error) {
        adminEmail.value = "";
        adminId.value = "";

        showProfileMessage(
            "Unable to load administrator information: " + error.message,
            true
        );

        return false;
    }
}

// CHANGE PASSWORD
passwordForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const password = newPassword.value;
    const confirmation = confirmPassword.value;

    showPasswordMessage("");

    if (!password || !confirmation) {
        showPasswordMessage("Please complete both password fields.", true);
        return;
    }

    if (password.length < 8) {
        showPasswordMessage(
            "Password must contain at least 8 characters.",
            true
        );
        return;
    }

    if (password !== confirmation) {
        showPasswordMessage("Passwords do not match.", true);
        confirmPassword.focus();
        return;
    }

    changePasswordButton.disabled = true;
    changePasswordButton.textContent = "Updating Password...";

    try {
        const { data, error } = await client.auth.updateUser({
            password: password
        });

        if (error) {
            showPasswordMessage(
                "Password update failed: " + error.message,
                true
            );
            return;
        }

        if (data && data.user) {
            passwordForm.reset();

            showPasswordMessage(
                "Your password has been updated successfully."
            );
        }

    } catch (error) {
        showPasswordMessage(
            "An unexpected error occurred: " + error.message,
            true
        );

    } finally {
        changePasswordButton.disabled = false;

        changePasswordButton.innerHTML =
            '<i data-lucide="lock-keyhole"></i> Update Password';

        if (window.lucide) {
            window.lucide.createIcons();
        }
    }
});

// SIGN OUT
logoutLink.addEventListener("click", async function(event) {
    event.preventDefault();

    logoutLink.style.pointerEvents = "none";
    logoutLink.style.opacity = "0.6";

    try {
        const { error } = await client.auth.signOut();

        if (error) {
            showProfileMessage(
                "Sign out failed: " + error.message,
                true
            );

            logoutLink.style.pointerEvents = "auto";
            logoutLink.style.opacity = "1";
            return;
        }

        window.location.replace("index.html");

    } catch (error) {
        showProfileMessage(
            "Unable to sign out: " + error.message,
            true
        );

        logoutLink.style.pointerEvents = "auto";
        logoutLink.style.opacity = "1";
    }
});

// INITIALIZE PROFILE PAGE
async function initializeProfilePage() {
    const { data, error } = await client.auth.getSession();

    if (error || !data.session) {
        window.location.replace("index.html");
        return;
    }

    await loadAdminProfile();
}

initializeProfilePage();
