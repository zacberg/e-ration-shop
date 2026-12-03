# e-ration-shop
https://zacberg.github.io/e-ration-shop/
E-Ration Shop demo for ISM 3113 (Group 15). Open `index.html` in a browser to try the simulated sign-in, browse sample shops and products, and build a basket capped at 35 kg across placed orders. Use any 12-digit number and OTP `123456`; no Aadhaar information is sent. Checkout and PayTM are simulated. Orders and shop stock are saved in browser local storage; use **Reset demo data** to restore the sample data.

## Shopkeeper demo

1. Open `index.html`, sign in with any 12-digit demo number and OTP `123456`.
2. Set **Demo role** to **Shopkeeper**, then choose the shop account in **Manage shop**. The workspace only displays that shop's inventory, purchases, customers, and orders.
3. Use the tabs to manage stock and prices, log stock adjustments (with a reason), record supplier/depot purchases, process orders, and review reports. Customer-facing availability and prices update immediately.
4. To exercise order management, place a customer order for the selected shop, switch to **Shopkeeper**, and move it through Accepted → Packed → Out for Delivery → Delivered. COD orders can then be marked collected. Cancelling or rejecting prompts for a reason and returns stock.
5. The seeded demo includes 30-day sample sales, inventory, depot purchases, and near-expiry/low-stock examples. All demo data persists in browser local storage. **Reset demo data** clears both customer and shopkeeper records and reloads the samples.

Shopkeeper data is stored separately from customer orders in `e-ration-shopkeeper-v1`; order records and live shop stock remain in `e-ration-shop-demo-v1`. This is a front-end demonstration, not authentication or a production inventory system.

## Customer, retailer, and admin tools

- Customers can submit complaints or reviews from **Complaints**. A general submission is routed to the shop currently selected on the Shop screen; an order submission is routed to that order's shop.
- The shopkeeper's **Complaints** tab shows only the selected shop's submissions. A response is required to mark one Resolved.
- Switch **Demo role** to **Retailer** to supply a whole-number quantity of an available product to a shop. Stock is updated in the customer shop and recorded as a Retailer purchase and stock movement.
- Switch to **Admin** to send a simulated email notice, shown as a banner on the customer Shop screen, and review all complaints and reviews.
- Complaints, responses, notices, retailer stock, and history persist in the existing browser storage keys. **Reset demo data** clears them.
