# DORMEDS Staff Portal

Independent staff website extracted from DORMEDS-2- feature/secure-auth-booking-flow at commit 48b7c0cd5ac7fe35efe7df0aec12666aae3709c4.

- Existing Supabase project and RLS, staff approval, centre bookings and report storage are unchanged. No new database or migration.
- Staff uses a distinct Supabase browser auth storage key. Password sign-in may be required once. Same GitHub Pages hostname means this is not a browser security origin boundary; privileges are enforced by the database.
- Add the new staff redirect URLs to Supabase Authentication > URL Configuration before testing email verification or password recovery. Keep existing customer URLs.
- Publish this repository main branch, root folder, only for test data. GitHub Pages source is public and is not appropriate for sensitive transactions. The legacy orders and local browser demo data are not a production cross-device medicine fulfillment backend.
- Verify staff authorization, centre assignment, owner access, and report uploads with separate test accounts, before retiring the previous staff URL.
