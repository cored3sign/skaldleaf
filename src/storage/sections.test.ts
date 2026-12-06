import { describe, expect, it } from "vitest";
import { appendSection, moveSection, parseSections, removeSection, renderSection, replaceSection } from "./sections";

const NOTE = `Intro line.

## Inspector Vell

- role: Antagonist (hidden)
- instance_of: Library/Characters#The Smiling Auditor
- overrides: Age

Sent to close the lighthouse.

### On the page

- **Role:** Port-authority inspector
- **Age:** Early 30s

### Beneath

- **Wants:** A clean closure report

## Dov

- role: Ferry pilot
- Owes everyone money
- Superstitious
`;

describe("parseSections", () => {
  it("parses meta, layers and free text", () => {
    const { preamble, sections } = parseSections(NOTE);
    expect(preamble).toBe("Intro line.\n\n");
    expect(sections.map((s) => s.title)).toEqual(["Inspector Vell", "Dov"]);
    const [vell, dov] = sections;
    expect(vell.meta).toEqual({ role: "Antagonist (hidden)", instance_of: "Library/Characters#The Smiling Auditor", overrides: "Age" });
    expect(vell.text).toBe("Sent to close the lighthouse.");
    expect(vell.page).toEqual([{ field: "Role", value: "Port-authority inspector" }, { field: "Age", value: "Early 30s" }]);
    expect(vell.beneath).toEqual([{ field: "Wants", value: "A clean closure report" }]);
    expect(dov.meta).toEqual({ role: "Ferry pilot" });
    expect(dov.list).toEqual(["Owes everyone money", "Superstitious"]);
    expect(NOTE.slice(vell.start, vell.end).startsWith("## Inspector Vell")).toBe(true);
    expect(NOTE.slice(dov.start, dov.end)).toBe(NOTE.slice(NOTE.indexOf("## Dov")));
  });

  it("splicing one section leaves every other byte unchanged", () => {
    const crlf = NOTE.replace(/\n/g, "\r\n").replace("Intro line.", "Intro line.   ");
    const { sections } = parseSections(crlf);
    const next = replaceSection(crlf, 1, "## Dov\r\n\r\n- role: Harbor pilot\r\n");
    expect(next.slice(0, sections[1].start)).toBe(crlf.slice(0, sections[1].start));
    expect(next.endsWith("## Dov\r\n\r\n- role: Harbor pilot\r\n")).toBe(true);
    expect(parseSections(next).sections[1].meta.role).toBe("Harbor pilot");
  });

  it("ignores ## inside fenced code", () => {
    const body = "## Real\n\n```\n## not a heading\n```\n\n~~~\n## nor this\n~~~\n\n## Second\n";
    const { sections } = parseSections(body);
    expect(sections.map((s) => s.title)).toEqual(["Real", "Second"]);
    expect(sections[0].text).toContain("## not a heading");
  });

  it("duplicate titles stay separate by index", () => {
    const body = "## Scene\n\nfirst\n\n## Scene\n\nsecond\n";
    const { sections } = parseSections(body);
    expect(sections.map((s) => s.text)).toEqual(["first", "second"]);
    expect(parseSections(replaceSection(body, 1, "## Scene\n\nchanged\n")).sections.map((s) => s.text)).toEqual(["first", "changed"]);
  });

  it("renderSection then parseSections round-trips", () => {
    const s = { title: "Wren Halloway", meta: { role: "Protagonist" }, text: "A clerk.", list: ["Keeps model ships"], page: [{ field: "Who", value: "Harbor clerk" }], beneath: [{ field: "Wound", value: "A late storm warning" }] };
    const parsed = parseSections(renderSection(s)).sections[0];
    expect(parsed).toMatchObject({ title: s.title, meta: s.meta, text: s.text, list: s.list, page: s.page, beneath: s.beneath });
  });

  it("empty body has no sections", () => {
    expect(parseSections("")).toEqual({ preamble: "", sections: [] });
    expect(parseSections("Just text.\n").sections).toEqual([]);
  });

  it("appends and removes sections without touching the rest", () => {
    const body = "Top\n\n## A\n\none\n";
    const added = appendSection(body, "## B\n\ntwo\n");
    expect(added).toBe("Top\n\n## A\n\none\n\n## B\n\ntwo\n");
    expect(removeSection(added, 0)).toBe("Top\n\n## B\n\ntwo\n");
    expect(appendSection("", "## A\n")).toBe("## A\n");
  });

  it("keeps empty-valued rows and rows whose value has colons", () => {
    const s = parseSections("## X\n\n### Beneath\n\n- **Backstory:**\n- **Line:** “Not now: later.”\n").sections[0];
    expect(s.beneath).toEqual([{ field: "Backstory", value: "" }, { field: "Line", value: "“Not now: later.”" }]);
  });

  it("moveSection reorders whole sections and keeps the preamble and spacing", () => {
    const body = "Intro.\n\n## A\n\nalpha\n\n## B\n- act: 1\n\nbeta\n\n## C\n\ngamma\n";
    expect(moveSection(body, 2, 0)).toBe("Intro.\n\n## C\n\ngamma\n\n## A\n\nalpha\n\n## B\n- act: 1\n\nbeta\n");
    expect(moveSection(body, 0, 1)).toBe("Intro.\n\n## B\n- act: 1\n\nbeta\n\n## A\n\nalpha\n\n## C\n\ngamma\n");
    expect(moveSection(body, 1, 1)).toBe(body);
    expect(moveSection(body.replace(/\n/g, "\r\n"), 2, 0)).toBe(moveSection(body, 2, 0).replace(/\n/g, "\r\n"));
  });
});
