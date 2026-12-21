
const SUPABASE_URL = "https://ouqqpmruxfgfqjqtzggk.supabase.co";

const SUPABASE_KEY = "sb_publishable_XMfxGkGPlg88bvbH9WunxQ_YRjDOREc";

const bookingForm = document.getElementById("booking-form");

bookingForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const submitButton = bookingForm.querySelector('button[type="submit"]');

    if (submitButton.disabled) return;

    submitButton.disabled = true;
    submitButton.textContent = "Submitting...";

    const booking = {
        customer_name: document.getElementById("customer_name").value.trim(),
        email: document.getElementById("email").value.trim(),
        phone: document.getElementById("phone").value.trim(),
        booking_date: document.getElementById("booking_date").value,
        booking_time: document.getElementById("booking_time").value,
        guests: Number(document.getElementById("guests").value),
        special_requests: document.getElementById("special_requests").value.trim(),
        status: "pending"
    };

    try {
        // STEP 1: SAVE THE RESERVATION
        const response = await fetch(`${SUPABASE_URL}/rest/v1/bookings`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "apikey": SUPABASE_KEY,
                "Authorization": `Bearer ${SUPABASE_KEY}`,
                "Prefer": "return=minimal"
            },
            body: JSON.stringify(booking)
        });

        if (!response.ok) {
            throw new Error(await response.text());
        }

        // STEP 2: SEND THE EMAIL NOTIFICATION
        try {
            const emailResponse = await fetch(
                `${SUPABASE_URL}/functions/v1/send-booking-email`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "apikey": SUPABASE_KEY,
                        "Authorization": `Bearer ${SUPABASE_KEY}`
                    },
                    body: JSON.stringify(booking)
                }
            );

            if (!emailResponse.ok) {
                const errorDetails = await emailResponse.text();
                console.error("Email notification failed:", errorDetails);
            } else {
                console.log("Booking notification accepted by email service.");
            }

        } catch (emailError) {
            console.error("Email notification error:", emailError);
        }

        // STEP 3: CONFIRM THE BOOKING
        alert("Your reservation has been submitted successfully!");

        bookingForm.reset();

    } catch (error) {
        console.error("Booking error:", error);

        alert("Sorry, we couldn't submit your reservation. Please try again.");

    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Confirm Reservation";
    }
});
