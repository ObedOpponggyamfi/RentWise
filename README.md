# RentWise

Offline Android app for rented property in Ghana: tenants, rent, arrears, agreements, repairs, utility bills and profit.

- `www/` the app. `core.js` holds the records and money rules, `files.js` the PDFs, Excel files, agreement and reports, `app.js` the screens.
- `android/` the Android shell. `android/build.sh` builds and signs the app.
- `test/` checks: `node test/core.mjs` for the sums, `node test/ui.mjs` for the screens. Run `npm i` in `lib/` first.

Keep `android/release.jks` and `android/keystore-password.txt` private and safe. Every update must be signed with them.
