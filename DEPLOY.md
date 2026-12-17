V7.11 - App startup / India location asset fix (App 1.5.10)

1. Keep your existing V7.9 admin server running. Do not import or reset any admin data.
2. Extract this ZIP into a new V7.11 folder.
3. Double-click Build-Android.cmd and choose your Wi-Fi address. The build downloads and prepares the India dataset if needed. Keep the command window open; the full dataset is required.
4. Open the NEW EAS build link and install the new APK over the previous app. Do not clear data or uninstall unless you have backed up anything important.
5. Open the app, then check Kundali > Birthplace > State > Search. Test with airplane mode if the app is already available; the location search itself uses bundled files.

Changes: 36 GeoNames state/UT location payloads are packaged as separate static text assets instead of JS JSON modules. The selected state's data is read asynchronously only in the birthplace picker, with loading, error and retry states. Search avoids Unicode-property regexp syntax. No server, payments, content or Shopify settings changed.
The full GeoNames file is generated during build; this source ZIP contains only seed data. GeoNames coverage is not guaranteed for every settlement. Manual birthplace entry remains available.
Verification: offline location unit tests pass; full EAS/Android runtime has not been verified here. The actual crash cause needs device logs if the issue persists.


---

Older release notes (historical; follow the V7.11 instructions above):

# Deployment and verification

This package runs a single Node.js service serving both the browser admin and the mobile API. Keep one instance with a persistent SQLite volume. No Shopify admin token is embedded. The storefront's public catalog is read directly. A product hidden here may still be reachable from Shopify itself. Existing website customers and orders are not imported. Consultation registration uses a self-reported phone and password, separate from Shopify and the local profile. Messages are between the customer and admin team. Calls, SMS OTP, consultation billing, automated alerts, account recovery and push notifications are not included.

## Remote server

Build the Dockerfile under server/ on your host, attach a persistent volume at /data writable by the node user and set ADMIN_KEY via your host's secret manager to a unique random secret of at least 32 bytes. Keep the same key between restarts. Terminate TLS at a reverse proxy on your own domain, restrict direct access to port 4317 and enable HTTPS. Configure request limits, backups and restore testing. The service binds to HOST and PORT. GET /health checks availability. Do not deploy any test database. Use the HTTPS origin without a path for both admin and API.

Once the host is reachable, open Windows CMD in the package root and replace the example with your actual HTTPS address.

    set JEEVANITI_URL=https://your-domain.example
    Build-Android.cmd

The address is compiled into the mobile app. configure.cjs disables cleartext for HTTPS builds. For iOS, set JEEVANITI_URL and run node configure.cjs from the root, then cd Jeevaniti, npm ci and npx eas-cli@28.3.1 build --platform ios --profile preview. Apple signing and registered test devices are required. Keep the existing application identifiers and Expo project. Internal preview builds do not publish to stores.

## Checks before launch

Run node --test server/test.js. From Jeevaniti run npm ci, npm test and npx expo export --platform all. Automated tests mock native WebViews and permissions. Test the signed updates on real devices, including Shopify authentication, payment methods, order confirmation and Back. Embedded checkout can block external apps, unsupported domains and some UPI or bank flows. Confirm in Shopify before paying again. Use a test order only. Review dependency warnings, customer privacy disclosures, deletion and recovery, profile accuracy and role management before accepting customer data. Remove local test accounts and rotate the owner key before public deployment. Stop the server and invalidate stored sessions when replacing credentials. Keep the SQLite data folder private.

## V5 operations

Use a proxy request limit of at least 3 MB for image uploads. Uploaded assets are public by URL. Replacing an image does not erase previous uploads from SQLite. Back up the volume and plan retention. Only upload public brand materials. Restrict admin access, add verified phone ownership and recovery, and review session controls before production. A single owner manages this panel. Customer accounts are separate.

Screen intros, text, brand and item overrides are served at runtime. Changing the native layout, adding a new screen, changing the launcher icon or adding a new payment SDK requires a new build. The app minimum is applied to listed prices before Shopify discounts and shipping. Enforce any store-wide rules separately on Shopify. A successful checkout must be verified in Shopify. The app has no order webhook and does not automatically empty the bag. Consultation times are in IST in 30-minute increments and must be published by the owner. Requests reserve a slot pending confirmation. Reducing hours does not cancel existing appointments.

Kundali is an offline D1 chart, using an approximate Lahiri ayanamsa, mean lunar nodes and whole signs. Enter the historical UTC offset manually where needed. Latitude is limited to 66 degrees north or south and dates start at 1900. Verify borderline signs and birth times. No prediction or full dasha report is generated.

