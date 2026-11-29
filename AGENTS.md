# ShopLedger

ShopLedger is a CommonJS Node.js and Express application with a plain HTML, CSS, and JavaScript frontend and a local JSON data store.

- `server.js` serves the frontend, mounts the API routers, and serves printable invoices.
- `routes/` contains product, order, customer, and report endpoints.
- `lib/` contains inventory, order, date, pricing, coupon, tax, invoice, Khata, reporting, and storage logic.
- `config.js` contains the port, shop details, tax settings, and coupon rules. `lib/store.js` persists data to `data/db.json`.

Use `npm install --no-package-lock` to install the existing dependencies, `npm start` to run the app (port 3000 by default), and `node --test` for the test suite. The package's `npm test` script is a legacy placeholder.

- Write characterization tests before changing behavior.
- Limit application changes to the modules involved in the ticket.
- Keep tests in memory. Tests must never read or write `data/db.json`.
- Add no dependencies.
