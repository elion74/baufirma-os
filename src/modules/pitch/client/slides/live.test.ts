import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LiveSlide, displayUrl } from "./s08-live";

describe("Live-Folie", () => {
  it("zeigt die Join-Adresse ohne Protokoll und ohne Event-Token", () => {
    expect(displayUrl("https://foresight.maximwerner.de/join?event=abc123")).toBe("foresight.maximwerner.de/join");
    expect(displayUrl("https://foresight.maximwerner.de/join")).toBe("foresight.maximwerner.de/join");
  });

  it("setzt einen von außen gereichten QR-Code in dieselbe Fläche wie das Standardbild", () => {
    const html = renderToStaticMarkup(
      createElement(LiveSlide, {
        active: false,
        step: 0,
        joinUrl: "https://foresight.maximwerner.de/join?event=tok",
        qr: createElement("svg", { "data-test": "event-qr", viewBox: "0 0 29 29" }),
      }),
    );
    expect(html).toContain('data-test="event-qr"');
    expect(html).toContain('class="p8-qr"');
    expect(html).toContain("width:680px;height:680px");
    expect(html).not.toContain("/qr-join.svg");
    expect(html).toContain("foresight.maximwerner.de/join<");
  });

  it("nutzt ohne Angaben das statische QR-Bild", () => {
    const html = renderToStaticMarkup(createElement(LiveSlide, { active: false, step: 0 }));
    expect(html).toContain('src="/qr-join.svg"');
  });
});
