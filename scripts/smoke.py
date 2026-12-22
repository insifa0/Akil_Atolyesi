#!/usr/bin/env python3
"""Playwright Chromium smoke & visual verification suite for Akıl Atölyesi.

Serves the built `dist/` bundle on port 4174 (leaves any dev/preview server on 4173 untouched),
verifies zero runtime/network/font errors, checks key P2 invariants, and saves representative
desktop (1366x768) and mobile (390x844) screenshots under test-artifacts/screenshots/p2-iyilestirmeleri/.
"""

from __future__ import annotations

import json
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import Page, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PORT = 4174
BASE_URL = f"http://127.0.0.1:{PORT}/"
SHOT_DIR = ROOT / "test-artifacts" / "screenshots" / "p2-iyilestirmeleri"


def wait_for_server(url: str, timeout_s: float = 20.0) -> None:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=2) as resp:
                if resp.status == 200:
                    return
        except Exception:
            time.sleep(0.25)
    raise RuntimeError(f"Preview server did not become ready at {url}")


def dismiss_tutorial_if_open(page: Page) -> None:
    dialog = page.locator('[role="dialog"]')
    if dialog.count() > 0 and dialog.first.is_visible():
        page.keyboard.press("Escape")
        page.wait_for_timeout(200)
        if dialog.count() > 0 and dialog.first.is_visible():
            btn = dialog.first.locator("button").last
            btn.click()
            page.wait_for_timeout(200)


def open_game(page: Page, game_name: str, wait_ms: int = 1200) -> None:
    # Ensure we are in catalog
    back = page.locator('button[aria-label="Kataloğa Dön"]')
    if back.count() > 0 and back.first.is_visible():
        back.first.click()
        page.wait_for_timeout(350)

    card = page.locator(".game-card", has_text=game_name).first
    card.scroll_into_view_if_needed()
    card.click()
    page.wait_for_timeout(wait_ms)
    dismiss_tutorial_if_open(page)
    page.wait_for_timeout(450)


def wait_for_stage(page: Page, timeout_ms: int = 8000) -> None:
    page.wait_for_function(
        """() => {
            const els = Array.from(document.querySelectorAll('.game-shell canvas, .game-shell svg'));
            return els.some(el => {
                const r = el.getBoundingClientRect();
                return r.width > 120 && r.height > 120;
            });
        }""",
        timeout=timeout_ms,
    )


def assert_mobile_no_overflow(page: Page, label: str) -> None:
    dims = page.evaluate("() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })")
    assert dims["sw"] <= dims["iw"], f"Mobile horizontal overflow on {label}: scrollWidth={dims['sw']} > innerWidth={dims['iw']}"


