import { describe, it, expect, beforeEach } from "vitest";
import {
  buildCreateDiarioPayload,
  buildDiarioDocId,
  buildUpdateDiarioPayload,
  clampCounter,
  computeChecklistProgress,
  computeGoalCompletion,
  computeLast7DaysSummary,
  computePerformanceScore,
  computeStreakDays,
  createDefaultDiarioEntry,
  deleteLocalDiarioEntry,
  DIARIO_LIMITS,
  DIARIO_STORAGE_KEY,
  formatDiarioWhatsAppText,
  formatIsoDatePtBr,
  isValidIsoDate,
  loadLocalDiarioEntries,
  sanitizeDiarioEntry,
  saveLocalDiarioEntry,
  shiftIsoDate,
} from "./diarioPerformance";

describe("diarioPerformance", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("validates and shifts ISO dates accurately", () => {
    expect(isValidIsoDate("2026-12-17")).toBe(true);
    expect(isValidIsoDate("2026-02-30")).toBe(false);
    expect(isValidIsoDate("17/12/2026")).toBe(false);
    expect(shiftIsoDate("2026-12-17", -1)).toBe("2026-12-16");
    expect(shiftIsoDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(formatIsoDatePtBr("2026-12-17")).toBe("17/12/2026");
  });

  it("clamps counters and sanitizes oversized reflection fields to blueprint limits", () => {
    expect(clampCounter(-50)).toBe(0);
    expect(clampCounter(999999)).toBe(DIARIO_LIMITS.counterMax);
    expect(clampCounter(4.6)).toBe(5);

    const entry = sanitizeDiarioEntry({
      data: "2026-12-17",
      prospeccoes: 50000,
      metaProspeccoes: -10,
      vitorias: "A".repeat(2500),
      desafios: "B".repeat(2000),
      acaoAmanha: "C".repeat(2000),
    });

    expect(entry.prospeccoes).toBe(DIARIO_LIMITS.counterMax);
    expect(entry.metaProspeccoes).toBe(0);
    expect(entry.vitorias.length).toBe(DIARIO_LIMITS.reflectionMax);
    expect(entry.desafios.length).toBe(DIARIO_LIMITS.reflectionMax);
    expect(entry.acaoAmanha.length).toBe(DIARIO_LIMITS.reflectionMax);
    expect(entry.checklist.length).toBe(9);
    expect(entry.prioridades.length).toBe(3);
  });

  it("computes checklist progress, goal completion, and weighted daily score", () => {
    const entry = createDefaultDiarioEntry("2026-12-17");
    entry.prospeccoes = 20;
    entry.followups = 30;
    entry.simulacoes = 5;
    entry.visitas = 2;
    entry.propostas = 2;
    entry.captacoes = 3;
    entry.checklist = entry.checklist.map((item) => ({ ...item, concluido: true }));
    entry.prioridades = [
      { id: "p1", texto: "Fechar pasta cliente João", concluido: true },
      { id: "p2", texto: "Enviar 5 simulações Caixa", concluido: true },
      { id: "p3", texto: "", concluido: false },
    ];

    expect(computeChecklistProgress(entry)).toEqual({ done: 9, total: 9, pct: 100 });
    expect(computeGoalCompletion(entry)).toBe(100);
    expect(computePerformanceScore(entry)).toBe(100);
  });

  it("computes consecutive streak and 7-day rolling totals", () => {
    const d1 = createDefaultDiarioEntry("2026-12-17");
    d1.prospeccoes = 15;
    d1.simulacoes = 4;

    const d2 = createDefaultDiarioEntry("2026-12-16");
    d2.prospeccoes = 20;
    d2.visitas = 2;

    const d3 = createDefaultDiarioEntry("2026-12-15");
    d3.followups = 10;

    // Gap on 2026-12-14
    const d5 = createDefaultDiarioEntry("2026-12-13");
    d5.propostas = 1;

    const map = {
      [d1.data]: d1,
      [d2.data]: d2,
      [d3.data]: d3,
      [d5.data]: d5,
    };

    expect(computeStreakDays(map, "2026-12-17")).toBe(3);

    const summary = computeLast7DaysSummary(map, "2026-12-17");
    expect(summary.activeDays).toBe(4);
    expect(summary.prospeccoes).toBe(35);
    expect(summary.simulacoes).toBe(4);
    expect(summary.visitas).toBe(2);
    expect(summary.propostas).toBe(1);
  });

  it("persists and deletes entries in localStorage cleanly", () => {
    const entry = createDefaultDiarioEntry("2026-12-17");
    entry.simulacoes = 6;
    entry.vitorias = "Duas aprovações Caixa no mesmo dia";

    saveLocalDiarioEntry(entry);
    expect(localStorage.getItem(DIARIO_STORAGE_KEY)).toBeTruthy();

    const loaded = loadLocalDiarioEntries();
    expect(loaded["2026-12-17"]?.simulacoes).toBe(6);
    expect(loaded["2026-12-17"]?.vitorias).toBe("Duas aprovações Caixa no mesmo dia");

    deleteLocalDiarioEntry("2026-12-17");
    expect(loadLocalDiarioEntries()["2026-12-17"]).toBeUndefined();
  });

  it("builds rules-compliant Firestore create/update payloads and doc IDs", () => {
    const docId = buildDiarioDocId("user_abc-123", "2026-12-17");
    expect(docId).toBe("user_abc-123_2026-12-17");
    expect(docId).toMatch(/^[a-zA-Z0-9_-]+$/);

    const entry = createDefaultDiarioEntry("2026-12-17");
    entry.vitorias = "Venda fechada";

    const createPayload = buildCreateDiarioPayload(docId, "user_abc-123", entry);
    expect(createPayload.id).toBe(docId);
    expect(createPayload.ownerUid).toBe("user_abc-123");
    expect(createPayload.data).toBe("2026-12-17");
    expect(createPayload.vitorias).toBe("Venda fechada");
    expect("desafios" in createPayload).toBe(false);
    expect(typeof createPayload.checklistJson).toBe("string");
    expect((createPayload.checklistJson as string).length).toBeLessThanOrEqual(DIARIO_LIMITS.checklistJsonMax);

    const updatePayload = buildUpdateDiarioPayload(entry);
    expect("id" in updatePayload).toBe(false);
    expect("ownerUid" in updatePayload).toBe(false);
    expect("data" in updatePayload).toBe(false);
    expect("createdAt" in updatePayload).toBe(false);
    expect(updatePayload.vitorias).toBe("Venda fechada");
  });

  it("formats structured WhatsApp daily summary text", () => {
    const entry = createDefaultDiarioEntry("2026-12-17");
    entry.prospeccoes = 18;
    entry.simulacoes = 5;
    entry.prioridades[0] = { id: "p1", texto: "Enviar proposta unidade 402", concluido: true };
    entry.vitorias = "Cliente aprovou fluxo pró-soluto";

    const text = formatDiarioWhatsAppText(entry, "Carlos Silva");
    expect(text).toContain("DIÁRIO DO CORRETOR DE ALTA PERFORMANCE");
    expect(text).toContain("17/12/2026");
    expect(text).toContain("Carlos Silva");
    expect(text).toContain("Prospecções Ativas: 18/20");
    expect(text).toContain("[x] Enviar proposta unidade 402");
    expect(text).toContain("Cliente aprovou fluxo pró-soluto");
  });
});
