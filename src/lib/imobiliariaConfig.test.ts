import { describe, it, expect, beforeEach } from "vitest";
import {
  applyImobiliariaTheme,
  buildImobiliariaHeaderSubtitle,
  clearImobiliariaConfig,
  DEFAULT_PRIMARY_HEX,
  DEFAULT_SECONDARY_HEX,
  EMPTY_IMOBILIARIA_CONFIG,
  getImobiliariaConfig,
  hasImobiliariaCustomColors,
  hasImobiliariaHeaderBranding,
  IMOBILIARIA_UPDATED_EVENT,
  saveImobiliariaConfig,
} from "./imobiliariaConfig";
import { validatePassword } from "./eliteUtils";

describe("AdminPanel ADMIN123 access & Imobiliaria personalization config", () => {
  beforeEach(() => {
    localStorage.clear();
    applyImobiliariaTheme(null);
  });

  it("validates ADMIN123 for AdminPanel access reliably", async () => {
    const okUpper = await validatePassword("ADMIN123", "admin");
    expect(okUpper.valid).toBe(true);
    expect(okUpper.accessLevel).toBe("admin");

    const okTrimmed = await validatePassword("  admin123  ", "admin");
    expect(okTrimmed.valid).toBe(true);
  });

  it("keeps default simulator header and theme untouched when no Imobiliaria config is saved", () => {
    const cfg = getImobiliariaConfig();
    expect(cfg).toEqual(EMPTY_IMOBILIARIA_CONFIG);
    expect(hasImobiliariaHeaderBranding(cfg)).toBe(false);
    expect(hasImobiliariaCustomColors(cfg)).toBe(false);

    applyImobiliariaTheme(cfg);
    expect(document.documentElement.style.getPropertyValue("--primary")).toBe("");
    expect(document.documentElement.style.getPropertyValue("--navy")).toBe("");
    expect(document.documentElement.style.getPropertyValue("--gold")).toBe("");
    expect(document.documentElement.getAttribute("data-imobiliaria-theme")).toBeNull();
  });

  it("saves Imobiliaria details, applies custom colors, dispatches live event, and restores default cleanly", () => {
    let eventFired = false;
    const listener = () => {
      eventFired = true;
    };
    window.addEventListener(IMOBILIARIA_UPDATED_EVENT, listener);

    const saved = saveImobiliariaConfig({
      nome: "Prime Imóveis SP",
      endereco: "Av. Paulista, 1000 - São Paulo/SP",
      contato: "(11) 98888-7777",
      email: "contato@primeimoveis.com.br",
      site: "https://primeimoveis.com.br",
      usarCoresPersonalizadas: true,
      corPrimaria: "#064e3b",
      corSecundaria: "#d97706",
      logo: "data:image/png;base64,iVBORw0KGgo=",
    });

    window.removeEventListener(IMOBILIARIA_UPDATED_EVENT, listener);

    expect(saved).toBe(true);
    expect(eventFired).toBe(true);

    const loaded = getImobiliariaConfig();
    expect(loaded.nome).toBe("Prime Imóveis SP");
    expect(loaded.endereco).toBe("Av. Paulista, 1000 - São Paulo/SP");
    expect(loaded.contato).toBe("(11) 98888-7777");
    expect(loaded.email).toBe("contato@primeimoveis.com.br");
    expect(loaded.site).toBe("https://primeimoveis.com.br");
    expect(loaded.logo).toBe("data:image/png;base64,iVBORw0KGgo=");
    expect(hasImobiliariaHeaderBranding(loaded)).toBe(true);
    expect(hasImobiliariaCustomColors(loaded)).toBe(true);
    expect(buildImobiliariaHeaderSubtitle(loaded)).toBe(
      "(11) 98888-7777 · https://primeimoveis.com.br",
    );

    expect(document.documentElement.getAttribute("data-imobiliaria-theme")).toBe("custom");
    expect(document.documentElement.style.getPropertyValue("--navy")).not.toBe("");
    expect(document.documentElement.style.getPropertyValue("--gold")).not.toBe("");

    clearImobiliariaConfig();
    const afterClear = getImobiliariaConfig();
    expect(afterClear).toEqual(EMPTY_IMOBILIARIA_CONFIG);
    expect(document.documentElement.getAttribute("data-imobiliaria-theme")).toBeNull();
    expect(document.documentElement.style.getPropertyValue("--navy")).toBe("");
    expect(document.documentElement.style.getPropertyValue("--gold")).toBe("");
  });

  it("sanitizes unsafe site URLs and invalid hex colors on save", () => {
    saveImobiliariaConfig({
      nome: "Imob Teste",
      endereco: "",
      contato: "",
      email: "",
      site: "javascript:alert(1)",
      usarCoresPersonalizadas: false,
      corPrimaria: "not-a-hex",
      corSecundaria: "bad",
      logo: "https://untrusted.example/logo.png",
    });

    const loaded = getImobiliariaConfig();
    expect(loaded.site).toBe("");
    expect(loaded.corPrimaria).toBe(DEFAULT_PRIMARY_HEX);
    expect(loaded.corSecundaria).toBe(DEFAULT_SECONDARY_HEX);
    expect(loaded.logo).toBeNull();
    expect(document.documentElement.getAttribute("data-imobiliaria-theme")).toBeNull();
  });
});
