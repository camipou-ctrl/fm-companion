"""Run with the application server active and Playwright installed."""
from os import environ

from playwright.sync_api import expect, sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=environ.get("FM_CHROMIUM"))
    context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto("http://localhost:8080/")
    expect(page.get_by_text("Lista sin conexión")).to_be_visible()
    page.get_by_label("Buscar carta").fill("08124921")
    expect(page.get_by_text("1 resultado")).to_be_visible()
    page.get_by_role("button", name="Right Leg of the Forbidden One", exact=True).click()
    expect(page.get_by_role("dialog")).to_contain_text("08124921")
    page.get_by_role("dialog").get_by_role("button", name="Añadir copia de Right Leg of the Forbidden One").click()
    page.get_by_role("button", name="Cerrar ficha").click()
    page.get_by_role("link", name="Colección").click()
    expect(page.get_by_text("1 de 722 cartas distintas", exact=False)).to_be_visible()
    page.get_by_role("link", name="Drops").click()
    page.get_by_label("Duelista").select_option("1")
    page.get_by_label("Rango").select_option("0")
    page.get_by_label("Carta", exact=True).fill("Mystical Elf")
    expect(page.get_by_text("(27/2048)", exact=True)).to_be_visible()
    page.get_by_role("link", name="Fusiones", exact=True).click()
    page.get_by_text("Twin-headed Thunder Dragon · 241 pares", exact=False).click()
    expect(page.get_by_text("ATK mayor", exact=True)).to_be_visible()
    page.get_by_label("ATK máximo").fill("1500")
    expect(page.get_by_text("Thunder Dragon · 110 pares", exact=False)).to_be_visible()
    expect(page.get_by_text("Twin-headed Thunder Dragon · 241 pares", exact=False)).to_have_count(0)
    page.get_by_role("link", name="Calculadora").click()
    for card in ["004", "425", "004", "425", "001"]:
        page.get_by_label("Añadir material").fill(card)
        page.locator(f"#picks button").filter(has_text=f"#{card} ·").click()
    expect(page.get_by_text("Materiales elegidos (5/5)")).to_be_visible()
    expect(page.locator(".steps li")).to_have_count(4)
    page.get_by_role("button", name="Quitar carta 5").click()
    page.get_by_role("button", name="Quitar carta 4").click()
    page.get_by_role("button", name="Quitar carta 3").click()
    expect(page.locator(".result")).to_contain_text("Twin-headed Thunder Dragon")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Mobile horizontal overflow"
    assert page.evaluate("Boolean(navigator.serviceWorker.controller)")
    context.set_offline(True)
    page.reload()
    expect(page.get_by_text("Sin conexión", exact=True)).to_be_visible()
    page.get_by_role("link", name="Colección").click()
    expect(page.get_by_text("1 de 722 cartas distintas", exact=False)).to_be_visible()
    expect(page.get_by_role("button", name="Right Leg of the Forbidden One", exact=True)).to_be_visible()
    assert not errors, errors
    browser.close()
print("Búsqueda, fichas, drops, fusiones, colección, móvil y recarga offline verificados.")
