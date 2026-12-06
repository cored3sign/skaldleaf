import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Markdown } from "./Markdown";

describe("Markdown", () => {
  it("Markdown escapes HTML and renders lists and emphasis", () => {
    const { container } = render(<Markdown text={"<script>alert(1)</script> <b>hi</b>\n\n- **bold** item\n- *soft* item\n\n1. first\n2. second\n\n> a quote\n\n### Sub"} />);
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
    expect(screen.getByText("<script>alert(1)</script> <b>hi</b>")).toBeInTheDocument();
    expect(container.querySelectorAll("ul > li")).toHaveLength(2);
    expect(container.querySelectorAll("ol > li")).toHaveLength(2);
    expect(screen.getByText("bold").tagName).toBe("STRONG");
    expect(screen.getByText("soft").tagName).toBe("EM");
    expect(container.querySelector("blockquote")).toHaveTextContent("a quote");
    expect(screen.getByRole("heading", { name: "Sub" })).toBeInTheDocument();
  });

  it("AI-suggested text gets the provenance badge", () => {
    const { container } = render(<Markdown text={"*AI-suggested:* Trust is the theme.\n\nYour own words."} />);
    const badge = container.querySelector(".badge.ai");
    expect(badge).toHaveTextContent("AI-suggested");
    expect(badge?.closest("p")).toHaveTextContent("Trust is the theme.");
    expect(container.textContent).not.toContain("*");
  });

  it("wiki links render as plain styled text", () => {
    const { container } = render(<Markdown text={"See [[Ada Brine|Ada]] and [[Harbor]]; also [the site](https://example.com)."} />);
    expect([...container.querySelectorAll(".wiki")].map((e) => e.textContent)).toEqual(["Ada", "Harbor", "the site"]);
    expect(container.querySelector("a")).toBeNull();
  });
});
