import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { setLang } from "../../lib/i18n";
import { I18nProvider } from "../../context/i18n-context";
import { DevModeProvider } from "../../context/dev-mode-context";
import * as api from "../../lib/dev-mode-api";
import { DevModeToggle } from "./dev-mode-toggle";

vi.mock("../../lib/dev-mode-api", () => ({ getDevMode: vi.fn(), setDevMode: vi.fn() }));
const getDevMode = vi.mocked(api.getDevMode);
const setDevMode = vi.mocked(api.setDevMode);

function mount() {
  return render(
    <I18nProvider>
      <DevModeProvider>
        <DevModeToggle />
      </DevModeProvider>
    </I18nProvider>,
  );
}

beforeEach(() => {
  setLang("en");
  getDevMode.mockReset().mockResolvedValue({ enabled: false });
  setDevMode.mockReset().mockImplementation(async (enabled) => ({ enabled }));
});
afterEach(cleanup);

describe("FE-DEV-01 DevModeToggle", () => {
  it("UTCID01 shows the state read from the server", async () => {
    getDevMode.mockResolvedValue({ enabled: true });
    mount();
    await waitFor(() => expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true"));
  });

  it("UTCID02 switching it on saves and updates the switch", async () => {
    mount();
    await waitFor(() => expect(getDevMode).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("switch", { name: "Dev mode" }));
    await waitFor(() => expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true"));
    expect(setDevMode).toHaveBeenCalledWith(true);
  });

  it("UTCID03 a failed save says so and keeps the old state", async () => {
    setDevMode.mockRejectedValue(new Error("403"));
    mount();
    await waitFor(() => expect(getDevMode).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("switch"));
    await screen.findByText("Could not change dev mode. Try again.");
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("false");
  });
});