def main() -> int:
    if not (ROOT / "dist" / "index.html").exists():
        print("ERROR: dist/index.html missing. Run `npm run build` first.", file=sys.stderr)
        return 1

    SHOT_DIR.mkdir(parents=True, exist_ok=True)
    proc = subprocess.Popen(
        ["npx", "vite", "preview", "--host", "127.0.0.1", "--port", str(PORT), "--strictPort"],
        cwd=str(ROOT),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    console_errors: list[str] = []
    console_warnings: list[str] = []
    page_errors: list[str] = []
    http_errors: list[str] = []
    external_font_requests: list[str] = []

    def attach_listeners(page: Page, tag: str) -> None:
        def on_console(msg) -> None:
            if msg.type == "error":
                console_errors.append(f"[{tag}] {msg.text}")
            elif msg.type == "warning" and "THREE.Clock" in msg.text:
                console_warnings.append(f"[{tag}] {msg.text}")

        def on_pageerror(err) -> None:
            page_errors.append(f"[{tag}] {err}")

        def on_request(req) -> None:
            url = req.url
            if "fonts.googleapis.com" in url or "fonts.gstatic.com" in url:
                external_font_requests.append(f"[{tag}] {url}")

        def on_response(resp) -> None:
            if resp.status >= 400:
                http_errors.append(f"[{tag}] {resp.status} {resp.url}")

        page.on("console", on_console)
        page.on("pageerror", on_pageerror)
        page.on("request", on_request)
        page.on("response", on_response)

    try:
        wait_for_server(BASE_URL)
        print(f"Smoke server ready at {BASE_URL}")

        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=[
                    "--use-gl=angle",
                    "--use-angle=swiftshader",
                    "--enable-unsafe-swiftshader",
                    "--ignore-gpu-blocklist",
                ],
            )

            # ---------------- DESKTOP (1366x768) ----------------
            ctx = browser.new_context(viewport={"width": 1366, "height": 768})
            page = ctx.new_page()
            attach_listeners(page, "desktop")
            page.goto(BASE_URL, wait_until="networkidle")
            page.wait_for_timeout(700)

            # Verify self-hosted fonts loaded
            loaded_fonts = page.evaluate(
                """async () => {
                    await document.fonts.ready;
                    return [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/['"]/g, '')))];
                }"""
            )
            print("Loaded fonts:", loaded_fonts)
            assert any("Baloo 2" in f for f in loaded_fonts), f"Baloo 2 not loaded: {loaded_fonts}"
            assert any("Nunito" in f for f in loaded_fonts), f"Nunito not loaded: {loaded_fonts}"

            # Enter catalog view if on home landing
            catalog_btn = page.get_by_role("button", name="Tüm Oyunlar")
            if catalog_btn.count() == 0:
                catalog_btn = page.locator("button", has_text="Oyunları Keşfet")
            if catalog_btn.count() > 0 and catalog_btn.first.is_visible():
                catalog_btn.first.click()
                page.wait_for_timeout(500)

            page.screenshot(path=str(SHOT_DIR / "catalog-desktop-1366x768.png"))

            # Verify separate Sound & Haptics switches in Settings drawer
            page.locator('button[aria-label="Ayarlar"]').click()
            page.wait_for_timeout(300)
            sound_sw = page.locator('button[aria-label="Ses Efektleri"]')
            haptics_sw = page.locator('button[aria-label="Dokunsal Titreşim"]')
            assert sound_sw.is_visible(), "Ses Efektleri switch missing"
            assert haptics_sw.is_visible(), "Dokunsal Titreşim switch missing"

            sound_before = sound_sw.get_attribute("aria-checked")
            haptics_before = haptics_sw.get_attribute("aria-checked")
            haptics_sw.click()
            page.wait_for_timeout(150)
            assert sound_sw.get_attribute("aria-checked") == sound_before, "Toggling haptics affected sound!"
            assert haptics_sw.get_attribute("aria-checked") != haptics_before, "Haptics switch did not toggle!"
            page.screenshot(path=str(SHOT_DIR / "settings-haptics-1366x768.png"))
            # Restore haptics and close dialog
            haptics_sw.click()
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            if page.locator('[role="dialog"]').count() > 0:
                page.locator('[role="dialog"] button', has_text="Kapat").click()
                page.wait_for_timeout(200)

            # #37 Kurbağa 3D
            open_game(page, "Kurbağa", wait_ms=2200)
            wait_for_stage(page)
            page.wait_for_timeout(1400)
            page.screenshot(path=str(SHOT_DIR / "g37-kurbaga-3d-desktop-1366x768.png"))

            # #05 Mangala 2.5D + interactive move test via 2D then back to 2.5D
            open_game(page, "Mangala", wait_ms=2000)
            wait_for_stage(page)
            page.wait_for_timeout(1200)
            page.screenshot(path=str(SHOT_DIR / "g05-mangala-25d-desktop-1366x768.png"))
            page.locator('.seg-btn', has_text="2D").click()
            page.wait_for_timeout(300)
            # Click first P1 pit (0) via SVG bounding box (cx=105, cy=158 in 460x220 viewBox)
            svg_box = page.locator('.game-board-pane svg').first.bounding_box()
            assert svg_box is not None
            page.mouse.click(svg_box["x"] + svg_box["width"] * (105 / 460), svg_box["y"] + svg_box["height"] * (158 / 220))
            page.wait_for_timeout(250)
            dist_btn = page.locator("button", has_text="Dağıt (")
            assert dist_btn.count() > 0 and dist_btn.first.is_visible(), "Mangala pit preview button did not appear"
            dist_btn.first.click()
            page.wait_for_timeout(450)
            page.locator('.seg-btn', has_text="2.5D").click()
            page.wait_for_timeout(1000)
            assert page.locator('.game-shell canvas').count() > 0

            # #33 Çıkış Yolu 2.5D
            open_game(page, "Çıkış Yolu", wait_ms=2200)
            wait_for_stage(page)
            page.wait_for_timeout(1400)
            page.screenshot(path=str(SHOT_DIR / "g33-cikis-yolu-25d-desktop-1366x768.png"))

            # #07 Dörtlü Sıra 3D
            open_game(page, "Dörtlü Sıra", wait_ms=1800)
            wait_for_stage(page)
            page.wait_for_timeout(1200)
            page.screenshot(path=str(SHOT_DIR / "g07-dortlu-sira-3d-desktop-1366x768.png"))

            # #17 Piramit Küre 3D
            open_game(page, "Piramit Küre", wait_ms=1800)
            wait_for_stage(page)
            page.wait_for_timeout(1200)
            page.screenshot(path=str(SHOT_DIR / "g17-piramit-kule-3d-desktop-1366x768.png"))

            # #11 Go: play 2 stones (2-stage tap-confirm), assert compact v:2 save < 2048 bytes, reload & restore
            open_game(page, "Go 9×9", wait_ms=1000)
            wait_for_stage(page)
            go_box = page.locator('svg[aria-label="Go 9x9 tahtası"]').bounding_box()
            assert go_box is not None
            # SVG_SIZE=380, PAD=34, STEP=(380-68)/8=39
            for col, row in [(2, 2), (6, 6)]:
                px = go_box["x"] + go_box["width"] * ((34 + col * 39) / 380)
                py = go_box["y"] + go_box["height"] * ((34 + row * 39) / 380)
                page.mouse.click(px, py)
                page.wait_for_timeout(150)
                page.mouse.click(px, py)
                page.wait_for_timeout(300)

            save_raw = page.evaluate("() => localStorage.getItem('akil_atolyesi_save_v1_g11_go')")
            assert save_raw is not None, "g11_go save missing from localStorage!"
            save_bytes = len(save_raw.encode("utf-8"))
            save_obj = json.loads(save_raw)
            print(f"g11_go save: version={save_obj.get('v')}, bytes={save_bytes}, moves={len(save_obj.get('data', {}).get('moves', []))}")
            assert save_obj.get("v") == 2, f"Expected g11_go save v=2, got {save_obj.get('v')}"
            assert save_bytes < 2048, f"Expected g11_go save < 2048 bytes, got {save_bytes}"
            page.screenshot(path=str(SHOT_DIR / "g11-go-desktop-1366x768.png"))

            # Reload and re-open Go 9x9 to verify v2 move-log restoration
            page.reload(wait_until="networkidle")
            page.wait_for_timeout(600)
            cat_btn = page.get_by_role("button", name="Tüm Oyunlar")
            if cat_btn.count() > 0 and cat_btn.first.is_visible():
                cat_btn.first.click()
                page.wait_for_timeout(400)
            open_game(page, "Go 9×9", wait_ms=900)
            wait_for_stage(page)
            restored_stones = page.evaluate(
                "() => document.querySelectorAll('svg[aria-label=\"Go 9x9 tahtası\"] circle[r=\"16.5\"], svg[aria-label=\"Go 9x9 tahtası\"] circle[r=\"17\"]').length"
            )
            # Fallback: check Undo button enabled (means moveCount > 0 restored)
            undo_enabled = page.locator('button[aria-label="Geri Al"]').is_enabled()
            print(f"g11_go reload check: undo_enabled={undo_enabled}, stone_candidates={restored_stones}")
            assert undo_enabled, "g11_go reload did not restore played moves (Geri Al disabled)!"

            # #39 Resimli Sözler: verify 15.jpg & 18.jpg HTTP 200 and /83 archive
            img_statuses = page.evaluate(
                """async () => {
                    const r15 = await fetch('./sozler/15.jpg');
                    const r18 = await fetch('./sozler/18.jpg');
                    return { s15: r15.status, s18: r18.status };
                }"""
            )
            print("Resimli Sözler missing-image check:", img_statuses)
            assert img_statuses["s15"] == 200 and img_statuses["s18"] == 200, f"Bad sozler statuses: {img_statuses}"

            open_game(page, "Atasözleri ve Deyimler", wait_ms=1000)
            assert "/83" in page.content(), "g39 missing /83 count!"
            page.locator('button[aria-label="Sözler Arşivi"]').click()
            page.wait_for_timeout(400)
            assert "/83)" in page.locator('[role="dialog"]').inner_text(), "Archive modal did not show /83!"
            page.locator('button[aria-label="Arşivi kapat"]').click()
            page.wait_for_timeout(200)
            page.screenshot(path=str(SHOT_DIR / "g39-resimli-sozler-desktop-1366x768.png"))

            # Smoke-open remaining touched games on desktop
            for title in [
                "Köprü Yarışı",
                "Dokuz Taş",
                "Kenar Kaydır",
                "Satranç",
                "Kavşak Aç",
                "Düşen Bilye",
                "Işın Aynası",
                "Peynir Peşinde",
            ]:
                open_game(page, title, wait_ms=1100)
                wait_for_stage(page)
                print(f"Smoke OK (desktop): {title}")

            ctx.close()

            # ---------------- MOBILE (390x844) ----------------
            mctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
            mpage = mctx.new_page()
            attach_listeners(mpage, "mobile")
            mpage.goto(BASE_URL, wait_until="networkidle")
            mpage.wait_for_timeout(600)
            cat_btn = mpage.get_by_role("button", name="Tüm Oyunlar")
            if cat_btn.count() == 0:
                cat_btn = mpage.locator("button", has_text="Oyunları Keşfet")
            if cat_btn.count() > 0 and cat_btn.first.is_visible():
                cat_btn.first.click()
                mpage.wait_for_timeout(400)

            mobile_targets = [
                ("Kurbağa", "g37-kurbaga-mobile-390x844.png", 2000),
                ("Mangala", "g05-mangala-mobile-390x844.png", 1800),
                ("Çıkış Yolu", "g33-cikis-yolu-mobile-390x844.png", 2000),
                ("Satranç", "g24-satranc-mobile-390x844.png", 1200),
            ]
            for title, shot_name, wait_ms in mobile_targets:
                open_game(mpage, title, wait_ms=wait_ms)
                wait_for_stage(mpage)
                mpage.wait_for_timeout(900)
                assert_mobile_no_overflow(mpage, title)
                mpage.screenshot(path=str(SHOT_DIR / shot_name))
                print(f"Smoke OK (mobile): {title}")

            mctx.close()
            browser.close()

        if console_warnings:
            print(f"Known upstream warnings ({len(console_warnings)}): {console_warnings[0]}")
        assert not console_errors, f"Console errors:\n" + "\n".join(console_errors)
        assert not page_errors, f"Page errors:\n" + "\n".join(page_errors)
        assert not http_errors, f"HTTP >= 400 errors:\n" + "\n".join(http_errors)
        assert not external_font_requests, f"External Google Fonts requests found:\n" + "\n".join(external_font_requests)

        print("ALL SMOKE CHECKS PASSED.")
        return 0
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()


if __name__ == "__main__":
    raise SystemExit(main())
