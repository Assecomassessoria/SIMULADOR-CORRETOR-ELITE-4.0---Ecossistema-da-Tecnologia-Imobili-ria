import { describe, it, expect } from "vitest";
import {
  IMOBILIARIA_LIMITS,
  buildImobiliariaDocId,
  validateImobiliariaInput,
  buildCreateImobiliariaPayload,
  buildUpdateImobiliariaPayload,
  isValidImobiliariaId,
  toImobiliariaConfig,
  type ImobiliariaFirebaseRecord,
} from "./imobiliariasFirebase";

describe("imobiliariasFirebase — Schema, Payload & Blueprint Compliance", () => {
  it("generates deterministic, rules-safe IDs matching ^[a-zA-Z0-9_-]+$", async () => {
    const id1 = await buildImobiliariaDocId("Contato@PrimeImoveis.com.br");
    const id2 = await buildImobiliariaDocId("  contato@primeimoveis.com.br  ");
    expect(id1).toBe(id2);
    expect(isValidImobiliariaId(id1)).toBe(true);
    expect(id1.startsWith("imob_")).toBe(true);
  });

  it("rejects invalid name, email, hex colors, or oversized logos before hitting Firestore", () => {
    expect(
      validateImobiliariaInput({
        nome: "A",
        email: "contato@prime.com",
        usarCoresPersonalizadas: false,
        corPrimaria: "#08142b",
        corSecundaria: "#c8a146",
      }).valid,
    ).toBe(false);

    expect(
      validateImobiliariaInput({
        nome: "Prime Imóveis",
        email: "invalido",
        usarCoresPersonalizadas: false,
        corPrimaria: "#08142b",
        corSecundaria: "#c8a146",
      }).valid,
    ).toBe(false);

    expect(
      validateImobiliariaInput({
        nome: "Prime Imóveis",
        email: "contato@prime.com",
        usarCoresPersonalizadas: true,
        corPrimaria: "javascript:alert(1)",
        corSecundaria: "#c8a146",
      }).valid,
    ).toBe(false);

    const hugeLogo = `data:image/png;base64,${"a".repeat(IMOBILIARIA_LIMITS.logoMax + 10)}`;
    expect(
      validateImobiliariaInput({
        nome: "Prime Imóveis",
        email: "contato@prime.com",
        usarCoresPersonalizadas: false,
        corPrimaria: "#08142b",
        corSecundaria: "#c8a146",
        logo: hugeLogo,
      }).valid,
    ).toBe(false);
  });

  it("builds a complete create payload containing all required blueprint fields and omitting empty optional keys", () => {
    const res = validateImobiliariaInput({
      nome: "Prime Imóveis",
      endereco: "Av. Paulista, 1000",
      contato: "(11) 99999-0000",
      email: "CONTATO@PRIME.COM.BR",
      site: "",
      usarCoresPersonalizadas: true,
      corPrimaria: "#1e3a8a",
      corSecundaria: "#f59e0b",
      logo: null,
    });
    expect(res.valid).toBe(true);
    const payload = buildCreateImobiliariaPayload("imob_abc123", res.sanitized!, "uid_admin_1");
    expect(payload.id).toBe("imob_abc123");
    expect(payload.email).toBe("contato@prime.com.br");
    expect(payload.ownerUid).toBe("uid_admin_1");
    expect(payload.createdBy).toBe("uid_admin_1");
    expect(payload.status).toBe("ativa");
    expect(payload.endereco).toBe("Av. Paulista, 1000");
    expect("site" in payload).toBe(false);
    expect("logo" in payload).toBe(false);
  });

  it("excludes email and status from non-admin update payloads to honor ruleset non-escalation", () => {
    const res = validateImobiliariaInput({
      nome: "Prime Imóveis Atualizada",
      email: "contato@prime.com.br",
      usarCoresPersonalizadas: false,
      corPrimaria: "#08142b",
      corSecundaria: "#c8a146",
      status: "inativa",
    });
    expect(res.valid).toBe(true);

    const ownerPayload = buildUpdateImobiliariaPayload(res.sanitized!, false);
    expect("email" in ownerPayload).toBe(false);
    expect("status" in ownerPayload).toBe(false);
    expect(ownerPayload.nome).toBe("Prime Imóveis Atualizada");

    const adminPayload = buildUpdateImobiliariaPayload(res.sanitized!, true);
    expect(adminPayload.email).toBe("contato@prime.com.br");
    expect(adminPayload.status).toBe("inativa");
  });

  it("converts a Firestore ImobiliariaFirebaseRecord cleanly into local ImobiliariaConfig", () => {
    const rec: ImobiliariaFirebaseRecord = {
      id: "imob_1",
      nome: "Elite Realty",
      endereco: "Rua A, 123",
      contato: "(11) 98888-7777",
      email: "contato@eliterealty.com.br",
      site: "https://eliterealty.com.br",
      usarCoresPersonalizadas: true,
      corPrimaria: "#064e3b",
      corSecundaria: "#d97706",
      logo: "data:image/png;base64,iVBORw0KGgo=",
      status: "ativa",
      ownerUid: "uid1",
      createdBy: "uid1",
    };

    const cfg = toImobiliariaConfig(rec);
    expect(cfg.nome).toBe("Elite Realty");
    expect(cfg.usarCoresPersonalizadas).toBe(true);
    expect(cfg.corPrimaria).toBe("#064e3b");
    expect(cfg.logo).toBe("data:image/png;base64,iVBORw0KGgo=");
  });
});
