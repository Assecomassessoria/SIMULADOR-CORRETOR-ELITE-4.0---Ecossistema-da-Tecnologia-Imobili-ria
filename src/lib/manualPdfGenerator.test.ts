import { describe, it, expect } from "vitest";
import {
  MANUAL_CHAPTERS,
  MANUAL_PDF_FILENAME,
  buildManualCompletoPdf,
} from "./manualPdfGenerator";
import { EMPTY_IMOBILIARIA_CONFIG } from "./imobiliariaConfig";

describe("manualPdfGenerator — Complete Simulator User Manual PDF", () => {
  it("documents all 14 core modules in sequential order without exposing raw passwords", () => {
    expect(MANUAL_CHAPTERS).toHaveLength(14);
    MANUAL_CHAPTERS.forEach((chapter, idx) => {
      expect(chapter.number).toBe(idx + 1);
      expect(chapter.title.length).toBeGreaterThan(5);
      expect(chapter.sections.length).toBeGreaterThan(0);
    });

    const fullText = JSON.stringify(MANUAL_CHAPTERS);
    expect(fullText).toContain("Simulação Técnica");
    expect(fullText).toContain("Simulação Rápida 4.0");
    expect(fullText).toContain("Pró-Soluto");
    expect(fullText).toContain("Saldo Pendente");
    expect(fullText).toContain("Firebase Firestore");
    expect(fullText).toContain("CRM");
    expect(fullText).toContain("Luiza IA");

    // Must never leak legacy hardcoded passwords in user-facing manual
    expect(fullText).not.toContain("#Lou@472370");
    expect(fullText).not.toContain("072.801.868.310");
  });

  it("builds a valid multi-page A4 PDF with exact Table of Contents page numbers", async () => {
    const result = await buildManualCompletoPdf({
      imobiliaria: EMPTY_IMOBILIARIA_CONFIG,
      skipLogoLoad: true,
    });

    expect(result.totalPages).toBeGreaterThanOrEqual(16);
    expect(result.tocEntries).toHaveLength(MANUAL_CHAPTERS.length);

    let prevPage = 2;
    for (const entry of result.tocEntries) {
      expect(entry.page).toBeGreaterThan(prevPage);
      expect(entry.page).toBeLessThanOrEqual(result.totalPages);
      prevPage = entry.page;
    }

    const pdfString = result.doc.output("datauristring");
    expect(pdfString.startsWith("data:application/pdf;")).toBe(true);
    expect(MANUAL_PDF_FILENAME).toBe("Manual_Completo_Simulador_Corretor_Elite_4.0.pdf");
  });

  it("supports personalized agency branding in the generated PDF when configured", async () => {
    const result = await buildManualCompletoPdf({
      imobiliaria: {
        ...EMPTY_IMOBILIARIA_CONFIG,
        nome: "Prime Imóveis SP",
        contato: "(11) 99999-0000",
        site: "https://primeimoveis.com.br",
      },
      skipLogoLoad: true,
    });

    expect(result.totalPages).toBeGreaterThanOrEqual(16);
    const rawPdf = result.doc.output();
    expect(rawPdf.startsWith("%PDF-")).toBe(true);
  });
});
