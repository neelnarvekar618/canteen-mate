# Canteen Mate

A single-device order counter and kitchen queue. Search the sample menu, adjust quantities, send a ticket to the queue and move it through preparation, ready and collection. Cancel open tickets with confirmation. Export the ticket ledger as CSV.

## Run locally

From this directory run `python3 -m http.server 8080 --bind 127.0.0.1`, then open http://127.0.0.1:8080. On Windows use `py` instead of `python3`. Use the same browser, host and port to reopen a queue.

Run `node --test queue.test.mjs` with Node 20 or later. No build step or packages are required.

## Operating limits

- Edit the example INR prices in queue.mjs before use. Saved tickets retain their original names and prices.
- Use a single counter tab. Data stays in browser local storage. Clearing site data removes the ledger. Download the CSV for reporting. It cannot restore tickets.
- Collected value sums collected orders across the entire local history. It excludes cancellations and is not a payment record.
- This prototype has no account system, cross-device synchronization, tax calculation or payment integration.

## Counter backups and printing

Use **Back up or restore orders** to download the JSON ledger. On an empty counter select the JSON file, review the ticket count and confirm. A nonempty ledger cannot be replaced or merged. The backup includes ticket history and the next ticket number, excluding the unsubmitted cart. Keep downloaded ledgers private.

Use **Print ticket** on an order card to print one receipt. Use a browser with CSS :has support. CSV exports are for reporting only.

## Optional browser test

Install Python Playwright and its Chromium browser, then run `python smoke.py`. Set BROWSER_BIN to an installed Chromium executable if needed. This checks the sample menu at phone and desktop widths using isolated browser contexts and a temporary loopback server. It checks print content without sending a physical print job.
