import { describe, it, expect } from "vitest";
import {
  SIMULADOR_PDF_TITLE,
  buildSimulacaoModelo02PrintHtml,
  buildSimulacaoTecnicaPrintHtml,
} from "./SimulacaoTecnica";
import { OFFICIAL_LOGO_URL } from "./SystemLogo";

const mockFields: Record<string, string> = {
  infoEmp: "Residencial Vista Verde",
  infoCli: '<script>alert("xss")</script>João Silva',
  infoM2: "68",
  infoAndar: "8",
  infoApto: "804",
  infoCons: "Carlos Corretor",
  infoCreci: "12345-F",
  infoCpf: "",
  avaliacao: "R$ 320.000,00",
  lancamento: "R$ 275.000,00",
  campanha: "R$ 5.000,00",
  parcelaCaixa: "R$ 1.850,00",
  percObras: "40",
  aprovacao: "R$ 204.000,00",
  fgts: "R$ 10.627,05",
  subsidio: "R$ 0,00",
  casa: "R$ 0,00",
  resultPercentual: "2",
  fluxoConstAdicional: "R$ 0,00",
  nrParcelasFluxo: "40",
  intermediarias: "R$ 18.000,00",
  parcInterm: "6",
  chaves: "R$ 11.320,95",
  parcelasObras: "40",
  percMaxPosObras: "0",
  planoMesesPosObras: "0",
};

const mockResults = {
  descLanc: 45000,
  documentos: 11000,
  beneficios: 61000,
  totalAprov: 214627.05,
  percAprov: 78.05,
  futuroCaixa: 740,
  entradaConstrutora: 55372.95,
  atoClienteValor: 4000,
  sinalValor: 5400,
  fluxoObras: 45972.95,
  valorIntermParc: 3000,
  subtotal: 16652,
  valorObras: 416.3,
  totalFluxoObrasConst: 45972.95,
  percBeneficios: 22.18,
  totalPosObras: 0,
  prestacaoEstimadaPosObras: 0,
};

describe("SimulacaoTecnica Gerar PDF HTML builders", () => {
  it("renders Gerar PDF with Simulador Corretor Elite watermark and exact title text", () => {
    const html = buildSimulacaoTecnicaPrintHtml({
      fields: mockFields,
      results: mockResults,
      dataTexto: "Simulação realizada em 28/11/2026",
      watermarkSrc: "/logo-elite.jpg",
    });

    expect(SIMULADOR_PDF_TITLE).toBe(
      "💎 SIMULADOR CORRETOR DE ELITE 4.0 - SIMULAÇÕES PERSONALIZADAS",
    );
    expect(html).toContain(`<h1>${SIMULADOR_PDF_TITLE}</h1>`);
    expect(html).toContain(`<div class="footer">${SIMULADOR_PDF_TITLE}</div>`);
    expect(html).toContain('class="watermark"');
    expect(html).toContain('src="/logo-elite.jpg"');
    expect(html).toContain(OFFICIAL_LOGO_URL);
    expect(html).toContain("SIMULADOR CORRETOR DE ELITE 4.0 - SIMULAÇÕES PERSONALIZADAS");
    expect(html).toContain("window.print()");
    expect(html).not.toContain("<script>alert");
  });

  it("renders Modelo 02 with the soft simulator watermark and updated footer text", () => {
    const html = buildSimulacaoModelo02PrintHtml({
      fields: mockFields,
      results: mockResults,
      dataTexto: "Simulação realizada em 28/11/2026",
      watermarkSrc: "data:image/png;base64,abc123",
      dd: "28",
      mm: "11",
      yyyy: "2026",
      ref: "#2026-1234",
    });

    expect(html).toContain('class="watermark"');
    expect(html).toContain('src="data:image/png;base64,abc123"');
    expect(html).toContain(SIMULADOR_PDF_TITLE);
    expect(html).toContain("Emitido em 28/11/2026");
    expect(html).not.toContain("<script>alert");
  });
});
