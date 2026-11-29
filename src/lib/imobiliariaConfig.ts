import { hexToHsl } from "@/lib/tenant";

export interface ImobiliariaConfig {
  nome: string;
  endereco: string;
  contato: string;
  email: string;
  site: string;
  usarCoresPersonalizadas: boolean;
  corPrimaria: string;
  corSecundaria: string;
  logo: string | null;
}

export const IMOBILIARIA_STORAGE_KEY = "elite_imobiliaria_config_v1";
export const IMOBILIARIA_UPDATED_EVENT = "elite-imobiliaria-config-updated";

export const DEFAULT_PRIMARY_HEX = "#08142b";
export const DEFAULT_SECONDARY_HEX = "#c8a146";

export const EMPTY_IMOBILIARIA_CONFIG: ImobiliariaConfig = {
  nome: "",
  endereco: "",
  contato: "",
  email: "",
  site: "",
  usarCoresPersonalizadas: false,
  corPrimaria: DEFAULT_PRIMARY_HEX,
  corSecundaria: DEFAULT_SECONDARY_HEX,
  logo: null,
};

export function isValidHexColor(value: string): boolean {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}

export function sanitizeSiteDisplay(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^javascript:/i.test(trimmed)) return "";
  return trimmed.slice(0, 140);
}

export function hasImobiliariaData(cfg: ImobiliariaConfig | null | undefined): boolean {
  if (!cfg) return false;
  return Boolean(
    cfg.nome.trim() ||
      cfg.endereco.trim() ||
      cfg.contato.trim() ||
      cfg.email.trim() ||
      cfg.site.trim() ||
      cfg.logo ||
      cfg.usarCoresPersonalizadas,
  );
}

export function hasImobiliariaHeaderBranding(cfg: ImobiliariaConfig | null | undefined): boolean {
  if (!cfg) return false;
  return Boolean(cfg.nome.trim() || cfg.logo);
}

export function hasImobiliariaCustomColors(cfg: ImobiliariaConfig | null | undefined): boolean {
  if (!cfg) return false;
  return Boolean(
    cfg.usarCoresPersonalizadas &&
      isValidHexColor(cfg.corPrimaria) &&
      isValidHexColor(cfg.corSecundaria),
  );
}

export function buildImobiliariaHeaderSubtitle(cfg: ImobiliariaConfig): string {
  const parts = [cfg.contato.trim(), sanitizeSiteDisplay(cfg.site)].filter(Boolean);
  if (parts.length > 0) return parts.join(" · ");
  if (cfg.email.trim()) return cfg.email.trim();
  if (cfg.endereco.trim()) return cfg.endereco.trim();
  return "Venda Segura";
}

export function getImobiliariaConfig(): ImobiliariaConfig {
  if (typeof window === "undefined") return { ...EMPTY_IMOBILIARIA_CONFIG };
  try {
    const raw = localStorage.getItem(IMOBILIARIA_STORAGE_KEY);
    if (!raw) return { ...EMPTY_IMOBILIARIA_CONFIG };
    const parsed = JSON.parse(raw) as Partial<ImobiliariaConfig>;
    return {
      nome: typeof parsed.nome === "string" ? parsed.nome : "",
      endereco: typeof parsed.endereco === "string" ? parsed.endereco : "",
      contato: typeof parsed.contato === "string" ? parsed.contato : "",
      email: typeof parsed.email === "string" ? parsed.email : "",
      site: typeof parsed.site === "string" ? sanitizeSiteDisplay(parsed.site) : "",
      usarCoresPersonalizadas: Boolean(parsed.usarCoresPersonalizadas),
      corPrimaria:
        typeof parsed.corPrimaria === "string" && isValidHexColor(parsed.corPrimaria)
          ? parsed.corPrimaria
          : DEFAULT_PRIMARY_HEX,
      corSecundaria:
        typeof parsed.corSecundaria === "string" && isValidHexColor(parsed.corSecundaria)
          ? parsed.corSecundaria
          : DEFAULT_SECONDARY_HEX,
      logo: typeof parsed.logo === "string" && parsed.logo.startsWith("data:image/") ? parsed.logo : null,
    };
  } catch {
    return { ...EMPTY_IMOBILIARIA_CONFIG };
  }
}

