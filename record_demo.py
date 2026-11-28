"""Запись короткого ролика прототипа для команды."""

from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "_video"
OUT.mkdir(exist_ok=True)
URL = "http://127.0.0.1:8765/"

CAPTION = """
(text) => {
  let el = document.getElementById("demo-cap");
  if (!el) {
    el = document.createElement("div");
    el.id = "demo-cap";
    el.style.cssText = [
      "position:fixed",
      "z-index:80",
      "left:50%",
      "bottom:16px",
      "transform:translateX(-50%)",
      "max-width:min(920px, calc(100% - 32px))",
      "background:#1c1915",
      "color:#fffdf9",
      "font:600 18px/1.35 Manrope, Segoe UI, sans-serif",
      "padding:12px 18px",
      "border-radius:14px",
      "box-shadow:0 10px 28px rgba(0,0,0,.28)",
      "text-align:center",
    ].join(";");
    document.body.appendChild(el);
  }
  el.textContent = text;
}
"""


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            viewport={"width": 1440, "height": 900},
            record_video_dir=str(OUT),
            record_video_size={"width": 1440, "height": 900},
            locale="ru-RU",
        )
        page = context.new_page()
        page.goto(URL, wait_until="networkidle")
        page.wait_for_timeout(600)

        def cap(text):
            page.evaluate(CAPTION, text)

        def zone():
            loc = page.locator("#detail .where")
            return loc.inner_text() if loc.count() else ""

        def alerts():
            return page.locator("#alerts").inner_text()

        def clock():
            return page.locator("#stats strong").first.inner_text()

        cap("Условная школа. Каждая метка — отдельный человек, результат — помещение.")
        page.wait_for_timeout(2200)

        page.get_by_role("button", name="Урок").click()
        page.wait_for_timeout(400)
        cap("Урок: три кабинета близко к порогу 18 человек. Кабинет 202 заполнен слабо.")
        page.wait_for_timeout(4200)

        page.get_by_role("button", name="Перемена").click()
        page.wait_for_timeout(250)
        page.get_by_role("button", name="Сначала").click()
        page.wait_for_timeout(400)
        cap("Перемена ещё не началась. На плане 48 человек, у каждой метки свой ID.")
        page.wait_for_timeout(2800)

        page.locator("#roster").get_by_role("button", name="A-001").click()
        page.wait_for_timeout(400)
        cap("Следим за A-001. Сейчас кабинет 101. Дальше маршрут идёт через лестницу.")
        page.wait_for_timeout(3200)

        page.get_by_role("button", name="Пуск").click()
        page.locator("#speeds").get_by_role("button", name="4×").click()

        seen_hall = False
        seen_stair = False
        seen_room = False
        for _ in range(80):
            current = zone()
            text = alerts()
            if current.startswith("Рекреация") and not seen_hall:
                cap("A-001 вышел в рекреацию. Пока он в пути, его считает именно эта зона.")
                seen_hall = True
            if current == "Лестница" and not seen_stair:
                cap("A-001 на лестнице S12. Одна зона на двух этажах. Это опасное место.")
                seen_stair = True
                page.wait_for_timeout(1600)
            if "Кабинет 201" in text and "Разделение потоков" in text and not seen_room:
                cap("Кабинет 201: 20 человек при пороге 18. Потоки нужно разделить.")
                seen_room = True
                page.wait_for_timeout(4200)
                break
            if clock() >= "01:05" and not seen_room:
                cap("Перемена завершилась. Смотрите пороги на плане и в списке людей.")
                page.wait_for_timeout(2000)
                break
            page.wait_for_timeout(250)

        page.get_by_role("button", name="Встречные потоки").click()
        page.wait_for_timeout(300)
        page.locator("#speeds").get_by_role("button", name="4×").click()
        cap("Встречные потоки: классы идут через лестницу навстречу друг другу.")
        page.wait_for_timeout(900)
        caught = False
        for _ in range(70):
            text = alerts()
            if "Опасное место" in text and "Превышение" in text:
                page.get_by_role("button", name="Пауза").click()
                cap("Лестница переполнена. Часть людей ждёт у прохода и числится в своей зоне.")
                caught = True
                page.wait_for_timeout(4800)
                break
            page.wait_for_timeout(250)
        if not caught:
            cap("Пропуск лестницы ограничен: встречные направления идут по очереди.")
            page.wait_for_timeout(2500)

        cap("Прототип с имитацией меток. Оборудование подключится позже.")
        page.wait_for_timeout(2800)

        video = page.video
        context.close()
        browser.close()
        target = OUT / "raw.webm"
        if video:
            video.save_as(str(target))
        print(target)


if __name__ == "__main__":
    main()
