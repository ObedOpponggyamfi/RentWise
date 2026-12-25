# RentWise

Offline Android app for rented property in Ghana: tenants, rent, arrears, agreements, repairs, utility bills and profit.

- `www/` the app. `core.js` holds the records and money rules, `files.js` the PDFs, Excel files, agreement and reports, `app.js` the screens.
- `android/` the Android shell. `android/build.sh` builds and signs the app.
- `web/` turns the app into a website. `python3 web/build.py` writes it to `docs/`, which GitHub Pages serves. Records stay in the visitor's own browser.
- `test/` checks: `node test/core.mjs` for the sums, `node test/ui.mjs` for the screens, `node test/web.mjs` for the website. Run `npm i` in `lib/` first.

Keep `android/release.jks` and `android/keystore-password.txt` private and safe. Every update must be signed with them.
