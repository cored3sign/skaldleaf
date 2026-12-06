import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { TopBar } from "./ui/TopBar";

describe("App shell", () => {
  it("renders the Skaldleaf top bar", () => {
    render(<TopBar />);
    expect(screen.getByRole("img", { name: "Skaldleaf" })).toBeInTheDocument();
  });
});
