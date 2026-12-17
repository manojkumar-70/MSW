import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import PasswordField from "./PasswordField";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("PasswordField", () => {
  it("toggles password visibility when clicking the eye icon button", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(<PasswordField label="Password" />);
    });

    const input = container.querySelector("input");
    expect(input.type).toBe("password");

    const showBtn = container.querySelector('button[aria-label="Show password"]');
    expect(showBtn).not.toBeNull();

    act(() => {
      showBtn.click();
    });
    expect(input.type).toBe("text");

    const hideBtn = container.querySelector('button[aria-label="Hide password"]');
    expect(hideBtn).not.toBeNull();

    act(() => {
      hideBtn.click();
    });
    expect(input.type).toBe("password");

    act(() => {
      root.unmount();
    });
    container.remove();
  });
});
