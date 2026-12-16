# Jeevaniti app — data the app collects (for Play Store "Data safety" and App Store "App Privacy")

Fill the store forms with these answers. Check them against your real setup before submitting.

| Data | Collected? | Why | Shared with | Optional? |
|---|---|---|---|---|
| Name | Yes (consultation account) | Booking | Not shared | Required for booking |
| Phone number | Yes | Account, SMS codes | MSG91 (sends the SMS) | Required for booking |
| Birth date, time, place | **No** — Kundali is calculated on the phone and not uploaded | — | — | — |
| Consultation topic and messages | Yes | Booking support | Not shared | Required for booking |
| Payment info | No card data stored by Jeevaniti; Razorpay handles payment | Payment | Razorpay | Required to pay |
| Purchase history (consultations) | Yes | Bookings, refunds | Not shared | — |
| Shop orders | Handled by Shopify checkout | Orders | Shopify / Shiprocket | — |
| Voice (microphone) | Only while using Drishti AI by voice, inside the Drishti page | AI chat | Drishti service | Optional |
| Crash logs | Yes (error text, app version, Android/iOS) | Fix bugs | Not shared | — |
| Device push token | Yes, if notifications allowed | Booking alerts | Expo push service, Google/Apple | Optional |

- Data is encrypted in transit (HTTPS). Passwords are hashed (scrypt). Payment keys are encrypted on the server.
- Users can delete their account in the app: Profile > Consultation account & bookings > Account & privacy > Delete my account.
- Account deletion URL for Play Console: give the privacy policy page and say deletion is in the app; or add a contact address for deletion requests.
- Target audience: adults (18+). Not designed for children.
