import { describe, expect, it } from "vitest";

describe("Neon public configuration", () => {
  it("uses a public Neon database URL without embedding credentials", () => {
    const url = import.meta.env.VITE_NEON_URL as string | undefined;
    expect(url).toMatch(/^https:\/\/ep-[a-z0-9-]+\.c-[0-9]+\.[a-z0-9-]+\.aws\.neon\.tech\/neondb$/);
    expect(url).not.toContain("@");
    expect(url).not.toContain("password");
  });
});
