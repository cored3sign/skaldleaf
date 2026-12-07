// WebKit (the engine the Mac app runs on) wraps a <button>'s children in an anonymous box that shrinks
// to fit them, so the button's flex stretch never reaches its children. A child whose own content is all
// absolutely positioned collapses to zero width and nothing in it shows. jsdom has no layout, so these
// tests pin the CSS that prevents it.
import { describe, expect, it } from "vitest";
import css from "./app.css?raw";

const rule = (selector: string) => css.match(new RegExp(`^${selector.replace(".", "\\.")} \\{([^}]*)\\}`, "m"))?.[1] ?? "";

describe("story cards in WebKit", () => {
  it("gives the map plate the card's full width, since the card is a button", () => {
    expect(rule(".plate")).toMatch(/(^|;)\s*width: 100%/);
  });
});
