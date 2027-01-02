// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { LanguageSwitch } from "./language-switch";

const reload = vi.fn();
vi.stubGlobal("location", { ...window.location, reload });

afterEach(() => {
  cleanup();
  reload.mockClear();
  document.cookie = "sh_locale=; path=/; max-age=0";
});

it("marca el idioma actual y no recarga si se vuelve a elegir", () => {
  render(<LanguageSwitch />);
  const actual = screen.getByRole("button", { name: "Español" });
  expect(actual.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(actual);
  expect(reload).not.toHaveBeenCalled();
});

it("guarda el otro idioma en la cookie y recarga", () => {
  render(<LanguageSwitch />);
  fireEvent.click(screen.getByRole("button", { name: "English" }));
  expect(document.cookie).toContain("sh_locale=en");
  expect(reload).toHaveBeenCalledOnce();
});
