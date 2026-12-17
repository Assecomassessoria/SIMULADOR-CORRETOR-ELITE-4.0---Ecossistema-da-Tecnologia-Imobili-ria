import { beforeEach, describe, expect, it } from "vitest";
import {
  DIARIO_STORAGE_PREFIX,
  FRASES_DO_DIA,
  MESES_CONFIG,
  PERGUNTAS_EXAME,
  REFLEXOES_TEMPLATES,
  clampDiarioDay,
  getDiarioDayData,
  getDiarioField,
  saveDiarioField,
} from "./diarioCorretorData";

describe("diarioCorretorData", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("covers all 12 months continuously from Day 1 to Day 365", () => {
    expect(MESES_CONFIG).toHaveLength(12);
    expect(MESES_CONFIG[0].inicio).toBe(1);
    expect(MESES_CONFIG[11].fim).toBe(365);

    let totalDays = 0;
    for (let i = 0; i < MESES_CONFIG.length; i++) {
      const mes = MESES_CONFIG[i];
      const expectedCount = mes.fim - mes.inicio + 1;
      expect(mes.principios).toHaveLength(expectedCount);
      expect(mes.acoes.length).toBeGreaterThan(0);
      if (i > 0) {
        expect(mes.inicio).toBe(MESES_CONFIG[i - 1].fim + 1);
      }
      totalDays += expectedCount;
    }

    expect(totalDays).toBe(365);
    expect(REFLEXOES_TEMPLATES).toHaveLength(12);
    expect(PERGUNTAS_EXAME).toHaveLength(8);
    expect(FRASES_DO_DIA).toHaveLength(24);
  });

  it("returns complete non-empty content for every single day from 1 to 365", () => {
    for (let day = 1; day <= 365; day++) {
      const data = getDiarioDayData(day);
      expect(data.day).toBe(day);
      expect(data.dayOfMonth).toBeGreaterThanOrEqual(1);
      expect(data.principio.trim().length).toBeGreaterThan(0);
      expect(data.acao.trim().length).toBeGreaterThan(0);
      expect(data.reflexao.trim().length).toBeGreaterThan(0);
      expect(data.pergunta.trim().length).toBeGreaterThan(0);
      expect(data.frase.trim().length).toBeGreaterThan(0);
    }

    const day1 = getDiarioDayData(1);
    expect(day1.mes.nome).toBe("Janeiro");
    expect(day1.dayOfMonth).toBe(1);
    expect(day1.principio).toBe("Meta com número e prazo");

    const day365 = getDiarioDayData(365);
    expect(day365.mes.nome).toBe("Dezembro");
    expect(day365.dayOfMonth).toBe(31);
    expect(day365.principio).toBe("Pronto para recomeçar");
  });

  it("clamps invalid or out-of-range day inputs between 1 and 365", () => {
    expect(clampDiarioDay(0)).toBe(1);
    expect(clampDiarioDay(-10)).toBe(1);
    expect(clampDiarioDay("abc")).toBe(1);
    expect(clampDiarioDay(400)).toBe(365);
    expect(clampDiarioDay("152")).toBe(152);
  });

  it("persists and reads diary notes using the diario_elite_ localStorage prefix", () => {
    saveDiarioField("day_1_note", "Meta definida e revisada no CRM.");
    expect(window.localStorage.getItem(`${DIARIO_STORAGE_PREFIX}day_1_note`)).toBe(
      "Meta definida e revisada no CRM."
    );
    expect(getDiarioField("day_1_note")).toBe("Meta definida e revisada no CRM.");
    expect(getDiarioField("non_existent_key")).toBe("");
  });
});
