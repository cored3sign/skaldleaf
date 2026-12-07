// WebKit (the engine the Mac app runs on) wraps a <button>'s children in an anonymous box that shrinks
// to fit them, so the button's flex stretch never reaches its children. A child whose own content is all
// absolutely positioned collapses to zero width and nothing in it shows. jsdom has no layout, so these
// tests pin the CSS that prevents it.
import { describe, expect, it } from "vitest";
import css from "./app.css?raw";
import atlas from "./atlas.css?raw";

const rule = (selector: string, sheet = css) => sheet.match(new RegExp(`^${selector.replace(".", "\\.")} \\{([^}]*)\\}`, "m"))?.[1] ?? "";

describe("story cards in WebKit", () => {
  it("gives the map plate the card's full width, since the card is a button", () => {
    expect(rule(".plate")).toMatch(/(^|;)\s*width: 100%/);
  });
});

describe("the hidden toast", () => {
  // Moving it down by a share of its own height leaves an empty toast (about 22px tall) peeking
  // above the window edge until the first message arrives. A fixed offset clears it at any height.
  it("sits fully below the window, shadow included, before any message", () => {
    const hidden = rule(".toast", atlas).match(/transform: translate\(-50%, calc\(100% \+ (\d+)px\)\)/);
    expect(hidden).not.toBeNull();
    const bottom = Number(rule(".toast", atlas).match(/bottom: (\d+)px/)?.[1]);
    expect(Number(hidden![1])).toBeGreaterThanOrEqual(bottom + 30);
  });
});