export function saveImobiliariaConfig(config: ImobiliariaConfig): boolean {
  if (typeof window === "undefined") return false;
  const sanitized: ImobiliariaConfig = {
    nome: config.nome.trim().slice(0, 120),
    endereco: config.endereco.trim().slice(0, 180),
    contato: config.contato.trim().slice(0, 60),
    email: config.email.trim().slice(0, 120),
    site: sanitizeSiteDisplay(config.site),
    usarCoresPersonalizadas: Boolean(config.usarCoresPersonalizadas),
    corPrimaria: isValidHexColor(config.corPrimaria) ? config.corPrimaria.trim() : DEFAULT_PRIMARY_HEX,
    corSecundaria: isValidHexColor(config.corSecundaria) ? config.corSecundaria.trim() : DEFAULT_SECONDARY_HEX,
    logo: config.logo && config.logo.startsWith("data:image/") ? config.logo : null,
  };

  try {
    localStorage.setItem(IMOBILIARIA_STORAGE_KEY, JSON.stringify(sanitized));
    applyImobiliariaTheme(sanitized);
    window.dispatchEvent(new CustomEvent<ImobiliariaConfig>(IMOBILIARIA_UPDATED_EVENT, { detail: sanitized }));
    return true;
  } catch (err) {
    console.error("[ImobiliariaConfig] Failed to save:", err);
    return false;
  }
}

export function clearImobiliariaConfig(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(IMOBILIARIA_STORAGE_KEY);
  } catch {
    // ignore
  }
  applyImobiliariaTheme(null);
  window.dispatchEvent(
    new CustomEvent<ImobiliariaConfig>(IMOBILIARIA_UPDATED_EVENT, {
      detail: { ...EMPTY_IMOBILIARIA_CONFIG },
    }),
  );
}

/**
 * Applies custom brand colors ONLY when the agency explicitly configured and enabled them.
 * When null or disabled, leaves or restores the exact original Simulador Corretor de Elite 4.0 palette.
 */
export function applyImobiliariaTheme(cfg: ImobiliariaConfig | null): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;

  if (!hasImobiliariaCustomColors(cfg)) {
    root.style.removeProperty("--primary");
    root.style.removeProperty("--primary-foreground");
    root.style.removeProperty("--secondary");
    root.style.removeProperty("--secondary-foreground");
    root.style.removeProperty("--navy");
    root.style.removeProperty("--navy-accent");
    root.style.removeProperty("--gold");
    root.style.removeProperty("--gold-bright");
    root.style.removeProperty("--accent");
    root.style.removeProperty("--ring");
    root.removeAttribute("data-imobiliaria-theme");
    return;
  }

  const active = cfg as ImobiliariaConfig;
  const pri = hexToHsl(active.corPrimaria);
  const sec = hexToHsl(active.corSecundaria);

  const navyAccentL = Math.min(92, pri.l + 7);
  const goldBrightL = Math.min(92, sec.l + 5);

  root.style.setProperty("--primary", pri.str);
  root.style.setProperty("--navy", pri.str);
  root.style.setProperty("--navy-accent", `${pri.h} ${pri.s}% ${navyAccentL}%`);
  root.style.setProperty("--primary-foreground", pri.l < 52 ? "0 0% 100%" : "220 70% 10%");

  root.style.setProperty("--secondary", sec.str);
  root.style.setProperty("--gold", sec.str);
  root.style.setProperty("--gold-bright", `${sec.h} ${sec.s}% ${goldBrightL}%`);
  root.style.setProperty("--accent", sec.str);
  root.style.setProperty("--ring", sec.str);
  root.style.setProperty("--secondary-foreground", sec.l < 52 ? "0 0% 100%" : "220 70% 10%");
  root.setAttribute("data-imobiliaria-theme", "custom");
}