## V6.3 combined package notes (supersede embedded-checkout notes above)
The mobile purchase flow now opens the storefront cart in the phone browser.
The actual Shiprocket checkout must be configured on the storefront and tested
there. No direct Shiprocket API, order webhook or payment callback is included.
Local data migration: stop all admin servers, use Import-Data.cmd before starting
in a fresh extracted folder. For backups use Backup-Data.cmd after stopping the
server. The tools copy the database, WAL if present, and owner key and verify
SQLite integrity. They never overwrite an existing destination. Do not expose
these folders online. Do not run multiple servers against one database.
For public deployment, use the Dockerfile and persistent volume above. A reverse
proxy may aggregate authentication rate limits across customers: configure and
verify appropriate proxy-side controls before launch. Single owner key is not
staff RBAC. No SMS OTP, recovery, or production security audit is included.


## V7.3 consultation payment sandbox
Razorpay test only. See START-HERE.txt. The local database contains test credentials and must be private. Live credentials are rejected. Public deployment needs a separate secure production integration (HTTPS, secret manager, webhooks, reconciliation, refunds and safe slot expiry). Shiprocket consultation adapter is not installed.

## V7.4 payment management
Open the dedicated Payments tab after importing your actual previous database. The shop selection is persisted separately from consultation payments. The existing store-hosted route retains Shopify's actual gateway configuration; selecting Razorpay for shop pauses app checkout until a shop order and verification adapter exists. No direct native shop checkout in this release. Consultation remains Razorpay test only; Shiprocket service adapter is pending. Backend integration test passed including shop switching, permission and revision checks. Android and live gateway testing not performed.

## V7.5 in-app shop checkout (supersedes V6.3/V7.4 browser flow)
Buy Now and Continue to checkout now show a local order summary and present a direct Shopify cart permalink in the official Shopify Checkout Sheet Kit v3.9.0. The build script installs the native SDK and requires a new signed APK, not Expo Go. There is no app-initiated browser fallback. Address, shipping, coupons, tax, COD and online payment methods are handled by Shopify's embedded checkout, not by a duplicate local form. Existing storefront cart scripts (including a Shiprocket/Fastrr custom checkout that intercepts the website cart) may be bypassed; verify this merchant's actual checkout and available methods in a signed device build before taking customer payments. The in-app checkout completion event is not a payment verification or an order sync webhook. The bag is intentionally retained, and order history/tracking is not integrated. Shop Razorpay is still disabled; consultation Razorpay remains test-only. For failed or interrupted payments, reconcile in Shopify before retrying.
Reference: https://shopify.dev/docs/storefronts/mobile/checkout-kit and https://shopify.dev/docs/apps/build/checkout/create-cart-permalinks.

## V7.6 branding
Admin > Branding separates the runtime header logo from the build-time launcher icon. Save a public 1024 x 1024 PNG under 2 MB, then run Build-Android.cmd with the server reachable and install the new APK. Restore original icon switches the next build back to the unchanged bundled asset. Existing installed icons do not change remotely. No customer data or payment configuration is changed by branding. Full signed-device build pending.

## V7.7 Kundali form
Day/month/year and AM/PM selectors normalize input for the existing chart engine. Search 30 bundled Indian cities offline or enter missing locations in Advanced settings. Verify historical local time offsets for older births. No backend schema or payment changes.

## V7.8 Product Orders (local admin only)
Stop all servers, extract into a fresh folder and import your latest working server/data using Import-Data.cmd. Start-Admin.cmd. Open the admin dashboard (http://127.0.0.1:4317/admin), Product Orders, Load Shopify orders. Configure your development store's installed app with read_orders and client ID/secret (same Shopify organization), or a compatible existing legacy Admin API token. Never share secrets. Credentials are not persisted; reconnect after restarting. The order list is read-only and contains all accessible store orders (not just app orders). No personal customer fields are queried. Payment/fulfillment statuses are Shopify's own. No new mobile APK required for admin-only changes; previous V7.7 mobile fixes still require updating if not installed. Do not connect real customer data to the local test server. My Orders inside the app remains separate and pending.

## V7.9 Order Source
New app checkout links attach `attributes[jeevaniti_order_source]=mobile_app` using Shopify legacy cart permalinks. Product Orders shows App, Website / untagged, Other channel or Unknown, and filters the currently loaded page only. The marker is not a security credential, and older orders or checkout integrations that drop attributes cannot be reliably identified. After importing the latest database and reconnecting Shopify, rebuild the Android APK (1.5.8). Test in a development store and confirm the attribute exists on the resulting Shopify order. No live payment changes.
