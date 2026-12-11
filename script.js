
const SUPABASE_URL = "https://hmrhkacojocdntbgfinm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_mVyRGeyBV1JosyGltzS88Q_3_ZtVyb7";

const client = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const togglePassword = document.getElementById("togglePassword");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const loginButton = loginForm.querySelector('button[type="submit"]');

let recoveryMode = false;

function setRecoveryMode(enabled) {
    recoveryMode = enabled;

    document.querySelector(".welcome-text h2").textContent =
        enabled ? "Create New Password" : "Welcome back!";

    document.querySelector(".welcome-text p").textContent =
        enabled
            ? "Enter your new administrator password."
            : "Please sign in to access your account.";

    document.querySelector('label[for="password"]').textContent =
        enabled ? "New Password" : "Password";

    emailInput.disabled = enabled;
    emailInput.required = !enabled;

    passwordInput.value = "";
    passwordInput.placeholder = enabled
        ? "Enter your new password"
        : "Enter your password";

    passwordInput.autocomplete = enabled
        ? "new-password"
        : "current-password";

    loginButton.innerHTML = enabled
        ? "Update Password"
        : 'Sign In <span>→</span>';

    loginMessage.textContent = enabled
        ? "Password recovery verified."
        : "";
}

// Show or hide password
togglePassword.addEventListener("click", function () {
    const isHidden = passwordInput.type === "password";

    passwordInput.type = isHidden ? "text" : "password";
    togglePassword.textContent = isHidden ? "Hide" : "Show";
});

// Detect password recovery session
client.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") {
        setRecoveryMode(true);
    }
});

// Login or update password
loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const password = passwordInput.value;

    loginButton.disabled = true;
    loginMessage.textContent = recoveryMode
        ? "Updating password..."
        : "Signing in...";

    try {
        if (recoveryMode) {
            const { error } = await client.auth.updateUser({
                password: password
            });

            if (error) throw error;

            await client.auth.signOut();

            emailInput.disabled = false;
            emailInput.value = "";
            loginForm.reset();

            setRecoveryMode(false);

            loginMessage.textContent =
                "Password updated successfully. You can now sign in.";

        } else {
            const email = emailInput.value.trim();

            const { data, error } = await client.auth.signInWithPassword({
                email,
                password
            });

            if (error) throw error;

            loginMessage.textContent =
                "Login successful! Opening dashboard...";

            console.log("Authenticated user:", data.user.id);

            window.location.href = "dashboard.html";
        }

    } catch (error) {
        loginMessage.textContent = error.message;
    } finally {
        loginButton.disabled = false;
    }
});
