import { describe, expect, it } from "vitest";
import { formatCameraError, matchScannedBook } from "./libraryScanner";

describe("libraryScanner utilities", () => {
  it("matches books by exact ISBN, hyphen-stripped ISBN, or _id", () => {
    const books = [
      { _id: "65a1", title: "Social Work Methods", isbn: "978-0-12-345678-9" },
      { _id: "65a2", title: "Community Organization", isbn: "9789389900112" },
    ];

    expect(matchScannedBook(books, "9780123456789")?.title).toBe("Social Work Methods");
    expect(matchScannedBook(books, "978-0-12-345678-9")?.title).toBe("Social Work Methods");
    expect(matchScannedBook(books, "65a2")?.title).toBe("Community Organization");
    expect(matchScannedBook(books, "unknown")).toBeNull();
  });

  it("returns actionable camera error messages", () => {
    expect(formatCameraError(new Error("blocked"), false)).toContain("HTTPS");
    expect(formatCameraError({ name: "NotAllowedError" })).toContain("permission was denied");
    expect(formatCameraError({ name: "NotFoundError" })).toContain("No camera was found");
    expect(formatCameraError({ name: "NotReadableError" })).toContain("busy in another app");
  });
});
