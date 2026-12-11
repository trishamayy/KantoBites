
const { createClient } = require("@supabase/supabase-js");
const readline = require("readline/promises");

async function main() {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    try {
        const url = process.env.SUPABASE_URL;
        const key = process.env.SUPABASE_SECRET_KEY;

        if (!url || !key) {
            throw new Error("Missing Supabase credentials in .env");
        }

        const supabase = createClient(url, key);

        const userId = (
            await rl.question("Enter existing admin User ID: ")
        ).trim();

        const newPassword = await rl.question(
            "Enter your new password (8 characters minimum): "
        );

        if (!userId || newPassword.length < 8) {
            throw new Error("Invalid User ID or password length.");
        }

        const confirm = await rl.question(
            "Confirm password update? Type YES: "
        );

        if (confirm !== "YES") {
            console.log("Password update cancelled.");
            return;
        }

        const { data, error } =
            await supabase.auth.admin.updateUserById(
                userId,
                { password: newPassword }
            );

        if (error) throw error;

        console.log(
            "Password successfully updated for:",
            data.user.email
        );
    } finally {
        rl.close();
    }
}

main().catch(error => console.error("Error:", error.message));
