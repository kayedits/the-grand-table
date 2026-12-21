
// ==========================================
// THE GRAND TABLE - ADMIN DASHBOARD
// ==========================================

// SUPABASE CONNECTION
const SUPABASE_URL = "https://ouqqpmruxfgfqjqtzggk.supabase.co";
const SUPABASE_KEY = "sb_publishable_XMfxGkGPlg88bvbH9WunxQ_YRjDOREc";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// PAGE ELEMENTS
const loginSection = document.getElementById("login-section");
const dashboardSection = document.getElementById("dashboard-section");
const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");
const logoutButton = document.getElementById("logout-button");
const reservationsList = document.getElementById("reservations-list");

let bookings = [];


// ==========================================
// SAFELY DISPLAY CUSTOMER INFORMATION
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}


// ==========================================
// SHOW DASHBOARD
// ==========================================

function showDashboard() {
    loginSection.hidden = true;
    dashboardSection.hidden = false;
}


// ==========================================
// SHOW LOGIN SCREEN
// ==========================================

function showLogin() {
    dashboardSection.hidden = true;
    loginSection.hidden = false;
}


// ==========================================
// ADMINISTRATOR LOGIN
// ==========================================

loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const email = document.getElementById("admin-email").value.trim();
    const password = document.getElementById("admin-password").value;

    const button = loginForm.querySelector('button[type="submit"]');

    button.disabled = true;
    button.textContent = "Signing in...";
    loginMessage.textContent = "";

    try {
        const { error } = await supabaseClient.auth.signInWithPassword({
            email,
            password
        });

        if (error) throw error;

        loginForm.reset();
        showDashboard();
        await loadBookings();

    } catch (error) {
        console.error("Login error:", error);
        loginMessage.textContent = error.message;

    } finally {
        button.disabled = false;
        button.textContent = "Sign In";
    }
});


// ==========================================
// LOAD RESERVATIONS FROM SUPABASE
// ==========================================

async function loadBookings() {
    reservationsList.innerHTML = "<p>Loading reservations...</p>";

    const { data, error } = await supabaseClient
        .from("bookings")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        reservationsList.innerHTML =
            "<p>Could not load reservations. Please try again.</p>";

        console.error("Booking loading error:", error);
        return;
    }

    bookings = data || [];

    updateStatistics();
    displayBookings();
}


// ==========================================
// UPDATE DASHBOARD STATISTICS
// ==========================================

function updateStatistics() {
    document.getElementById("total-bookings").textContent =
        bookings.length;

    document.getElementById("pending-bookings").textContent =
        bookings.filter(booking => booking.status === "pending").length;

    document.getElementById("confirmed-bookings").textContent =
        bookings.filter(booking => booking.status === "confirmed").length;

    document.getElementById("cancelled-bookings").textContent =
        bookings.filter(booking => booking.status === "cancelled").length;
}


// ==========================================
// DISPLAY ALL RESERVATIONS
// ==========================================

function displayBookings() {
    if (bookings.length === 0) {
        reservationsList.innerHTML = "<p>No reservations found yet.</p>";
        return;
    }

    reservationsList.innerHTML = bookings.map(booking => `
        <article class="booking-card">

            <h3>${escapeHTML(booking.customer_name)}</h3>

            <p><strong>Email:</strong> ${escapeHTML(booking.email)}</p>

            <p><strong>Phone:</strong> ${escapeHTML(booking.phone)}</p>

            <p><strong>Date:</strong> ${escapeHTML(booking.booking_date)}</p>

            <p><strong>Time:</strong> ${escapeHTML(booking.booking_time)}</p>

            <p><strong>Guests:</strong> ${escapeHTML(booking.guests)}</p>

            <p><strong>Special requests:</strong>
                ${escapeHTML(booking.special_requests || "None")}
            </p>

            <p><strong>Current status:</strong>
                ${escapeHTML(booking.status)}
            </p>

            <div class="booking-actions">

                <select
                    class="booking-status"
                    data-id="${escapeHTML(booking.id)}"
                >
                    <option value="pending" ${booking.status === "pending" ? "selected" : ""}>
                        Pending
                    </option>

                    <option value="confirmed" ${booking.status === "confirmed" ? "selected" : ""}>
                        Confirmed
                    </option>

                    <option value="cancelled" ${booking.status === "cancelled" ? "selected" : ""}>
                        Cancelled
                    </option>
                </select>

                <button
                    class="save-status"
                    data-id="${escapeHTML(booking.id)}"
                >
                    Save Status
                </button>

            </div>

        </article>
    `).join("");
}


// ==========================================
// UPDATE RESERVATION STATUS
// ==========================================

reservationsList.addEventListener("click", async function(event) {

    const button = event.target.closest(".save-status");

    if (!button) return;

    const bookingId = button.dataset.id;

    const statusSelect = reservationsList.querySelector(
        `.booking-status[data-id="${CSS.escape(bookingId)}"]`
    );

    if (!statusSelect) return;

    const newStatus = statusSelect.value;

    const existingBooking = bookings.find(
        booking => String(booking.id) === String(bookingId)
    );

    if (!existingBooking) return;

    if (existingBooking.status === newStatus) {
        alert("This reservation already has that status.");
        return;
    }

    button.disabled = true;
    button.textContent = "Saving...";

    try {

        // STEP 1: UPDATE THE DATABASE

        const { error: updateError } = await supabaseClient
            .from("bookings")
            .update({ status: newStatus })
            .eq("id", bookingId);

        if (updateError) {
            throw updateError;
        }


        // STEP 2: SEND EMAIL FOR CONFIRMED OR CANCELLED

        let notificationMessage = "Reservation status updated successfully.";

        if (newStatus === "confirmed" || newStatus === "cancelled") {

            const { data: emailResult, error: emailError } =
                await supabaseClient.functions.invoke(
                    "send-booking-status-email",
                    {
                        body: {
                            booking_id: bookingId,
                            status: newStatus
                        }
                    }
                );

            if (emailError || !emailResult?.success) {

                console.error(
                    "Notification error:",
                    emailError || emailResult
                );

                notificationMessage =
                    "Reservation status was updated, but the customer email could not be confirmed. Please check the email function.";

            } else {

                notificationMessage =
                    `Reservation updated to ${newStatus.toUpperCase()} and the customer email was accepted by the email service.`;
            }
        }


        // STEP 3: REFRESH THE DASHBOARD

        await loadBookings();

        alert(notificationMessage);


    } catch (error) {

        console.error("Reservation update error:", error);

        alert(
            "The reservation update could not be completed. Please refresh the dashboard and check the booking status."
        );

    } finally {

        button.disabled = false;
        button.textContent = "Save Status";
    }

});


// ==========================================
// ADMINISTRATOR LOGOUT
// ==========================================

logoutButton.addEventListener("click", async function() {

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert("Could not log out. Please try again.");
        return;
    }

    bookings = [];
    showLogin();

});


// ==========================================
// CHECK WHETHER ADMIN IS ALREADY SIGNED IN
// ==========================================

async function checkLogin() {

    const { data, error } = await supabaseClient.auth.getSession();

    if (error) {
        console.error("Session error:", error);
        showLogin();
        return;
    }

    if (data.session) {

        showDashboard();
        await loadBookings();

    } else {

        showLogin();
    }
}


// START THE ADMIN DASHBOARD

checkLogin();
