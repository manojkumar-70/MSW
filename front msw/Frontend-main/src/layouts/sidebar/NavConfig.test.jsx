import { describe, expect, it } from "vitest";
import getNavConfig from "./NavConfig";
import routes from "../../App.jsx?raw";

describe("role navigation", () => {
  it.each(["student", "faculty", "hod", "admin", "director"])("matches the registered routes for %s", role => {
    const links = getNavConfig(role).map(entry => entry.link);
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(routes.includes(`path="${link}"`), link).toBe(true);
    if (role !== "admin") expect(links.some(link => link.startsWith("/admin/"))).toBe(false);
  });
});
