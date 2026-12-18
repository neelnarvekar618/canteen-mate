"""Optional Chromium test. Serve only the counter directory on an ephemeral local port."""
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


def check(browser, address, width):
    page = browser.new_page(viewport={"width": width, "height": 820})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(5000)
    page.goto(address)

    def click(name):
        page.get_by_role("button", name=name, exact=True).click()

    click("Add Vada pav")
    click("Add one Vada pav")
    page.locator("#search").fill("chai")
    click("Add Masala chai")
    assert page.locator("#amount").inner_text() == "₹55"
    click("Send to kitchen")
    page.reload()
    assert page.evaluate("document.documentElement.scrollWidth") <= width
    for action in ["Start prep", "Mark ready", "Collect"]:
        click(action)
    assert "₹55" in page.locator("#summary").inner_text()
    click("Add Poha")
    click("Send to kitchen")
    page.on("dialog", lambda dialog: dialog.accept())
    click("Cancel")

    with page.expect_download() as download:
        click("Export CSV")
    data = download.value.path().read_text()
    assert "Collected,3,55" in data and "Cancelled,1,30" in data

    # Inspect the single-ticket print content without invoking a real printer.
    page.evaluate("""() => {
      window.print = () => {window.printedTicket = document.querySelector('#receipt').textContent};
    }""")
    page.locator("details").first.locator("summary").click()
    click("Print ticket 1")
    assert "Vada pav" in page.evaluate("window.printedTicket")
    page.locator("#tools summary").click()
    assert page.locator("#restore").is_disabled()
    with page.expect_download() as download:
        click("Download backup")
    backup = download.value.path().read_bytes()
    page.evaluate("localStorage.clear()")
    page.reload()
    page.locator("#restore").set_input_files({
        "name": "orders.json", "mimeType": "application/json", "buffer": backup
    })
    page.get_by_text("Backup restored.", exact=True).wait_for()
    assert "₹55" in page.locator("#summary").inner_text()
    assert page.locator("#history article").count() == 2

    # A damaged ledger should block writes, preserving the original bytes.
    page.evaluate("localStorage.setItem('canteen-mate.queue.v1', 'broken')")
    page.reload()
    assert page.locator("#place").is_disabled()
    assert page.evaluate("localStorage.getItem('canteen-mate.queue.v1')") == "broken"
    assert not errors, errors
    page.close()
    print(f"Counter flow passed at {width}px")


if __name__ == "__main__":
    handler = partial(SimpleHTTPRequestHandler, directory=str(Path(__file__).resolve().parent))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as p:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            browser = p.chromium.launch(executable_path=os.getenv("BROWSER_BIN"))
            for width in (375, 1366):
                check(browser, f"http://127.0.0.1:{server.server_port}", width)
            browser.close()
        finally:
            server.shutdown()
