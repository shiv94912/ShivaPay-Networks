# ShivaPay Networks Portal (starter)

A small React + Vite portal connected to Supabase. It includes Customer ID/password sign-in, a customer-only transaction view, and an admin transaction-entry screen.

## Important setup notes

- This repository contains the website code only. It is not deployed until the build and environment variables are configured.
- Never put a Supabase database password or `service_role` key in this project. The browser must use only the Supabase project URL and public `anon` key.
- Customer IDs are mapped to internal sign-in aliases of the form `shv001@login.shivapay.network`. These are login identifiers, not real mailboxes. Create the Supabase Auth users manually and mark their email as confirmed; password reset emails will not work for these aliases. Admin must reset a customer's password through Supabase Auth.
- The earlier SQL setup must have created `profiles` and `transactions` and enabled the RLS policies. Admin must be assigned a profile with role `admin`. Do not allow customers to edit their profile or role.
- The admin must create each Auth user, then insert a matching profile row. The `profiles.id` must equal that Auth user's UUID. `customer_code` must be unique.
- The admin's Auth email can also be an alias such as `admin@login.shivapay.network`; enter `SHVADMIN` in the login form. Alternatively change the login mapping in `src/main.jsx` if a different scheme is chosen.

## Local build

```bash
npm install
npm run build
```

## Cloudflare Pages environment variables

Set these in the Pages project's Settings > Variables and Secrets:

- `VITE_SUPABASE_URL` = Supabase Project URL
- `VITE_SUPABASE_ANON_KEY` = Supabase publishable/anon key

Then trigger a new deployment. Build command: `npm run build`. Build output directory: `dist`.

## Current limitations

- Customer creation is intentionally not exposed in the browser. Create Auth users from Supabase Dashboard and add matching `profiles` rows as administrator. A secure server-side provisioning function is needed to automate account creation.
- No CSV/PDF export or audit log UI yet.
- This is a recordkeeping portal, not a payment processor. Never store card number, CVV, PIN, or sensitive authentication data.
- Export and back up transaction data regularly; free-tier services may pause inactive projects and do not guarantee production uptime.
