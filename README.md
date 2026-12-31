# DORMEDS Staff Portal

Independent staff website extracted from DORMEDS-2- feature/secure-auth-booking-flow at commit 48b7c0cd5ac7fe35efe7df0aec12666aae3709c4.

- Existing Supabase project and RLS, staff approval, centre bookings and report storage are unchanged. The same Supabase project is shared with the customer website.
- Staff uses a distinct Supabase browser auth storage key. Password sign-in may be required once. Same GitHub Pages hostname means this is not a browser security origin boundary; privileges are enforced by the database.
- Add the new staff redirect URLs to Supabase Authentication > URL Configuration before testing email verification or password recovery. Keep existing customer URLs.
- Publish this repository main branch, root folder, only for test data. GitHub Pages source is public and is not appropriate for sensitive transactions. The legacy orders and local browser demo data are not a production cross-device medicine fulfillment backend.
- Verify staff authorization, centre assignment, owner access, and report uploads with separate test accounts, before retiring the previous staff URL.

## Partner management update (review branch)

- Pending registrations and registered partners are separated into Pharmacies, Physiotherapy, Laboratories, and Delivery Partners. Existing staff access management remains available.
- Before deployment, manually review and apply [migration 019](https://github.com/vishal01124/DORMEDS-2-/blob/feature/secure-auth-booking-flow/supabase/migrations/202612270019_partner_management.sql) to the intended database. No production migration or deployment is automated by the PR checks.
- Removal archives the directory entry and revokes associated staff access. It never deletes booking, lab-report, or stock history. Centre owners retain their customer access. The legacy medicine delivery flow is browser-local and still requires a production assignment backend.
- Add the staff registration and password recovery redirect URLs to Supabase URL Configuration if the existing allowlist does not already cover them: `https://vishal01124.github.io/DORMEDS-STAFF/#/delivery-register` and `https://vishal01124.github.io/DORMEDS-STAFF/#/delivery-password-reset`.
- Test with a fresh verified delivery application and a disposable test partner in each category. Confirm owner-only approvals and absence from new customer search results after removal. Existing patient history must remain intact.
