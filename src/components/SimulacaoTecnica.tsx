import { useState, useCallback, useRef, useEffect, Component, ReactNode } from "react";
import {
  Share2,
  Printer,
  Mail,
  MessageSquare,
  FileText,
  Trash2,
  ExternalLink,
  Image,
  X,
  CalendarClock,
  FileCheck,
  QrCode,
  FolderOpen,
  ChevronDown,
  ChevronUp,
  BarChart3,
  FileSignature,
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from "recharts";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { formatCurrency, parseCurrency, formatCurrencyInput, formatCRECI, AdminData } from "@/lib/eliteUtils";
import RelatorioVencimentos from "@/components/RelatorioVencimentos";
import { useToast } from "@/hooks/use-toast";
import Simulacao40 from "@/components/Simulacao40";
import SimulacaoCustom from "@/components/SimulacaoCustom";
import WhatsappQrCard from "@/components/marketing/WhatsappQrCard";
import { useUnidadeLookup } from "@/hooks/useUnidadeLookup";
import DocumentModal from "@/components/DocumentModal";
import PropostaClienteModal, { escapeHtml } from "@/components/PropostaClienteModal";
import { OFFICIAL_LOGO_LOCAL, OFFICIAL_LOGO_PWA, OFFICIAL_LOGO_URL } from "@/components/SystemLogo";

export const SIMULADOR_PDF_TITLE =
  "💎 SIMULADOR CORRETOR DE ELITE 4.0 - SIMULAÇÕES PERSONALIZADAS";

function isSafePrintImgSrc(src?: string | null): src is string {
  if (!src) return false;
  const trimmed = src.trim();
  return (
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("blob:")
  );
}

async function loadWatermarkLogoDataUrl(): Promise<string | null> {
  const sources = [OFFICIAL_LOGO_LOCAL, OFFICIAL_LOGO_PWA, OFFICIAL_LOGO_URL];

  for (const src of sources) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = "anonymous";
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Watermark image load failed"));
        el.src = src;
      });

      const size = 520;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2 - 8, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(img, 8, 8, size - 16, size - 16);
      ctx.restore();

      return canvas.toDataURL("image/png");
    } catch {
      // Try next fallback logo
    }
  }

  return null;
}

function openPrintHtmlInNewTab(html: string): void {
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.target = "_blank";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}

export interface SimulacaoTecnicaPrintParams {
  fields: Record<string, string>;
  results: CalcResults;
  dataTexto: string;
  watermarkSrc: string;
  empImg?: string | null;
  brokerImg?: string | null;
}

export function buildSimulacaoTecnicaPrintHtml(params: SimulacaoTecnicaPrintParams): string {
  const { fields, results, dataTexto, watermarkSrc, empImg, brokerImg } = params;
  const safeWatermark = isSafePrintImgSrc(watermarkSrc)
    ? escapeHtml(watermarkSrc)
    : escapeHtml(OFFICIAL_LOGO_LOCAL);
  const safeEmpImg = isSafePrintImgSrc(empImg) ? escapeHtml(empImg) : "";
  const safeBrokerImg = isSafePrintImgSrc(brokerImg) ? escapeHtml(brokerImg) : "";

  const headerImagesHtml =
    safeEmpImg || safeBrokerImg
      ? `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
          <div>${safeEmpImg ? `<img src="${safeEmpImg}" alt="Empreendimento" style="max-height:70px;max-width:200px;object-fit:contain;border-radius:6px;" />` : ""}</div>
          <div>${safeBrokerImg ? `<img src="${safeBrokerImg}" alt="Corretor" style="height:70px;width:70px;object-fit:cover;border-radius:50%;border:2px solid #C5A028;" />` : ""}</div>
        </div>`
      : "";

  const basePosObras = Math.max(
    0,
    (parseCurrency(fields.lancamento || "") || 0) - (parseCurrency(fields.campanha || "") || 0),
  );
  const percTotalConstrutora = (
    parseCurrency(fields.lancamento || "")
      ? (results.subtotal / parseCurrency(fields.lancamento || "")) * 100
      : 0
  ).toFixed(2);

  return `<!DOCTYPE html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(SIMULADOR_PDF_TITLE)}</title>
    <style>
      @page { size: A4 portrait; margin: 12mm; }
      * {
        box-sizing: border-box;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      body {
        font-family: 'Poppins', Arial, sans-serif;
        padding: 20px;
        margin: 0;
        color: #0A192F;
        background: #ffffff;
      }
      .print-toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 18px;
        margin: -20px -20px 18px -20px;
        background: #0A192F;
        color: #ffffff;
        border-bottom: 2px solid #C5A028;
      }
      .print-toolbar-title {
        font-size: 12px;
        font-weight: 700;
        color: #E2C058;
      }
      .print-toolbar-btn {
        cursor: pointer;
        border: 0;
        border-radius: 6px;
        padding: 9px 16px;
        font-size: 12px;
        font-weight: 700;
        background: linear-gradient(135deg, #D4AF37, #F1D37A);
        color: #0A192F;
      }
      .watermark {
        position: fixed;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        pointer-events: none;
        z-index: 0;
      }
      .watermark img {
        width: 96mm;
        height: 96mm;
        object-fit: cover;
        border-radius: 50%;
        opacity: 0.08;
        filter: grayscale(10%);
      }
      .watermark-caption {
        margin-top: 4mm;
        font-size: 8.5pt;
        font-weight: 700;
        letter-spacing: 1.8px;
        text-transform: uppercase;
        color: #0A192F;
        opacity: 0.075;
        text-align: center;
        max-width: 150mm;
      }
      .print-content {
        position: relative;
        z-index: 1;
        max-width: 820px;
        margin: 0 auto;
      }
      h1 {
        font-size: 15px;
        text-align: center;
        border-bottom: 2px solid #C5A028;
        padding-bottom: 8px;
        margin-top: 0;
      }
      .section {
        margin: 14px 0;
        padding: 12px;
        border: 1px solid #d5dbe3;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.84);
        break-inside: avoid;
      }
      .section h2 {
        font-size: 13px;
        color: #0A192F;
        border-bottom: 1px solid #C5A028;
        padding-bottom: 4px;
        margin-top: 0;
        margin-bottom: 8px;
      }
      .row { display: flex; gap: 16px; margin: 6px 0; flex-wrap: wrap; }
      .field { flex: 1; min-width: 180px; }
      .field label { font-size: 10px; font-weight: 600; color: #555; display: block; }
      .field span { font-size: 13px; font-weight: 600; }
      .highlight { color: #C5A028; font-weight: 700; }
      .legal-box {
        margin: 18px 0 12px;
        padding: 14px;
        border: 1px solid #C5A028;
        border-radius: 6px;
        font-size: 11px;
        color: #0A192F;
        line-height: 1.6;
        text-align: justify;
        background: rgba(255, 255, 255, 0.86);
        break-inside: avoid;
      }
      .footer {
        text-align: center;
        font-size: 10px;
        font-weight: 700;
        color: #475569;
        margin-top: 14px;
        border-top: 1px solid #ddd;
        padding-top: 8px;
      }
      @media print {
        body { padding: 0; }
        .print-toolbar { display: none !important; }
      }
    </style>
  </head>
  <body>
    <div class="print-toolbar">
      <span class="print-toolbar-title">${escapeHtml(SIMULADOR_PDF_TITLE)}</span>
      <button type="button" class="print-toolbar-btn" onclick="window.print()">Imprimir / Salvar PDF</button>
    </div>

    <div class="watermark" aria-hidden="true">
      <img src="${safeWatermark}" alt="" onerror="this.onerror=null;this.src='${escapeHtml(OFFICIAL_LOGO_URL)}';" />
      <div class="watermark-caption">SIMULADOR CORRETOR DE ELITE 4.0 - SIMULAÇÕES PERSONALIZADAS</div>
    </div>

    <div class="print-content">
      ${headerImagesHtml}
      <h1>${escapeHtml(SIMULADOR_PDF_TITLE)}</h1>
      <p style="text-align:center;font-size:11px;color:#64748b;margin-top:4px;">${escapeHtml(dataTexto)}</p>

      <div class="section">
        <h2>Dados do Empreendimento</h2>
        <div class="row">
          <div class="field"><label>Empreendimento</label><span>${escapeHtml(fields.infoEmp || "-")}</span></div>
          <div class="field"><label>Cliente</label><span>${escapeHtml(fields.infoCli || "-")}</span></div>
        </div>
        <div class="row">
          <div class="field"><label>Unidade m²</label><span>${escapeHtml(fields.infoM2 || "-")}</span></div>
          <div class="field"><label>Andar</label><span>${escapeHtml(fields.infoAndar || "-")}</span></div>
          <div class="field"><label>Apto</label><span>${escapeHtml(fields.infoApto || "-")}</span></div>
        </div>
        <div class="row">
          <div class="field"><label>Consultor</label><span>${escapeHtml(fields.infoCons || "-")}</span></div>
          <div class="field"><label>CRECI</label><span>${escapeHtml(fields.infoCreci || "-")}</span></div>
        </div>
        ${fields.infoCpf ? `<div class="row"><div class="field"><label>CPF</label><span>${escapeHtml(fields.infoCpf)}</span></div></div>` : ""}
      </div>

      <div class="section">
        <h2>Simulação Técnica (Empreendimento)</h2>
        <div class="row">
          <div class="field"><label>Valor Avaliação CAIXA</label><span>${escapeHtml(fields.avaliacao || "-")}</span></div>
          <div class="field"><label>Valor de Lançamento</label><span>${escapeHtml(fields.lancamento || "-")}</span></div>
        </div>
        <div class="row">
          <div class="field"><label>Desconto de Lançamento</label><span>${escapeHtml(formatCurrency(results.descLanc))}</span></div>
          <div class="field"><label>Doc + ITBI Grátis (4%)</label><span>${escapeHtml(formatCurrency(results.documentos))}</span></div>
        </div>
        <div class="row">
          <div class="field"><label>Desconto Campanha</label><span>${escapeHtml(fields.campanha || "-")}</span></div>
          <div class="field"><label>Total Benefícios</label><span class="highlight">${escapeHtml(formatCurrency(results.beneficios))}</span></div>
        </div>
      </div>

      <div class="section">
        <h2>Parcela Aproximada CAIXA</h2>
        <div class="row">
          <div class="field"><label>Parcela Futura Caixa</label><span>${escapeHtml(fields.parcelaCaixa || "-")}</span></div>
          <div class="field"><label>% Fase Obras</label><span>${escapeHtml(fields.percObras || "0")}%</span></div>
          <div class="field"><label>Valor Aprox. Fase Obras</label><span>${escapeHtml(formatCurrency(results.futuroCaixa))}</span></div>
        </div>
      </div>

      <div class="section">
        <h2>Simulação Portal CAIXA</h2>
        <div class="row">
          <div class="field"><label>Simulação CAIXA</label><span>${escapeHtml(fields.aprovacao || "-")}</span></div>
          <div class="field"><label>FGTS</label><span>${escapeHtml(fields.fgts || "-")}</span></div>
        </div>
        <div class="row">
          <div class="field"><label>Subsídio Gov.</label><span>${escapeHtml(fields.subsidio || "-")}</span></div>
          <div class="field"><label>FGTS | Subsidio Estadual</label><span>${escapeHtml(fields.casa || "-")}</span></div>
        </div>
        <div class="row">
          <div class="field"><label>Total Aprovação</label><span class="highlight">${escapeHtml(formatCurrency(results.totalAprov))}${results.percAprov > 0 ? ` (${escapeHtml(results.percAprov.toFixed(2).replace(".", ","))}%)` : ""}</span></div>
        </div>
      </div>

      <div class="section">
        <h2>Entrada Construtora | Proposta Fluxo Pagamento</h2>
        <div class="row">
          <div class="field"><label>Entrada Cliente</label><span class="highlight">${escapeHtml(formatCurrency(results.entradaConstrutora))}</span></div>
          <div class="field"><label>Ato Cliente</label><span>${escapeHtml(formatCurrency(results.atoClienteValor))}</span></div>
          <div class="field"><label>Saldo Entrada</label><span>${escapeHtml(formatCurrency(Math.max(0, results.entradaConstrutora - results.atoClienteValor)))}</span></div>
        </div>
        <div class="row">
          <div class="field"><label>Sinal %</label><span>${escapeHtml(fields.resultPercentual || "0")}%</span></div>
          <div class="field"><label>Sinal (R$)</label><span>${escapeHtml(formatCurrency(results.sinalValor))}</span></div>
        </div>
        <div class="row">
          <div class="field"><label>Fluxo Obras Const.</label><span>${escapeHtml(formatCurrency(results.fluxoObras))}</span></div>
          <div class="field"><label>Fluxo Const. Adicional</label><span>${escapeHtml(fields.fluxoConstAdicional || "R$ 0,00")}</span></div>
          <div class="field"><label>Nº Parcelas</label><span>${escapeHtml(fields.nrParcelasFluxo || "0")}</span></div>
          <div class="field"><label>Total Fluxo Obras Const.</label><span class="highlight">${escapeHtml(formatCurrency(results.totalFluxoObrasConst))}</span></div>
        </div>
        <div class="row">
          <div class="field"><label>Total Intermediárias</label><span>${escapeHtml(fields.intermediarias || "-")}</span></div>
          <div class="field"><label>Parcelas Intermediárias (${escapeHtml(fields.parcInterm || "0")}x)</label><span>${escapeHtml(formatCurrency(results.valorIntermParc))}</span></div>
          <div class="field"><label>Parcela Chaves</label><span>${escapeHtml(fields.chaves || "-")}</span></div>
        </div>
        <div class="row">
          <div class="field"><label>Valor Construtora</label><span>${escapeHtml(formatCurrency(results.subtotal))}</span></div>
          <div class="field"><label>Plano (meses)</label><span>${escapeHtml(fields.parcelasObras || "0")} meses</span></div>
          <div class="field"><label>Percentual Total</label><span>${escapeHtml(percTotalConstrutora)}%</span></div>
          <div class="field"><label>Valor Parcelas</label><span class="highlight">${escapeHtml(formatCurrency(results.valorObras))}</span></div>
        </div>
      </div>

      <div class="section">
        <h2>Saldo Financiamento Pós-Entrega/Plano (Pós-Obras)</h2>
        <div class="row">
          <div class="field">
            <label>Percentual Máximo (%)</label>
            <span>${escapeHtml(fields.percMaxPosObras || "0")}%</span>
            <span style="font-size:9px;color:#555;display:block;">Do Lançamento (${escapeHtml(formatCurrency(basePosObras))})</span>
          </div>
          <div class="field"><label>Total Pós-Obras</label><span class="highlight">${escapeHtml(formatCurrency(results.totalPosObras))}</span></div>
          <div class="field"><label>Plano (meses)</label><span>${escapeHtml(fields.planoMesesPosObras || "0")} meses</span></div>
          <div class="field"><label>Prestação Estimada</label><span class="highlight">${escapeHtml(formatCurrency(results.prestacaoEstimadaPosObras))}/mês</span></div>
        </div>
      </div>

      <div class="legal-box">
        <strong>Aqui está o seu plano de obras conosco.</strong> Faremos uma simulação para validarmos sua margem no banco.<br/>
        <strong>Aviso Legal:</strong> As condições apresentadas são simulações sujeitas à aprovação final e análise de crédito. Para garantirmos essas condições, o próximo passo é a análise de crédito oficial, onde o banco confirma a viabilidade da operação.
      </div>

      <div class="footer">${escapeHtml(SIMULADOR_PDF_TITLE)}</div>
    </div>

    <script>
      window.addEventListener("load", function () {
        setTimeout(function () {
          try {
            window.focus();
            window.print();
          } catch (e) {}
        }, 260);
      });
    </script>
  </body>
</html>`;
}

export function buildSimulacaoModelo02PrintHtml(
  params: SimulacaoTecnicaPrintParams & { dd: string; mm: string; yyyy: string; ref: string },
): string {
  const { fields, results, watermarkSrc, empImg, brokerImg, dd, mm, yyyy, ref } = params;
  const safeWatermark = isSafePrintImgSrc(watermarkSrc)
    ? escapeHtml(watermarkSrc)
    : escapeHtml(OFFICIAL_LOGO_LOCAL);
  const safeEmpImg = isSafePrintImgSrc(empImg) ? escapeHtml(empImg) : "";
  const safeBrokerImg = isSafePrintImgSrc(brokerImg) ? escapeHtml(brokerImg) : "";

  const cliente = fields.infoCli || "—";
  const empreendimento = fields.infoEmp || "—";
  const consultor = `${fields.infoCons || "—"}${fields.infoCreci ? ` (CRECI ${fields.infoCreci})` : ""}`;
  const unidade = `${fields.infoApto ? `Apto ${fields.infoApto}` : "—"}${fields.infoAndar ? ` - Torre/Andar ${fields.infoAndar}` : ""}`;

  const valorLanc = fields.lancamento || "R$ 0,00";
  const valorAval = fields.avaliacao || "R$ 0,00";
  const sinal = formatCurrency(results.sinalValor);
  const nParc = fields.nrParcelasFluxo || "0";
  const mensais = formatCurrency(results.totalFluxoObrasConst);
  const nInterm = fields.parcInterm || "0";
  const interm = fields.intermediarias || "R$ 0,00";
  const fgts = fields.fgts || "R$ 0,00";
  const subsidio = fields.subsidio || "R$ 0,00";
  const chaves = fields.chaves || "R$ 0,00";
  const atoCliente = formatCurrency(results.atoClienteValor);
  const entradaConst = formatCurrency(results.entradaConstrutora);
  const basePosObras = Math.max(
    0,
    (parseCurrency(fields.lancamento || "") || 0) - (parseCurrency(fields.campanha || "") || 0),
  );
  const percTotalConstrutora = (
    parseCurrency(fields.lancamento || "")
      ? (results.subtotal / parseCurrency(fields.lancamento || "")) * 100
      : 0
  ).toFixed(2);

  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">
<title>Proposta Consultoria de Elite - ${escapeHtml(cliente)}</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  body { font-family: 'Poppins', Arial, sans-serif; line-height: 1.5; color: #0A192F; margin: 0; padding: 20px; background: #f3f4f6; }
  .watermark {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    z-index: 0;
  }
  .watermark img {
    width: 96mm;
    height: 96mm;
    object-fit: cover;
    border-radius: 50%;
    opacity: 0.08;
    filter: grayscale(10%);
  }
  .watermark-caption {
    margin-top: 4mm;
    font-size: 8.5pt;
    font-weight: 700;
    letter-spacing: 1.8px;
    text-transform: uppercase;
    color: #0A192F;
    opacity: 0.075;
    text-align: center;
    max-width: 150mm;
  }
  .proposta-container { position: relative; z-index: 1; max-width: 820px; margin: auto; background: rgba(255,255,255,0.88); border: 1px solid #ddd; padding: 28px; border-radius: 8px; box-shadow: 0 6px 18px rgba(0,0,0,0.08); }
  .header { text-align: center; margin-bottom: 18px; border-bottom: 2px solid #C5A028; padding-bottom: 12px; }
  .header-imgs { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
  .header-imgs img.emp { max-height: 60px; max-width: 180px; object-fit: contain; border-radius: 4px; }
  .header-imgs img.broker { height: 60px; width: 60px; object-fit: cover; border-radius: 50%; border: 2px solid #C5A028; }
  .header h1 { font-size: 20px; letter-spacing: 3px; margin: 6px 0; color: #0A192F; }
  .header .brand { color: #C5A028; font-weight: 800; }
  .header p { font-size: 11px; color: #555; margin: 4px 0; }
  h2 { font-size: 13px; background: #0A192F; color: #C5A028; padding: 8px 12px; margin: 18px 0 10px; border-radius: 4px; letter-spacing: 1px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 12px; background: rgba(255,255,255,0.82); }
  th, td { border: 1px solid #ddd; padding: 8px 10px; text-align: left; vertical-align: top; }
  th { background-color: rgba(244,244,244,0.88); color: #0A192F; font-weight: 700; width: 22%; }
  .highlight { color: #C5A028; font-weight: 700; }
  .legal { margin-top: 18px; padding: 12px; border: 1px solid #C5A028; border-radius: 6px; font-size: 10.5px; line-height: 1.5; text-align: justify; background: rgba(255,255,255,0.86); }
  .footer { text-align: center; font-size: 10px; font-weight: 700; color: #475569; margin-top: 18px; border-top: 1px solid #eee; padding-top: 8px; }
  @media print { body { background: #fff; padding: 0; } .proposta-container { box-shadow: none; border: none; border-radius: 0; background: transparent; } .no-print { display: none !important; } }
  .actions { text-align: center; margin-top: 20px; }
  .actions button { background: #C5A028; color: #0A192F; font-weight: bold; border: none; padding: 10px 28px; border-radius: 6px; cursor: pointer; font-size: 13px; letter-spacing: 1px; }
</style></head><body>
<div class="watermark" aria-hidden="true">
  <img src="${safeWatermark}" alt="" onerror="this.onerror=null;this.src='${escapeHtml(OFFICIAL_LOGO_URL)}';" />
  <div class="watermark-caption">SIMULADOR CORRETOR DE ELITE 4.0 - SIMULAÇÕES PERSONALIZADAS</div>
</div>
<div class="proposta-container">
  <div class="header">
    <div class="header-imgs">
      <div>${safeEmpImg ? `<img class="emp" src="${safeEmpImg}" alt="Empreendimento" />` : ""}</div>
      <div>${safeBrokerImg ? `<img class="broker" src="${safeBrokerImg}" alt="Corretor" />` : ""}</div>
    </div>
    <h1><span class="brand">CONSULTORIA DE ELITE</span></h1>
    <p><strong>Ref:</strong> ${escapeHtml(ref)} &nbsp;|&nbsp; <strong>Emissão:</strong> ${escapeHtml(dd)}/${escapeHtml(mm)}/${escapeHtml(yyyy)}</p>
  </div>

  <h2>1. Identificação Geral</h2>
  <table>
    <tr><th>Cliente</th><td>${escapeHtml(cliente)}</td><th>Empreendimento</th><td>${escapeHtml(empreendimento)}</td></tr>
    <tr><th>Consultor</th><td>${escapeHtml(consultor)}</td><th>Unidade</th><td>${escapeHtml(unidade)}</td></tr>
    ${fields.infoCpf ? `<tr><th>CPF</th><td>${escapeHtml(fields.infoCpf)}</td><th>Metragem</th><td>${escapeHtml(fields.infoM2 || "—")} m²</td></tr>` : ""}
  </table>

  <h2>2. Engenharia de Valores</h2>
  <table>
    <tr><th>Ativo</th><th>Valor Lançamento</th><th>Valor Avaliação</th></tr>
    <tr><td>Valor Global</td><td>${escapeHtml(valorLanc)}</td><td class="highlight">${escapeHtml(valorAval)}</td></tr>
    <tr><td>Total Benefícios</td><td colspan="2" class="highlight">${escapeHtml(formatCurrency(results.beneficios))}</td></tr>
  </table>

  <h2>3. Entrada Construtora | Proposta Fluxo Pagamento</h2>
  <table>
    <tr><th>Componente</th><th>Valor</th></tr>
    <tr><td>Entrada Cliente</td><td class="highlight">${escapeHtml(entradaConst)}</td></tr>
    <tr><td>Ato Cliente</td><td>${escapeHtml(atoCliente)}</td></tr>
    <tr><td>Saldo Entrada</td><td>${escapeHtml(formatCurrency(Math.max(0, results.entradaConstrutora - results.atoClienteValor)))}</td></tr>
    <tr><td>Sinal %</td><td>${escapeHtml(fields.resultPercentual || "0")}%</td></tr>
    <tr><td>Sinal (R$)</td><td>${escapeHtml(sinal)}</td></tr>
    <tr><td>Fluxo Obras Const.</td><td>${escapeHtml(formatCurrency(results.fluxoObras))}</td></tr>
    <tr><td>Fluxo Const. Adicional</td><td>${escapeHtml(fields.fluxoConstAdicional || "R$ 0,00")}</td></tr>
    <tr><td>Nº Parcelas</td><td>${escapeHtml(nParc)}</td></tr>
    <tr><td>Total Fluxo Obras Const.</td><td class="highlight">${escapeHtml(mensais)}</td></tr>
    <tr><td>Total Intermediárias</td><td>${escapeHtml(interm)}</td></tr>
    <tr><td>Parcelas Intermediárias (${escapeHtml(nInterm)}x)</td><td>${escapeHtml(formatCurrency(results.valorIntermParc))}</td></tr>
    <tr><td>Parcela Chaves</td><td>${escapeHtml(chaves)}</td></tr>
    <tr><td>Valor Construtora</td><td>${escapeHtml(formatCurrency(results.subtotal))}</td></tr>
    <tr><td>Percentual Total (Valor Construtora)</td><td>${escapeHtml(percTotalConstrutora)}%</td></tr>
    <tr><td>Plano de Obras</td><td>${escapeHtml(fields.parcelasObras || "0")} meses</td></tr>
    <tr><td>Valor Parcelas Obras</td><td class="highlight">${escapeHtml(formatCurrency(results.valorObras))}</td></tr>
    <tr><td>FGTS</td><td>${escapeHtml(fgts)}</td></tr>
    <tr><td>Subsídio</td><td>${escapeHtml(subsidio)}</td></tr>
  </table>

  <h2>4. Saldo Financiamento Pós-Entrega/Plano (Pós-Obras)</h2>
  <table>
    <tr><th>Percentual Máximo (%)</th><td>${escapeHtml(fields.percMaxPosObras || "0")}%<br/><small style="font-size:9px;color:#555;">Do Lançamento: ${escapeHtml(formatCurrency(basePosObras))}</small></td><th>Total Pós-Obras</th><td class="highlight">${escapeHtml(formatCurrency(results.totalPosObras))}</td></tr>
    <tr><th>Plano (meses)</th><td>${escapeHtml(fields.planoMesesPosObras || "0")} meses</td><th>Prestação Estimada</th><td class="highlight">${escapeHtml(formatCurrency(results.prestacaoEstimadaPosObras))}/mês</td></tr>
  </table>

  <h2>5. Aprovação CAIXA</h2>
  <table>
    <tr><th>Simulação CAIXA</th><td>${escapeHtml(fields.aprovacao || "—")}</td><th>Parcela Futura</th><td>${escapeHtml(fields.parcelaCaixa || "—")}</td></tr>
    <tr><th>Total Aprovação</th><td colspan="3" class="highlight">${escapeHtml(formatCurrency(results.totalAprov))}${results.percAprov > 0 ? ` (${escapeHtml(results.percAprov.toFixed(2).replace(".", ","))}%)` : ""}</td></tr>
  </table>

  <div class="legal">
    <strong>Aviso Legal:</strong> As condições apresentadas nesta proposta são simulações sujeitas à aprovação final e análise de crédito junto à instituição financeira. Para garantir essas condições, o próximo passo é a análise de crédito oficial, onde o banco confirma a viabilidade da operação.
  </div>

  <div class="footer">
    ${escapeHtml(SIMULADOR_PDF_TITLE)} &nbsp;|&nbsp; Emitido em ${escapeHtml(dd)}/${escapeHtml(mm)}/${escapeHtml(yyyy)}
  </div>

  <div class="actions no-print">
    <button type="button" onclick="window.print()">Imprimir / Salvar PDF</button>
  </div>
</div>
<script>window.addEventListener("load",function(){setTimeout(function(){try{window.focus();window.print();}catch(e){}},260);});</script>
</body></html>`;
}

const safeStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch (e) {
      console.warn("Storage item retrieval failed", e);
    }
    return null;
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } catch (e) {
      console.warn("Storage item setting failed", e);
    }
  }
};

interface CalcResults {
  descLanc: number;
  documentos: number;
  beneficios: number;
  totalAprov: number;
  percAprov: number;
  futuroCaixa: number;
  entradaConstrutora: number;
  atoClienteValor: number;
  sinalValor: number;
  fluxoObras: number;
  valorIntermParc: number;
  subtotal: number;
  valorObras: number;
  totalFluxoObrasConst: number;
  percBeneficios: number;
  totalPosObras: number;
  prestacaoEstimadaPosObras: number;
}

interface SimulacaoProps {
  adminData?: AdminData;
  onDataUpdate?: (fields: Record<string, string>, results: Record<string, number>) => void;
  isVisitor?: boolean;
}

export default function SimulacaoTecnica({ adminData, onDataUpdate, isVisitor = false }: SimulacaoProps) {
  const { toast } = useToast();
  const { lookup: lookupUnidade } = useUnidadeLookup();
  const [unidadeAutoFilled, setUnidadeAutoFilled] = useState<null | { atualizado_em?: string; manual?: boolean }>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [subTab, setSubTab] = useState<"tecnica" | "sim40" | "custom" | "caixa">("tecnica");

  const handleNavigateToBloco4 = useCallback(() => {
    setSubTab("tecnica");
    setDashboardOpen(true);
    setTimeout(() => {
      const element = document.getElementById("bloco-4-dashboard");
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 150);
  }, []);

  const handleNavigateToBloco5 = useCallback(() => {
    setSubTab("tecnica");
    setDocsPanelOpen(true);
    setTimeout(() => {
      const element = document.getElementById("bloco-5-documentos");
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 150);
  }, []);

  const [fields, setFields] = useState({
    infoEmp: "",
    infoCli: "",
    infoM2: "",
    infoAndar: "",
    infoApto: "",
    infoCons: "",
    infoCreci: "",
    infoCpf: "",
    avaliacao: "",
    lancamento: "",
    campanha: "",
    aprovacao: "",
    fgts: "",
    subsidio: "",
    casa: "",
    parcelaCaixa: "",
    percObras: "0",
    resultPercentual: "",
    atoCliente: "",
    sinal: "",
    intermediarias: "",
    chaves: "",
    parcInterm: "1",
    parcelasObras: "1",
    fluxoConstAdicional: "",
    nrParcelasFluxo: "1",
    documentos: "", // editable override for ITBI
    percMaxPosObras: "",
    planoMesesPosObras: "0",
    valorObrasManual: "",
  });

  const [logoEmp, setLogoEmp] = useState<string | null>(null);
  const [docMenuOpen, setDocMenuOpen] = useState(false);
  const [printMenuOpen, setPrintMenuOpen] = useState(false);
  const [vencimentosOpen, setVencimentosOpen] = useState(false);
  const [activeDocModal, setActiveDocModal] = useState<string | null>(null);
  const [propostaClienteOpen, setPropostaClienteOpen] = useState(false);
  const [waConnectOpen, setWaConnectOpen] = useState(false);
  const [docsPanelOpen, setDocsPanelOpen] = useState(() => {
    if (typeof window === "undefined") return true;
    const saved = safeStorage.getItem("elite_docs_panel_open");
    return saved === null ? true : saved === "1";
  });
  useEffect(() => {
    safeStorage.setItem("elite_docs_panel_open", docsPanelOpen ? "1" : "0");
  }, [docsPanelOpen]);

  const [dashboardOpen, setDashboardOpen] = useState(() => {
    if (typeof window === "undefined") return true;
    const saved = safeStorage.getItem("elite_dashboard_open");
    return saved === null ? true : saved === "1";
  });
  useEffect(() => {
    safeStorage.setItem("elite_dashboard_open", dashboardOpen ? "1" : "0");
  }, [dashboardOpen]);

  // Load admin data into fields
  useEffect(() => {
    if (adminData) {
      setFields((prev) => ({
        ...prev,
        infoEmp: adminData.empName || prev.infoEmp,
        infoCons: adminData.brokerName || prev.infoCons,
        infoCreci: adminData.creci || prev.infoCreci,
      }));
    }
  }, [adminData]);

  const [watermarkLogoDataUrl, setWatermarkLogoDataUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadWatermarkLogoDataUrl().then((url) => {
      if (!cancelled && url) setWatermarkLogoDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const [results, setResults] = useState<CalcResults>({
    descLanc: 0,
    documentos: 0,
    beneficios: 0,
    totalAprov: 0,
    percAprov: 0,
    futuroCaixa: 0,
    entradaConstrutora: 0,
    atoClienteValor: 0,
    sinalValor: 0,
    fluxoObras: 0,
    valorIntermParc: 0,
    subtotal: 0,
    valorObras: 0,
    totalFluxoObrasConst: 0,
    percBeneficios: 0,
    totalPosObras: 0,
    prestacaoEstimadaPosObras: 0,
  });

  const calc = useCallback((updated: typeof fields) => {
    const avaliacao = parseCurrency(updated.avaliacao);
    const lanc = parseCurrency(updated.lancamento) || 0;
    const camp = parseCurrency(updated.campanha) || 0;

    const descLanc = Math.max(0, avaliacao - lanc);
    // Use manual override if set, otherwise auto-calculate 4%
    const docs = updated.documentos ? parseCurrency(updated.documentos) : lanc * 0.04;
    const beneficios = descLanc + docs + camp;
    const percBeneficios = lanc > 0 ? (beneficios / lanc) * 100 : 0;

    const aprov = parseCurrency(updated.aprovacao);
    const fgts = parseCurrency(updated.fgts);
    const subs = parseCurrency(updated.subsidio);
    const casa = parseCurrency(updated.casa);
    const totalAprov = aprov + fgts + subs + casa;

    const parcelaFutura = parseCurrency(updated.parcelaCaixa) || 0;
    const percObras = parseFloat(updated.percObras) || 0;
    const futuroCaixa = parcelaFutura * (percObras / 100);

    const entradaConstrutora = Math.max(0, lanc - totalAprov - camp);

    const atoClienteValor = parseCurrency(updated.atoCliente) || 0;

    // Se Ato Cliente > Entrada, o excedente abate do Total Aprovação e Fluxo Obras = 0
    const excessoAto = Math.max(0, atoClienteValor - entradaConstrutora);
    let totalAprovAjustado = excessoAto > 0 ? Math.max(0, totalAprov - excessoAto) : totalAprov;

    const porcentagemSinal = parseFloat(updated.resultPercentual) || 0;
    const sinalValor = (lanc - camp) * (porcentagemSinal / 100);

    const fluxoObras = excessoAto > 0 ? 0 : Math.max(0, entradaConstrutora - atoClienteValor - sinalValor);

    const interm = parseCurrency(updated.intermediarias);
    const chv = parseCurrency(updated.chaves);
    const numParcInterm = parseInt(updated.parcInterm) || 1;
    const valorIntermParc = interm / numParcInterm;

    const sub = fluxoObras - interm - chv;
    const percMaxPosObras = parseFloat(updated.percMaxPosObras) || 0;
    const totalPosObras = Math.max(0, lanc - camp) * (percMaxPosObras / 100);
    const planoMesesPosObras = parseInt(updated.planoMesesPosObras) || 0;
    const prestacaoEstimadaPosObras = planoMesesPosObras > 0 ? totalPosObras / planoMesesPosObras : 0;

    const saldoObras = sub - totalPosObras;
    const parcelas = parseInt(updated.parcelasObras) || 1;
    const valorObras = saldoObras > 0 ? saldoObras / parcelas : 0;

    // Bloquear Fluxo Const. Adicional se Ato Cliente < Saldo Entrada
    const saldoEntradaCalc = Math.max(0, entradaConstrutora - atoClienteValor);
    const fluxoAdicionalBloqueado = atoClienteValor < saldoEntradaCalc;
    const fluxoConstAdicionalVal = fluxoAdicionalBloqueado ? 0 : parseCurrency(updated.fluxoConstAdicional) || 0;
    const nrParcelasFluxoVal = parseInt(updated.nrParcelasFluxo) || 1;
    const totalFluxoObrasConst = fluxoConstAdicionalVal * nrParcelasFluxoVal;

    // Se Total Fluxo Obras Const. > 0, abate do Total Aprovação
    if (totalFluxoObrasConst > 0) {
      totalAprovAjustado = Math.max(0, totalAprovAjustado - totalFluxoObrasConst);
    }

    const baseVenda = Math.max(0, lanc - camp);
    const percAprov = baseVenda > 0 ? (totalAprovAjustado / baseVenda) * 100 : 0;

    setResults({
      descLanc,
      documentos: docs,
      beneficios,
      percBeneficios,
      totalAprov: totalAprovAjustado,
      percAprov,
      futuroCaixa,
      entradaConstrutora,
      atoClienteValor,
      sinalValor,
      fluxoObras,
      valorIntermParc,
      subtotal: sub,
      valorObras,
      totalFluxoObrasConst,
      totalPosObras,
      prestacaoEstimadaPosObras,
    });
  }, []);

  const updateField = (name: string, value: string) => {
    const updated = { ...fields, [name]: value };
    if (name !== "valorObrasManual") {
      updated.valorObrasManual = "";
    }
    setFields(updated);
    calc(updated);
  };

  const handleParcelasObrasChange = (val: string) => {
    const updatedFields = {
      ...fields,
      parcelasObras: val,
      valorObrasManual: "",
    };
    setFields(updatedFields);
    calc(updatedFields);
  };

  const handleValorObrasManualChange = (rawValue: string) => {
    const formatted = formatCurrencyInput(rawValue);
    const valNum = parseCurrency(formatted) || 0;
    
    const updatedFields = { ...fields, valorObrasManual: formatted };
    
    if (valNum > 0) {
      const lanc = parseCurrency(fields.lancamento) || 0;
      const camp = parseCurrency(fields.campanha) || 0;
      const aprov = parseCurrency(fields.aprovacao) || 0;
      const fgts = parseCurrency(fields.fgts) || 0;
      const subs = parseCurrency(fields.subsidio) || 0;
      const casa = parseCurrency(fields.casa) || 0;
      const totalAprov = aprov + fgts + subs + casa;
      const entradaConstrutora = Math.max(0, lanc - totalAprov - camp);
      const atoClienteValor = parseCurrency(fields.atoCliente) || 0;
      const excessoAto = Math.max(0, atoClienteValor - entradaConstrutora);
      const porcentagemSinal = parseFloat(fields.resultPercentual) || 0;
      const sinalValor = (lanc - camp) * (porcentagemSinal / 100);
      const fluxoObras = excessoAto > 0 ? 0 : Math.max(0, entradaConstrutora - atoClienteValor - sinalValor);
      const interm = parseCurrency(fields.intermediarias) || 0;
      const chv = parseCurrency(fields.chaves) || 0;
      const sub = fluxoObras - interm - chv;
      
      const percMaxPosObras = parseFloat(fields.percMaxPosObras) || 0;
      const totalPosObras = Math.max(0, lanc - camp) * (percMaxPosObras / 100);
      const saldoObras = sub - totalPosObras;
      
      if (saldoObras > 0) {
        const calculatedMonths = Math.max(1, Math.round(saldoObras / valNum));
        updatedFields.parcelasObras = String(calculatedMonths);
      }
    }
    
    setFields(updatedFields);
    calc(updatedFields);
  };

  // Notify parent of data changes for dashboard charts
  useEffect(() => {
    onDataUpdate?.(fields, results as unknown as Record<string, number>);
  }, [fields, results, onDataUpdate]);

  const handleCurrencyInput = (name: string, rawValue: string) => {
    const formatted = formatCurrencyInput(rawValue);
    updateField(name, formatted);
  };

  const handleCreci = (value: string) => {
    updateField("infoCreci", formatCRECI(value));
  };

  const handleUnidadeLookup = async () => {
    const emp = fields.infoEmp?.trim();
    const unid = fields.infoApto?.trim();
    if (!emp || !unid) return;
    const r = await lookupUnidade(emp, unid);
    if (!r) return;
    if (r.found) {
      const updated = { ...fields };
      if (r.andar) updated.infoAndar = String(r.andar);
      if (r.apto_torre)
        updated.infoApto = String(r.apto_torre).includes(unid) ? updated.infoApto : `${unid} · ${r.apto_torre}`;
      if (r.valor_lancamento) updated.lancamento = formatCurrencyInput(String(Math.round(r.valor_lancamento * 100)));
      if (r.metragem && !updated.infoM2) updated.infoM2 = String(r.metragem);
      setFields(updated);
      calc(updated);
      setUnidadeAutoFilled({ atualizado_em: r.atualizado_em, manual: false });
      toast({
        title: "Unidade localizada na tabela oficial",
        description: `Andar, Apto e Valor de Lançamento preenchidos automaticamente. Atualizado em ${r.atualizado_em ? new Date(r.atualizado_em).toLocaleDateString("pt-BR") : "—"}.`,
      });
    } else {
      setUnidadeAutoFilled(null);
      toast({
        title: "Unidade não localizada",
        description: "Preencha Andar e Valor de Lançamento manualmente.",
        variant: "destructive",
      });
    }
  };

  // Auto-fill documentos when lancamento changes and documentos is empty
  useEffect(() => {
    const lanc = parseCurrency(fields.lancamento) || 0;
    if (lanc > 0 && !fields.documentos) {
      // Don't set field, just let calc use auto value
      calc(fields);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fields.lancamento]);

  const getDocumentosValue = () => {
    if (fields.documentos) return parseCurrency(fields.documentos);
    const lanc = parseCurrency(fields.lancamento) || 0;
    return lanc * 0.04;
  };

  const dataSimulacao = () => {
    const hoje = new Date();
    const validade = new Date();
    validade.setDate(hoje.getDate() + 5);
    const opt: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" };
    return `DATA: ${hoje.toLocaleDateString("pt-BR", opt)} | VALIDADE: ${validade.toLocaleDateString("pt-BR", opt)}`;
  };

  // Handle paste for logo
  const processLogoFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      alert("Arquivo precisa ser uma imagem.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert("Imagem muito grande. Máximo 5MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => setLogoEmp(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleLogoPaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        e.preventDefault();
        const file = item.getAsFile();
        if (file) processLogoFile(file);
        return;
      }
    }
  };

  // Global paste listener: cola a logo mesmo sem foco na área quando não há logo
  useEffect(() => {
    if (logoEmp) return;
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            processLogoFile(file);
          }
          return;
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [logoEmp]);

  const buildShareText = () => {
    const lines = [
      `*SIMULADOR CORRETOR DE ELITE 4.0*`,
      `━━━━━━━━━━━━━━━━━━━━━`,
      dataSimulacao(),
      "",
      fields.infoEmp ? `📍 *Empreendimento:* ${fields.infoEmp}` : "",
      fields.infoCli ? `👤 *Cliente:* ${fields.infoCli}` : "",
      fields.infoM2 ? `📐 *Unidade m²:* ${fields.infoM2}` : "",
      fields.infoAndar ? `🏢 *Andar:* ${fields.infoAndar}` : "",
      fields.infoApto ? `🚪 *Apto:* ${fields.infoApto}` : "",
      fields.infoCons ? `🤝 *Consultor:* ${fields.infoCons}` : "",
      fields.infoCreci ? `📋 *CRECI:* ${fields.infoCreci}` : "",
      fields.infoCpf ? `🪪 *CPF:* ${fields.infoCpf}` : "",
      "",
      `💰 *SIMULAÇÃO TÉCNICA*`,
      `━━━━━━━━━━━━━━━━━━━━━`,
      fields.avaliacao ? `Valor Avaliação CAIXA: ${fields.avaliacao}` : "",
      fields.lancamento ? `Valor de Lançamento: ${fields.lancamento}` : "",
      results.descLanc ? `Desconto de Lançamento: ${formatCurrency(results.descLanc)}` : "",
      results.documentos ? `Doc + ITBI Grátis (4%): ${formatCurrency(results.documentos)}` : "",
      fields.campanha ? `Desconto Campanha: ${fields.campanha}` : "",
      results.beneficios ? `✅ Total Benefícios: ${formatCurrency(results.beneficios)}` : "",
      "",
      `📊 *PARCELA APROXIMADA CAIXA*`,
      `━━━━━━━━━━━━━━━━━━━━━`,
      fields.parcelaCaixa ? `Parcela Futura Caixa: ${fields.parcelaCaixa}` : "",
      fields.percObras ? `% Fase Obras: ${fields.percObras}%` : "",
      results.futuroCaixa ? `Valor Aprox. Fase Obras: ${formatCurrency(results.futuroCaixa)}` : "",
      "",
      `🏦 *SIMULAÇÃO PORTAL CAIXA*`,
      `━━━━━━━━━━━━━━━━━━━━━`,
      fields.aprovacao ? `Simulação CAIXA: ${fields.aprovacao}` : "",
      fields.fgts ? `FGTS: ${fields.fgts}` : "",
      fields.subsidio ? `Subsídio Gov. Federal: ${fields.subsidio}` : "",
      fields.casa ? `Subsídio Estadual: ${fields.casa}` : "",
      results.totalAprov
        ? `✅ Total Aprovação: ${formatCurrency(results.totalAprov)}${
            results.percAprov > 0 ? ` (${results.percAprov.toFixed(2).replace(".", ",")}%)` : ""
          }`
        : "",
      "",
      `📊 *ENTRADA CONSTRUTORA*`,
      `━━━━━━━━━━━━━━━━━━━━━`,
      results.entradaConstrutora ? `Entrada Cliente: ${formatCurrency(results.entradaConstrutora)}` : "",
      results.atoClienteValor ? `Ato Cliente: ${formatCurrency(results.atoClienteValor)}` : "",
      results.entradaConstrutora
        ? `Saldo Entrada: ${formatCurrency(Math.max(0, results.entradaConstrutora - results.atoClienteValor))}`
        : "",
      fields.resultPercentual ? `Sinal %: ${fields.resultPercentual}%` : "",
      results.sinalValor ? `Sinal (R$): ${formatCurrency(results.sinalValor)}` : "",
      `Fluxo Obras Const.: ${formatCurrency(results.fluxoObras)}`,
      `Fluxo Const. Adicional: ${fields.fluxoConstAdicional || "R$ 0,00"}`,
      `Nº Parcelas Fluxo: ${fields.nrParcelasFluxo || "0"}`,
      `Total Fluxo Obras Const.: ${formatCurrency(results.totalFluxoObrasConst)}`,
      fields.intermediarias ? `Total Intermediárias: ${fields.intermediarias}` : "",
      fields.parcInterm
        ? `Parcelas Intermediárias: ${fields.parcInterm}x de ${formatCurrency(results.valorIntermParc)}`
        : "",
      fields.chaves ? `Parcela Chaves: ${fields.chaves}` : "",
      results.subtotal ? `Valor Construtora: ${formatCurrency(results.subtotal)}` : "",
      fields.parcelasObras ? `Plano de Obras: ${fields.parcelasObras} meses` : "",
      parseCurrency(fields.lancamento) && results.subtotal ? `Percentual Total: ${((results.subtotal / parseCurrency(fields.lancamento)) * 100).toFixed(2)}%` : "",
      results.valorObras ? `Valor Parcelas Obras: ${formatCurrency(results.valorObras)}` : "",
      `\n🔑 *SALDO FINANCIAMENTO PÓS-ENTREGA (PÓS-OBRAS)*`,
      `━━━━━━━━━━━━━━━━━━━━━`,
      `Percentual Máximo (%): ${fields.percMaxPosObras || "0.00"}% (Base: ${formatCurrency(Math.max(0, (parseCurrency(fields.lancamento) || 0) - (parseCurrency(fields.campanha) || 0)))})`,
      `Total Pós-Obras: ${formatCurrency(results.totalPosObras || 0)}`,
      `Plano (meses): ${fields.planoMesesPosObras || "0"}`,
      `Prestação Estimada: ${formatCurrency(results.prestacaoEstimadaPosObras || 0)}/mês`,
      "",
      `_Simulador Corretor de Elite 4.0 - Venda Segura_`,
    ];
    return lines.filter(Boolean).join("\n");
  };

  const handleWhatsApp = () => {
    const text = encodeURIComponent(buildShareText());
    window.open(`https://wa.me/?text=${text}`, "_blank");
  };

  const handlePrint = () => {
    const empImg = adminData?.imgEmp || logoEmp;
    const brokerImg = adminData?.imgBroker;
    const watermarkSrc =
      watermarkLogoDataUrl || `${window.location.origin}${OFFICIAL_LOGO_LOCAL}`;

    const html = buildSimulacaoTecnicaPrintHtml({
      fields,
      results,
      dataTexto: dataSimulacao(),
      watermarkSrc,
      empImg,
      brokerImg,
    });
    openPrintHtmlInNewTab(html);
  };

  const handlePrintModelo02 = () => {
    const empImg = adminData?.imgEmp || logoEmp;
    const brokerImg = adminData?.imgBroker;
    const watermarkSrc =
      watermarkLogoDataUrl || `${window.location.origin}${OFFICIAL_LOGO_LOCAL}`;

    const hoje = new Date();
    const dd = String(hoje.getDate()).padStart(2, "0");
    const mm = String(hoje.getMonth() + 1).padStart(2, "0");
    const yyyy = hoje.getFullYear();
    const ref = `#${yyyy}-${String(Math.floor(Math.random() * 9000) + 1000)}`;

    const html = buildSimulacaoModelo02PrintHtml({
      fields,
      results,
      dataTexto: dataSimulacao(),
      watermarkSrc,
      empImg,
      brokerImg,
      dd,
      mm,
      yyyy,
      ref,
    });
    openPrintHtmlInNewTab(html);
  };

  const handleEmail = () => {
    if (isVisitor) {
      alert("Função disponível apenas para assinantes ativos.");
      return;
    }
    const cliente = fields.infoCli || "Cliente";
    window.location.href = `mailto:?subject=Simulação - ${cliente}&body=Segue os detalhes...`;
  };

  const handleDocsWhatsApp = () => {
    if (isVisitor) {
      alert("Função disponível apenas para assinantes ativos.");
      return;
    }
    const cliente = fields.infoCli || "Cliente";
    const text = `Olá ${cliente}, por favor, envie seus documentos em PDF (RG/CNH, CERTIDÃO DE NASCIMENTO/CASAMENTO, CPF, C.T.P.S, 3 Últimos Comprovante de Renda, Extrato do FGTS, Comprovante de Residência, Declaração do Imposto de Renda + Recibo de Entrega do IR). Sendo Casado ou compor renda enviar os mesmos documentos solicitados. Renda Informal, sem registro, os últimos 6 meses de movimentação bancária, com limite de cheque especial ou 3 faturas do Cartão de crédito completas, Declaração de Renda constando profissão, data inicial da atividade e renda mensal para darmos continuidade à sua aprovação na Caixa.`;
    const phone = adminData?.whatsapp?.replace(/\D/g, "") || "";
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, "_blank");
  };

  const handleDocumentosCaixa = () => {
    if (isVisitor) {
      alert("Função disponível apenas para assinantes ativos.");
      return;
    }
    setActiveDocModal("mo");
  };

  const handleFichaCadastral = async () => {
    if (isVisitor) {
      alert("Função disponível apenas para assinantes ativos.");
      return;
    }
    setActiveDocModal("cadastral");
  };

  const unusedFichaCadastral = () => {
    const cliente = "";
    const w = { document: { write: (s: string) => {}, close: () => {} } };
    w.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>Ficha Cadastral CAIXA - ${cliente}</title>
    <style>
        *{box-sizing:border-box;font-family:Arial,Helvetica,sans-serif;}
        body{background:#f3f4f6;padding:20px;margin:0;color:#0A192F;}
        .sheet{max-width:820px;margin:0 auto;background:#fff;padding:32px;box-shadow:0 10px 25px rgba(0,0,0,.12);border-radius:8px;}
        h1{text-align:center;font-size:16px;margin:8px 0 4px;letter-spacing:1px;color:#005ca9;font-weight:bold;}
        .brand{text-align:center;font-size:20px;font-weight:900;color:#C5A028;letter-spacing:2px;margin-bottom:15px;}
        h2{font-size:12px;background:#005ca9;color:#fff;padding:6px 10px;margin:16px 0 8px;border-radius:4px;letter-spacing:0.5px;text-transform:uppercase;}
        .row{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:8px;}
        .field{flex:1;min-width:150px;display:flex;flex-direction:column;font-size:10px;}
        .field label{font-weight:bold;margin-bottom:2px;color:#0A192F;text-transform:uppercase;font-size:9px;}
        .field input, .field select{border:none;border-bottom:1px solid #999;padding:4px 2px;font-size:11px;outline:none;background:transparent;width:100%;}
        .field input:focus, .field select:focus {border-bottom:1.5px solid #005ca9;}
        .opts{display:flex;gap:14px;margin-top:4px;font-size:11px;}
        .opts label{font-weight:normal;display:flex;align-items:center;gap:4px;cursor:pointer;}
        .footer-row{display:flex;justify-content:space-between;align-items:flex-end;margin-top:32px;gap:20px;}
        .data-box{font-size:11px;font-weight:bold;}
        .sig{flex:1;text-align:center;border-top:1px solid #333;padding-top:4px;font-size:10px;max-width:300px;}
        .actions{text-align:center;margin-top:24px;}
        .actions button{background:#005ca9;color:#fff;font-weight:bold;border:none;padding:10px 28px;border-radius:6px;cursor:pointer;font-size:13px;letter-spacing:1px;box-shadow:0 4px 6px rgba(0,0,0,0.15);}
        .actions button:hover{opacity:.9;}
        @media print{
            body{background:#fff;padding:0;}
            .sheet{box-shadow:none;border-radius:0;padding:15px;}
            .no-print{display:none !important;}
            .field input, .field select{border-bottom:1px solid #000;background:#fff !important;}
        }
    </style>
</head>
<body>
<div class="sheet">
    <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #005ca9; padding-bottom:10px; margin-bottom:15px;">
        <span style="font-size:24px; font-weight:bold; color:#005ca9;">CAIXA</span>
        <span style="font-size:12px; font-weight:bold; color:#333;">CRÉDITO HABITACIONAL</span>
    </div>
    <h1>FICHA CADASTRAL DE PROPONENTE</h1>
    <div class="brand">SIMULAÇÃO E FECHAMENTO ELITE</div>

    <div class="row">
        <div class="field"><label>Empreendimento:</label><input value="${empreendimento}" placeholder="Empreendimento"></div>
        <div class="field" style="max-width:100px;"><label>Torre:</label><input value="${torre}" placeholder="Torre"></div>
        <div class="field" style="max-width:100px;"><label>Unidade:</label><input value="${unidade}" placeholder="Unidade"></div>
        <div class="field"><label>Corretor Atendimento:</label><input value="${corretor}" placeholder="CRECI"></div>
    </div>

    <h2>1. Identificação do Proponente Principal</h2>
    <div class="row">
        <div class="field" style="flex:2;"><label>Nome Completo:</label><input value="${cliente.toUpperCase()}" placeholder="Nome Completo"></div>
        <div class="field"><label>CPF:</label><input value="${cpf}" placeholder="CPF"></div>
    </div>
    <div class="row">
        <div class="field"><label>RG / Órgão Emissor / UF:</label><input value="" placeholder="RG / SSP-SP"></div>
        <div class="field"><label>Data de Nascimento:</label><input type="date" value=""></div>
        <div class="field"><label>Estado Civil:</label>
            <select>
                <option value="Solteiro">Solteiro(a)</option>
                <option value="Casado">Casado(a)</option>
                <option value="Divorciado">Divorciado(a)</option>
                <option value="Viúvo">Viúvo(a)</option>
                <option value="União Estável">União Estável</option>
            </select>
        </div>
        <div class="field"><label>Regime de Bens:</label><input value="" placeholder="Se casado"></div>
    </div>
    <div class="row">
        <div class="field"><label>Nome do Pai:</label><input value="" placeholder="Nome do Pai"></div>
        <div class="field"><label>Nome da Mãe:</label><input value="" placeholder="Nome da Mãe"></div>
    </div>
    <div class="row">
        <div class="field"><label>Naturalidade / UF:</label><input value="" placeholder="Cidade - UF"></div>
        <div class="field"><label>Nacionalidade:</label><input value="BRASILEIRA" placeholder="Nacionalidade"></div>
        <div class="field"><label>Celular / WhatsApp:</label><input value="" placeholder="(00) 00000-0000"></div>
        <div class="field"><label>E-mail:</label><input type="email" value="" placeholder="exemplo@dominio.com"></div>
    </div>

    <h2>2. Dados Residenciais</h2>
    <div class="row">
        <div class="field" style="flex:2;"><label>Endereço Residencial (Rua, Av):</label><input value="" placeholder="Endereço"></div>
        <div class="field" style="max-width:80px;"><label>Número:</label><input value=""></div>
        <div class="field"><label>Complemento:</label><input value=""></div>
    </div>
    <div class="row">
        <div class="field"><label>Bairro:</label><input value="" placeholder="Bairro"></div>
        <div class="field"><label>Cidade:</label><input value="São Paulo" placeholder="Cidade"></div>
        <div class="field" style="max-width:80px;"><label>UF:</label><input value="SP"></div>
        <div class="field"><label>CEP:</label><input value="" placeholder="00000-000"></div>
    </div>

    <h2>3. Dados de Renda e Ocupação</h2>
    <div class="row">
        <div class="field"><label>Profissão / Cargo:</label><input value="" placeholder="Profissão"></div>
        <div class="field"><label>Tipo de Comprovação de Renda:</label>
            <select>
                <option value="CLT">CLT (Registro em Carteira)</option>
                <option value="Autônomo">Autônomo (Extratos Bancários / IR)</option>
                <option value="Empresário">Empresário (Pro-labore)</option>
                <option value="Servidor Público">Servidor Público</option>
                <option value="Aposentado">Aposentado / Pensionista</option>
            </select>
        </div>
        <div class="field"><label>Renda Mensal Bruta (R$):</label><input value="${renda}" placeholder="R$ 0,00"></div>
    </div>
    <div class="row">
        <div class="field"><label>Empresa / Empregador:</label><input value="" placeholder="Nome da Empresa"></div>
        <div class="field"><label>CNPJ Empregador:</label><input value="" placeholder="CNPJ"></div>
        <div class="field"><label>Data de Admissão:</label><input type="date"></div>
    </div>
    <div class="row">
        <div class="field"><label>Possui 3 anos de trabalho under regime do FGTS (soma de todos os períodos)?</label>
            <div class="opts">
                <label><input type="radio" name="fgts_time" checked> SIM</label>
                <label><input type="radio" name="fgts_time"> NÃO</label>
            </div>
        </div>
        <div class="field"><label>Possui dependente ou mais de um proponente?</label>
            <div class="opts">
                <label><input type="radio" name="dep_choice"> SIM</label>
                <label><input type="radio" name="dep_choice" checked> NÃO</label>
            </div>
        </div>
    </div>

    <h2>4. Resumo da Operação Proposta</h2>
    <div class="row">
        <div class="field"><label>Valor de Venda (R$):</label><input value="${avaliacao}" placeholder="R$ 0,00"></div>
        <div class="field"><label>Valor de Financiamento (R$):</label><input value="${aprovacao}" placeholder="R$ 0,00"></div>
        <div class="field"><label>FGTS a utilizar (R$):</label><input value="${fgts}" placeholder="R$ 0,00"></div>
    </div>
    <div class="row">
        <div class="field"><label>Subsídio CAIXA (R$):</label><input value="${subs}" placeholder="R$ 0,00"></div>
        <div class="field"><label>Sinal / Recursos Próprios (R$):</label><input value="${sinal}" placeholder="R$ 0,00"></div>
        <div class="field"><label>Status do Cadastro:</label><input value="SIMULAÇÃO COMPLETA" style="font-weight:bold; color:#005ca9;"></div>
    </div>

    <div class="footer-row">
        <div class="data-box">${dia} DE ${mesNome} DE ${ano}</div>
        <div class="sig">Assinatura do Proponente</div>
    </div>

    <div class="actions no-print">
        <button onclick="window.print()">Imprimir / Salvar PDF</button>
    </div>
</div>
</body>
</html>`);
    w.document.close();
  };

  const handleFichaCadastralEditavel = () => {
    if (isVisitor) {
      alert("Função disponível apenas para assinantes ativos.");
      return;
    }
    setActiveDocModal("editavel");
  };

  const unusedFichaCadastralEditavel = () => {
    const hoje = new Date();
    const dia = hoje.getDate().toString().padStart(2, "0");
    const meses = [
      "JANEIRO",
      "FEVEREIRO",
      "MARÇO",
      "ABRIL",
      "MAIO",
      "JUNHO",
      "JULHO",
      "AGOSTO",
      "SETEMBRO",
      "OUTUBRO",
      "NOVEMBRO",
      "DEZEMBRO",
    ];
    const mesNome = meses[hoje.getMonth()];
    const ano = hoje.getFullYear();

    const empreendimento = fields.infoEmp || "";
    const torre = fields.infoAndar || "";
    const unidade = fields.infoApto || "";
    const corretor = fields.infoCreci ? `CRECI ${fields.infoCreci}` : "";
    const cliente = fields.infoCli || "";
    const cpf = fields.infoCpf || "";

    const w = window.open("", "_blank");
    if (!w) return;
    w.document
      .write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Ficha Cadastral Padrão Editável</title>
<style>
  *{box-sizing:border-box;font-family:Arial,Helvetica,sans-serif;}
  body{background:#f3f4f6;padding:20px;margin:0;color:#0A192F;}
  .sheet{max-width:820px;margin:0 auto;background:#fff;padding:32px;box-shadow:0 10px 25px rgba(0,0,0,.12);border-radius:8px;}
  h1{text-align:center;font-size:18px;margin:8px 0 4px;letter-spacing:2px;color:#0A192F;}
  .brand{text-align:center;font-size:22px;font-weight:900;color:#C5A028;letter-spacing:3px;}
  h2{font-size:13px;background:#0A192F;color:#C5A028;padding:6px 10px;margin:18px 0 8px;border-radius:4px;letter-spacing:1px;}
  .row{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:8px;}
  .field{flex:1;min-width:160px;display:flex;flex-direction:column;font-size:11px;}
  .field label{font-weight:bold;margin-bottom:2px;color:#0A192F;text-transform:uppercase;font-size:10px;}
  .field input{border:none;border-bottom:1px solid #999;padding:4px 2px;font-size:12px;outline:none;background:transparent;}
  .field input:focus{border-bottom:1.5px solid #C5A028;}
  .opts{display:flex;gap:14px;margin-top:4px;font-size:12px;}
  .opts label{font-weight:normal;display:flex;align-items:center;gap:4px;}
  .footer-row{display:flex;justify-content:space-between;align-items:flex-end;margin-top:32px;gap:20px;}
  .data-box{font-size:12px;}
  .sig{flex:1;text-align:center;border-top:1px solid #333;padding-top:4px;font-size:11px;max-width:300px;}
  .actions{text-align:center;margin-top:24px;}
  .actions button{background:#C5A028;color:#0A192F;font-weight:bold;border:none;padding:10px 28px;border-radius:6px;cursor:pointer;font-size:13px;letter-spacing:1px;}
  .actions button:hover{opacity:.9;}
  .field input.invalid{border-bottom:1.5px solid #dc2626;background:#fef2f2;}
  .err{color:#dc2626;font-size:10px;margin-top:2px;min-height:12px;}
  @media print{
    body{background:#fff;padding:0;}
    .sheet{box-shadow:none;border-radius:0;padding:18px;}
    .no-print{display:none !important;}
    .field input{border-bottom:1px solid #000;background:#fff !important;}
    .err{display:none;}
  }
</style></head><body>
<div class="sheet">
  <input class="brand" type="text" maxlength="60" placeholder="SIMULADOR CORRETOR ELITE" value="SIMULADOR CORRETOR ELITE" title="Edite com o nome da construtora" style="width:100%;text-align:center;border:none;border-bottom:1px dashed #C5A028;background:transparent;outline:none;text-transform:uppercase;" />
  <h1>FICHA DE CADASTRO DE CLIENTE</h1>

  <div class="row">
    <div class="field"><label>Empreendimento:</label><input value="${empreendimento}"></div>
    <div class="field"><label>Torre:</label><input value="${torre}"></div>
    <div class="field"><label>Unidade:</label><input value="${unidade}"></div>
  </div>

  <h2>DADOS PESSOAIS</h2>
  <div class="row">
    <div class="field"><label>Corretor:</label><input value="${corretor}"></div>
    <div class="field"><label>Nome Cliente:</label><input value="${cliente}"></div>
  </div>
  <div class="row">
    <div class="field"><label>Celular:</label><input id="f_cel" maxlength="15" placeholder="(00) 00000-0000"><div class="err" id="e_cel"></div></div>
    <div class="field"><label>Email:</label><input id="f_email" type="email" maxlength="255" placeholder="exemplo@dominio.com"><div class="err" id="e_email"></div></div>
  </div>
  <div class="row">
    <div class="field"><label>CPF:</label><input id="f_cpf" maxlength="14" placeholder="000.000.000-00" value="${cpf}"><div class="err" id="e_cpf"></div></div>
    <div class="field"><label>RG:</label><input id="f_rg" maxlength="20"></div>
    <div class="field"><label>Estado Civil:</label><input maxlength="40"></div>
    <div class="field"><label>Regime de Casamento:</label><input maxlength="60"></div>
  </div>

  <h2>ENDEREÇO</h2>
  <div class="row">
    <div class="field" style="flex:3"><label>Endereço:</label><input maxlength="120"></div>
    <div class="field"><label>Nº:</label><input maxlength="10"></div>
    <div class="field"><label>Complemento:</label><input maxlength="40"></div>
  </div>
  <div class="row">
    <div class="field"><label>CEP:</label><input id="f_cep" maxlength="9" placeholder="00000-000"><div class="err" id="e_cep"></div></div>
    <div class="field"><label>Bairro:</label><input maxlength="60"></div>
    <div class="field"><label>Cidade:</label><input maxlength="60"></div>
  </div>

  <h2>PERFIL PROFISSIONAL E FINANCEIRO</h2>
  <div class="row">
    <div class="field"><label>Possui Imóvel?</label>
      <div class="opts"><label><input type="checkbox"> SIM</label><label><input type="checkbox"> NÃO</label></div>
    </div>
    <div class="field"><label>Comprom. Financeiro:</label>
      <div class="opts"><label><input type="checkbox"> EMPRÉSTIMO</label><label><input type="checkbox"> FINANCIAMENTO</label></div>
    </div>
  </div>
  <div class="row">
    <div class="field"><label>Profissão:</label><input></div>
    <div class="field"><label>Empresa onde trabalha:</label><input></div>
  </div>
  <div class="row">
    <div class="field"><label>Renda Mensal Bruta:</label><input></div>
    <div class="field"><label>Possui outras rendas:</label><input></div>
  </div>

  <h2>DADOS DO FINANCIAMENTO / MODALIDADE</h2>
  <div class="row">
    <div class="field"><label>Modalidade:</label>
      <div class="opts"><label><input type="checkbox"> MCMV</label><label><input type="checkbox"> SBPE</label></div>
    </div>
    <div class="field"><label>Amortização:</label>
      <div class="opts"><label><input type="checkbox"> PRICE</label><label><input type="checkbox"> SAC</label></div>
    </div>
  </div>
  <div class="row">
    <div class="field"><label>Valor FGTS:</label><input value="${fields.fgts || ""}"></div>
    <div class="field"><label>Possui 3 anos de contribuição ao FGTS?</label>
      <div class="opts"><label><input type="checkbox"> SIM</label><label><input type="checkbox"> NÃO</label></div>
    </div>
  </div>
  <div class="row">
    <div class="field"><label>Possui dependente ou o financiamento possui 2 participantes?</label>
      <div class="opts"><label><input type="checkbox"> SIM</label><label><input type="checkbox"> NÃO</label></div>
    </div>
  </div>

  <div class="footer-row">
    <div class="data-box"><strong>${dia}</strong> DE <strong>${mesNome}</strong> DE <strong>${ano}</strong></div>
    <div class="sig">Assinatura do Cliente</div>
  </div>

  <div class="actions no-print">
    <button onclick="validarEImprimir()">Imprimir / Salvar PDF</button>
  </div>
</div>
<script>
  function onlyDigits(s){return (s||'').replace(/\\D/g,'');}
  function maskCPF(v){v=onlyDigits(v).slice(0,11);if(v.length>9)return v.replace(/(\\d{3})(\\d{3})(\\d{3})(\\d{1,2})/,'$1.$2.$3-$4');if(v.length>6)return v.replace(/(\\d{3})(\\d{3})(\\d{1,3})/,'$1.$2.$3');if(v.length>3)return v.replace(/(\\d{3})(\\d{1,3})/,'$1.$2');return v;}
  function maskCEP(v){v=onlyDigits(v).slice(0,8);if(v.length>5)return v.replace(/(\\d{5})(\\d{1,3})/,'$1-$2');return v;}
  function maskCel(v){v=onlyDigits(v).slice(0,11);if(v.length>10)return v.replace(/(\\d{2})(\\d{5})(\\d{1,4})/,'($1) $2-$3');if(v.length>6)return v.replace(/(\\d{2})(\\d{4})(\\d{1,4})/,'($1) $2-$3');if(v.length>2)return v.replace(/(\\d{2})(\\d{1,5})/,'($1) $2');if(v.length>0)return '('+v;return v;}
  function validaCPF(c){c=onlyDigits(c);if(c.length!==11||/^(\\d)\\1+$/.test(c))return false;var s=0,r,i;for(i=0;i<9;i++)s+=parseInt(c[i])*(10-i);r=(s*10)%11;if(r===10)r=0;if(r!==parseInt(c[9]))return false;s=0;for(i=0;i<10;i++)s+=parseInt(c[i])*(11-i);r=(s*10)%11;if(r===10)r=0;return r===parseInt(c[10]);}
  function bind(id,fn){var el=document.getElementById(id);if(!el)return;el.addEventListener('input',function(){el.value=fn(el.value);el.classList.remove('invalid');var er=document.getElementById('e_'+id.split('_')[1]);if(er)er.textContent='';});}
  bind('f_cpf',maskCPF);bind('f_cep',maskCEP);bind('f_cel',maskCel);
  function setErr(id,msg){var el=document.getElementById(id);var er=document.getElementById('e_'+id.split('_')[1]);if(el)el.classList.toggle('invalid',!!msg);if(er)er.textContent=msg||'';}
  function validarEImprimir(){
    var ok=true;
    var cpf=document.getElementById('f_cpf').value.trim();
    if(cpf&&!validaCPF(cpf)){setErr('f_cpf','CPF inválido');ok=false;}else setErr('f_cpf','');
    var cep=document.getElementById('f_cep').value.trim();
    if(cep&&onlyDigits(cep).length!==8){setErr('f_cep','CEP deve ter 8 dígitos');ok=false;}else setErr('f_cep','');
    var cel=document.getElementById('f_cel').value.trim();
    if(cel){var d=onlyDigits(cel);if(d.length<10||d.length>11){setErr('f_cel','Celular deve ter 10 ou 11 dígitos');ok=false;}else setErr('f_cel','');}else setErr('f_cel','');
    var em=document.getElementById('f_email').value.trim();
    if(em&&!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(em)){setErr('f_email','E-mail inválido');ok=false;}else setErr('f_email','');
    if(!ok){alert('Corrija os campos destacados antes de imprimir.');return;}
    window.print();
  }
</script>
</body></html>`);
    w.document.close();
  };

  const handleDeclaracaoParentesco = () => {
    if (isVisitor) {
      alert("Função disponível apenas para assinantes ativos.");
      return;
    }
    setActiveDocModal("parentesco");
  };

  const handleRendaInformal = () => {
    if (isVisitor) {
      alert("Função disponível apenas para assinantes ativos.");
      return;
    }
    setActiveDocModal("renda_informal");
  };

  const handleDeclaracaoEndereco = () => {
    if (isVisitor) {
      alert("Função disponível apenas para assinantes ativos.");
      return;
    }
    setActiveDocModal("declaracao_endereco");
  };

  const unusedDeclaracaoParentesco = () => {
    const proponente = "";
    const cpfProp = fields.infoCpf || "";
    const hoje = new Date().toISOString().split("T")[0];

    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Declaração de Parentesco, Residência e Ausência de Rendimentos</title>
<style>
:root{--caixa-blue:#005ca9;--caixa-orange:#f37021;--text-color:#333;}
body{font-family:Arial,sans-serif;color:var(--text-color);line-height:1.6;margin:0;padding:20px;background:#f4f4f9;}
.document-container{max-width:800px;margin:0 auto;background:#fff;padding:40px;border:1px solid #ddd;box-shadow:0 4px 8px rgba(0,0,0,.05);box-sizing:border-box;}
.header{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid var(--caixa-blue);padding-bottom:15px;margin-bottom:30px;}
.logo-caixa{font-weight:900;color:var(--caixa-blue);font-size:24px;letter-spacing:2px;}
.confidential-tag{font-size:11px;font-weight:bold;color:#666;letter-spacing:1px;}
h1{font-size:18px;text-align:center;color:var(--caixa-blue);margin-bottom:30px;text-transform:uppercase;font-weight:bold;}
.doc-code{font-size:12px;color:#888;text-align:right;margin-bottom:20px;}
p{font-size:14px;text-align:justify;margin-bottom:20px;text-indent:40px;}
input[type=text],input[type=date]{border:none;border-bottom:1px dotted var(--caixa-blue);color:#000;font-size:14px;padding:2px 5px;background:#fffbfa;font-family:inherit;}
input[type=text]:focus,input[type=date]:focus{outline:none;border-bottom:1px solid var(--caixa-orange);background:#fff;}
.input-large{width:280px;}.input-medium{width:180px;}.input-small{width:120px;}
.section-title{font-size:14px;font-weight:bold;margin-top:30px;margin-bottom:15px;color:#000;text-transform:uppercase;text-indent:0;}
.spouse-section{border:1px dashed #ccc;padding:15px;margin-top:25px;background:#fafafa;border-radius:4px;}
.signatures-container{margin-top:50px;display:grid;grid-template-columns:1fr 1fr;gap:40px 20px;}
.signature-block{text-align:center;font-size:13px;}
.signature-line{border-top:1px solid #333;margin-bottom:5px;margin-top:40px;}
.footer-page{font-size:11px;color:#999;text-align:center;margin-top:40px;border-top:1px solid #eee;padding-top:10px;}
@media print{body{background:none;padding:0;}.document-container{border:none;box-shadow:none;padding:0;max-width:100%;}input[type=text],input[type=date]{background:transparent !important;border-bottom:none !important;}.spouse-section{border:none;background:transparent;padding:0;}.no-print{display:none;}}
.btn-print{position:fixed;bottom:20px;right:20px;background:var(--caixa-orange);color:#fff;border:none;padding:12px 24px;font-size:14px;font-weight:bold;border-radius:5px;cursor:pointer;box-shadow:0 4px 6px rgba(0,0,0,.1);}
.btn-print:hover{background:#d65c14;}
</style></head><body>
<button class="btn-print no-print" onclick="window.print()">Imprimir / Salvar PDF</button>
<div class="document-container">
  <div class="header">
    <div class="logo-caixa">CAIXA</div>
    <div class="confidential-tag">#EXTERNO.CONFIDENCIAL</div>
  </div>
  <div class="doc-code">Mo43000</div>
  <h1>Declaração de Parentesco, Residência e Ausência de Rendimentos</h1>
  <p>
    Eu, <input type="text" class="input-large" placeholder="Nome completo do parente">,
    CPF nº <input type="text" class="input-medium" placeholder="000.000.000-00">,
    estado civil <input type="text" class="input-small" placeholder="Estado civil">,
    declaro que sou <input type="text" class="input-small" placeholder="Grau de parentesco">
    do proponente <input type="text" class="input-large" value="${proponente}">,
    CPF nº <input type="text" class="input-medium" value="${cpfProp}">, com quem resido no mesmo endereço há pelo menos 6 (seis) meses.
  </p>
  <p>
    Declaro ainda que não possuo nenhum tipo de rendimento, seja renda formal ou informal exceto os benefícios temporários de natureza indenizatória, assistencial ou previdenciária, como auxílio-doença, auxílio-acidente, seguro-desemprego, benefício de prestação continuada (BPC) e benefício do Programa Bolsa Família, ou outros que vierem a substituí-los de acordo com a Lei 14.620 de 13/07/2023 e dependo financeiramente do proponente acima qualificado.
  </p>
  <p>
    Declaro também que não participo como dependente de nenhum outro contrato de financiamento habitacional e não possuo financiamento ativo no SFH.
  </p>
  <div class="spouse-section">
    <p style="text-indent:0;font-style:italic;font-size:13px;margin-bottom:10px;">(Se o parente for casado, preencha o trecho abaixo)</p>
    <p>
      Eu, <input type="text" class="input-large" placeholder="Nome do cônjuge do parente">,
      declaro que também não possuo nenhum tipo de rendimento, seja renda formal ou informal, exceto os benefícios temporários de natureza indenizatória, assistencial ou previdenciária, como auxílio-doença, auxílio-acidente, seguro-desemprego, benefício de prestação continuada (BPC) e benefício do Programa Bolsa Família, ou outros que vierem a substituí-los de acordo com a Lei 14.620 de 13/07/2023.
    </p>
  </div>
  <div class="section-title">Responsabilidade pelas Informações Declaradas</div>
  <p>
    Responsabilizo-me pela exatidão e veracidade das informações declaradas e estou ciente de que, se falsas as declarações, ficarei sujeito às penas da lei, ficando, ainda, obrigado(a) a devolver os valores indevidamente sacados da conta vinculada do FGTS e/ou descontos concedidos pelo FGTS nos termos da Resolução do Conselho Curador do FGTS nº 702/12, suas alterações e aditamentos, acrescidos de correção monetária e juros sem prejuízo do vencimento antecipado da dívida decorrente do crédito concedido, com a consequente cobrança administrativa/judicial.
  </p>
  <p style="text-indent:0;">Data: <input type="date" class="input-medium" value="${hoje}"></p>
  <div class="signatures-container">
    <div class="signature-block"><div class="signature-line"></div>Assinatura do parente</div>
    <div class="signature-block"><div class="signature-line"></div>Assinatura do cônjuge do parente (se houver)</div>
    <div class="signature-block" style="grid-column:1/-1;max-width:50%;margin:0 auto;"><div class="signature-line"></div>Assinatura do proponente</div>
  </div>
  <div class="footer-page">Mo43000 — Página 1 de 1</div>
</div>
</body></html>`);
    w.document.close();
  };

  const handleCartaCancelamento = async () => {
    if (isVisitor) {
      alert("Função disponível apenas para assinantes ativos.");
      return;
    }
    setActiveDocModal("cancelamento");
  };

  const unusedCartaCancelamento = () => {
    const cliente = "";
    const cpf = fields.infoCpf || "";

    const hoje = new Date();
    const meses = [
      "janeiro",
      "fevereiro",
      "março",
      "abril",
      "maio",
      "junho",
      "julho",
      "agosto",
      "setembro",
      "outubro",
      "novembro",
      "dezembro",
    ];
    const dataTexto = `São Paulo, ${hoje.getDate()} de ${meses[hoje.getMonth()]} de ${hoje.getFullYear()}`;

    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>Carta de Cancelamento - ${cliente}</title>
    <style>
        @page { size: A4; margin: 25mm 20mm; }
        *{box-sizing:border-box;font-family:Arial,Helvetica,sans-serif;}
        body{background:#f3f4f6;padding:40px 20px;margin:0;color:#000;font-size:12px;line-height:1.6;}
        .sheet{max-width:800px;margin:0 auto;background:#fff;padding:50px;box-shadow:0 10px 25px rgba(0,0,0,.12);border-radius:8px;}
        .header-title{text-align:center;font-weight:bold;font-size:15px;margin-bottom:8px;text-transform:uppercase;}
        .header-subtitle{text-align:center;font-weight:bold;font-size:12px;margin-bottom:20px;color:#333;}
        .subject-box{margin-top:20px;margin-bottom:30px;font-weight:bold;font-size:12px;border-bottom:1px solid #ddd;padding-bottom:10px;}
        p{text-align:justify;margin-bottom:16px;text-indent:30px;}
        .field-inline{border:none;border-bottom:1px dashed #777;padding:2px 4px;font-size:12px;font-weight:bold;outline:none;background:transparent;color:#005ca9;}
        .field-inline:focus{border-bottom:1.5px solid #005ca9;}
        .letter-body{margin-top:20px;}
        .signature-section{margin-top:60px;display:flex;flex-direction:column;align-items:center;text-align:center;}
        .sig-line{border-top:1px solid #000;width:300px;margin-top:40px;margin-bottom:6px;}
        .actions{text-align:center;margin-top:40px;}
        .actions button{background:#005ca9;color:#fff;font-weight:bold;border:none;padding:12px 30px;border-radius:6px;cursor:pointer;font-size:13px;letter-spacing:1px;box-shadow:0 4px 6px rgba(0,0,0,0.15);}
        .actions button:hover{opacity:.9;}
        @media print{
            body{background:#fff;padding:0;}
            .sheet{box-shadow:none;border-radius:0;padding:10px;}
            .no-print{display:none !important;}
            .field-inline{border-bottom:none !important;}
        }
    </style>
</head>
<body>
<div class="sheet">
    <div class="header-title">À CAIXA ECONÔMICA FEDERAL</div>
    <div class="header-subtitle">A/C: Correspondente Caixa Aqui (CCA) / Gerência de Habitação</div>

    <div class="subject-box">
        Assunto: Solicitação de Cancelamento de Avaliação / Cadastro SICAQ
    </div>

    <div class="letter-body">
        <p>
            Eu, <input type="text" class="field-inline" style="width:280px;" value="${cliente.toUpperCase()}" placeholder="Nome do Cliente">,
            inscrito(a) no CPF sob o nº <input type="text" class="field-inline" style="width:140px;" value="${cpf}" placeholder="000.000.000-00">
            e portador(a) do RG nº <input type="text" class="field-inline" style="width:120px;" value="" placeholder="Digite o RG">, 
            venho por meio desta solicitar formalmente o <strong>CANCELAMENTO DE TODAS AS AVALIAÇÕES DE RISCO DE CADASTROS</strong> 
            realizados em meu nome no sistema SICAQ (CCA), vinculados ao Correspondente Caixa Aqui 
            <input type="text" class="field-inline" style="width:250px;" value="" placeholder="Nome do Correspondente Anterior"> (Correspondente Anterior).
        </p>

        <p>
            Declaro que desejo realizar a desvinculação da referida unidade/proposta para dar continuidade ao processo através de outro Correspondente Caixa Aqui ou agência física da Caixa Econômica Federal, sem impedimentos para que seja realizada uma nova avaliação.
        </p>

        <p>
            Estou plenamente ciente de que as avaliações no SICAQ têm prazo de validade determinado (geralmente de 180 dias) e que a alteração ou reapresentação de dados cadastrais pode resultar na necessidade de nova análise documental.
        </p>

        <p>
            Solicito que este cancelamento seja efetivado no sistema com a maior brevidade possível, a fim de evitar atrasos no andamento do meu financiamento habitacional.
        </p>
        
        <p style="text-indent:0; text-align:center; margin-top:40px;">
            <input type="text" class="field-inline" style="width:300px; text-align:center;" value="${dataTexto}">
        </p>
    </div>

    <div class="signature-section">
        <div class="sig-line"></div>
        <div style="font-weight:bold; font-size:12px;">${cliente.toUpperCase() || "[NOME DO CLIENTE]"}</div>
        <div style="font-size:11px; color:#555; margin-top:4px;">Proponente Comprador(a)</div>
        <div style="margin-top:15px; font-size:11px;">
            Telefone de Contato: <input type="text" class="field-inline" style="width:140px; text-align:center;" value="" placeholder="(00) 00000-0000">
        </div>
    </div>

    <div class="actions no-print">
        <button onclick="window.print()">Imprimir / Salvar PDF</button>
    </div>
</div>
</body>
</html>`);
    w.document.close();
  };

  const handleClearForm = () => {
    if (isVisitor) {
      alert("Função disponível apenas para assinantes ativos.");
      return;
    }
    if (confirm("Deseja realmente limpar todos os dados do formulário?")) {
      setFields({
        infoEmp: adminData?.empName || "",
        infoCli: "",
        infoM2: "",
        infoAndar: "",
        infoApto: "",
        infoCons: adminData?.brokerName || "",
        infoCreci: adminData?.creci || "",
        infoCpf: "",
        avaliacao: "",
        lancamento: "",
        campanha: "",
        aprovacao: "",
        fgts: "",
        subsidio: "",
        casa: "",
        parcelaCaixa: "",
        percObras: "0",
        resultPercentual: "",
        atoCliente: "",
        sinal: "",
        intermediarias: "",
        chaves: "",
        parcInterm: "1",
        parcelasObras: "1",
        fluxoConstAdicional: "",
        nrParcelasFluxo: "1",
        documentos: "",
      });
      setResults({
        descLanc: 0,
        documentos: 0,
        beneficios: 0,
        totalAprov: 0,
        futuroCaixa: 0,
        entradaConstrutora: 0,
        atoClienteValor: 0,
        sinalValor: 0,
        fluxoObras: 0,
        valorIntermParc: 0,
        subtotal: 0,
        valorObras: 0,
        totalFluxoObrasConst: 0,
        percBeneficios: 0,
      });
      setLogoEmp(null);
    }
  };

  const [caixaWaiting, setCaixaWaiting] = useState(false);

  const handleCaixaSimulador = () => {
    setCaixaWaiting(true);
    alert("Consulte os valores e preencha o fechamento no SIMULADOR CORRETOR ELITE 4.0");
    window.open("https://simuladorhabitacao.caixa.gov.br/simulacao", "_blank");
  };

  return (
    <div
      className={`space-y-6 animate-fade-in ${isVisitor ? "[&_input]:pointer-events-none [&_input]:opacity-70 [&_textarea]:pointer-events-none [&_select]:pointer-events-none" : ""}`}
    >
      <div className="flex flex-col lg:flex-row gap-6 items-start w-full print:hidden">
        {/* MENU LATERAL ESQUERDO (Navegação Principal) */}
        <div className="w-full lg:w-64 shrink-0 flex flex-col gap-2 bg-card p-4 rounded-xl border border-border shadow-sm lg:sticky lg:top-4">
          <div className="pb-2 border-b border-border mb-2">
            <span className="text-[10px] font-black text-primary uppercase tracking-[2px]">NAVEGAÇÃO PRINCIPAL</span>
          </div>

          <button
            type="button"
            onClick={() => setSubTab("tecnica")}
            className={`w-full flex items-center gap-3 px-4 py-3 text-xs font-black uppercase tracking-wider rounded-lg transition-all text-left ${
              subTab === "tecnica"
                ? "bg-[#002D72] text-white border-b-2 border-b-gold shadow-md"
                : "bg-[#F8FAFC] text-muted-foreground border border-border hover:bg-muted"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${subTab === "tecnica" ? "bg-gold" : "bg-muted-foreground/30"}`}></span>
            A - Simulação Técnica
          </button>

          <button
            type="button"
            onClick={() => setSubTab("sim40")}
            className={`w-full flex items-center gap-3 px-4 py-3 text-xs font-black uppercase tracking-wider rounded-lg transition-all text-left ${
              subTab === "sim40"
                ? "bg-[#002D72] text-white border-b-2 border-b-gold shadow-md"
                : "bg-[#F8FAFC] text-muted-foreground border border-border hover:bg-muted"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${subTab === "sim40" ? "bg-gold" : "bg-muted-foreground/30"}`}></span>
            B - SIMULAÇÃO RÁPIDA 4.0
          </button>

          <button
            type="button"
            onClick={() => setSubTab("custom")}
            className={`w-full flex items-center gap-3 px-4 py-3 text-xs font-black uppercase tracking-wider rounded-lg transition-all text-left ${
              subTab === "custom"
                ? "bg-[#002D72] text-white border-b-2 border-b-gold shadow-md"
                : "bg-[#F8FAFC] text-muted-foreground border border-border hover:bg-muted"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${subTab === "custom" ? "bg-gold" : "bg-muted-foreground/30"}`}></span>
            C - SIMULAÇÃO CUSTOM
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              window.open("https://simuladorhabitacao.caixa.gov.br/simulacao", "_blank");
            }}
            className="w-full flex items-center gap-3 px-4 py-3 text-xs font-gold font-black uppercase tracking-wider rounded-lg transition-all text-left bg-[#F8FAFC] text-[#005ca9] border border-border hover:bg-[#005ca9]/10"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#005ca9]" />
            D - CAIXA SIMULAÇÃO
          </button>

          <div className="pb-2 border-b border-border mt-4 mb-2">
            <span className="text-[10px] font-black text-primary uppercase tracking-[2px]">NAVEGAÇÃO INTERATIVA</span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              handleNavigateToBloco4();
            }}
            className={`w-full flex items-center gap-3 px-4 py-3 text-[11px] font-black uppercase tracking-wider rounded-lg transition-all text-left ${
              subTab === "tecnica" && dashboardOpen
                ? "bg-[#002D72]/10 text-[#002D72] border-l-4 border-l-gold shadow-sm"
                : "bg-[#F8FAFC] text-muted-foreground border border-border hover:bg-muted"
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#002D72]" />
            Bloco 4: Dashboard Interativo (Gráficos e Indicadores)
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              handleNavigateToBloco5();
            }}
            className={`w-full flex items-center gap-3 px-4 py-3 text-[11px] font-black uppercase tracking-wider rounded-lg transition-all text-left ${
              subTab === "tecnica" && docsPanelOpen
                ? "bg-[#002D72]/10 text-[#002D72] border-l-4 border-l-gold shadow-sm"
                : "bg-[#F8FAFC] text-muted-foreground border border-border hover:bg-muted"
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#002D72]" />
            Bloco 5: Documentos e Relatórios
          </button>
        </div>

        {/* PAINEL CENTRAL DE CONTEÚDO (Fluxo de Blocos) */}
        <div className="flex-1 w-full space-y-6">
          {/* DADOS DO EMPREENDIMENTO (Sempre no topo da área central de conteúdo) */}
          <div ref={contentRef} className="space-y-4">
            {/* Logo do Empreendimento - Colar */}
            <div className="bg-card rounded-lg border border-border overflow-hidden shadow-sm">
              <div className="flex items-center justify-between px-4 py-3 border-b-2 border-gold/50">
                <h2 className="text-sm font-bold text-primary uppercase tracking-wide">Logo do Empreendimento</h2>
              </div>
              <div className="p-4 flex justify-center bg-[#F8FAFC]/50">
                {logoEmp ? (
                  <div className="relative">
                    <img
                      src={logoEmp}
                      alt="Logo Empreendimento"
                      className="w-24 h-24 object-contain rounded border border-border"
                      onError={() => setLogoEmp(null)}
                    />
                    <button
                      onClick={() => setLogoEmp(null)}
                      className="absolute -top-2 -right-2 w-5 h-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center text-xs"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <label
                    className="w-24 h-24 border-2 border-dashed border-gold/40 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:bg-gold/5 transition-colors"
                    onPaste={handleLogoPaste}
                    tabIndex={0}
                    onClick={(e) => (e.currentTarget as HTMLElement).focus()}
                  >
                    <Image className="w-6 h-6 text-gold/50 mb-1" />
                    <p className="text-[9px] text-muted-foreground text-center leading-tight font-medium">
                      Cole (Ctrl+V)
                      <br />
                      ou clique
                    </p>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) processLogoFile(f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Dados do Empreendimento */}
            <Section title="Dados do Empreendimento">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  placeholder="Empreendimento"
                  value={fields.infoEmp}
                  onChange={(v) => updateField("infoEmp", v)}
                />
                <Input placeholder="Cliente" value={fields.infoCli} onChange={(v) => updateField("infoCli", v)} />
                <Input
                  placeholder="Unidade / Apto"
                  value={fields.infoApto}
                  onChange={(v) => {
                    updateField("infoApto", v);
                    if (unidadeAutoFilled) setUnidadeAutoFilled({ ...unidadeAutoFilled, manual: true });
                  }}
                  onBlur={handleUnidadeLookup}
                  className={
                    unidadeAutoFilled?.manual
                      ? "border-amber-500"
                      : unidadeAutoFilled
                        ? "border-emerald-500"
                        : "border-border"
                  }
                />
                <Input
                  placeholder="Andar"
                  value={fields.infoAndar}
                  onChange={(v) => {
                    updateField("infoAndar", v);
                    if (unidadeAutoFilled) setUnidadeAutoFilled({ ...unidadeAutoFilled, manual: true });
                  }}
                  className={
                    unidadeAutoFilled?.manual
                      ? "border-amber-500"
                      : unidadeAutoFilled
                        ? "border-emerald-500"
                        : "border-border"
                  }
                />
                <Input placeholder="Unidade m²" value={fields.infoM2} onChange={(v) => updateField("infoM2", v)} />
                <Input placeholder="Consultor" value={fields.infoCons} onChange={(v) => updateField("infoCons", v)} />
                <Input
                  placeholder="CPF (somente para MO)"
                  value={fields.infoCpf}
                  onChange={(v) => updateField("infoCpf", v)}
                />
                <Input placeholder="CRECI/SP (000.000-F)" value={fields.infoCreci} onChange={handleCreci} />
              </div>
              {unidadeAutoFilled && (
                <p className={`text-[10px] mt-1 ${unidadeAutoFilled.manual ? "text-amber-600" : "text-emerald-600"}`}>
                  {unidadeAutoFilled.manual
                    ? "⚠ Valores ajustados manualmente (sobrescrevem a tabela oficial)."
                    : `✓ Tabela oficial · atualizada em ${unidadeAutoFilled.atualizado_em ? new Date(unidadeAutoFilled.atualizado_em).toLocaleDateString("pt-BR") : "—"}.`}
                </p>
              )}
            </Section>
          </div>

          {/* Sub-Tab: Simulação Rápida 4.0 */}
          {subTab === "sim40" && (
            <div className="bg-card rounded-lg border border-border p-4 shadow-sm animate-fade-in">
              <Simulacao40 />
            </div>
          )}

          {/* Sub-Tab: Simulação Custom */}
          {subTab === "custom" && (
            <div className="bg-card rounded-lg border border-border p-4 shadow-sm animate-fade-in">
              <SimulacaoCustom />
            </div>
          )}

          {/* Sub-Tab: Simulação Técnica (Sequência Vertical de Blocos de cima para baixo) */}
          {subTab === "tecnica" && (
            <div className="space-y-6 animate-fade-in">
              
              {/* Box Informativo CAIXA - Topo */}
              <div className="bg-card rounded-lg border border-border p-3 flex flex-col sm:flex-row items-center gap-3">
                <p className="text-[10px] text-muted-foreground italic flex-1">
                  "Aqui está o seu plano de obras conosco. Faremos uma simulação para validarmos sua margem possível com o
                  banco. Aviso Legal: As condições apresentadas são simulações sujeitas à aprovação final e análise de
                  crédito. Para garantirmos essas condições, o próximo passo é a análise de crédito oficial, onde o banco
                  confirma a viabilidade da operação."
                </p>
                <a
                  href="https://simuladorhabitacao.caixa.gov.br/simulacao"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-4 py-2.5 rounded-md text-xs font-bold uppercase whitespace-nowrap hover:opacity-90 transition-opacity"
                  style={{ background: "#005ca9", color: "#ffffff" }}
                >
                  <ExternalLink className="w-4 h-4" /> Simulador CAIXA
                </a>
              </div>

              {/* Bloco 1: Simulação Técnica (incluindo o subbloco CAIXA SIMULADOR) */}
              <div className="bg-card rounded-xl border border-border p-5 space-y-4 shadow-sm">
                <div className="flex items-center justify-between border-b border-primary/20 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-gold"></span>
                    <h3 className="text-sm font-extrabold text-primary uppercase tracking-wider">
                      Bloco 1: Simulação Técnica
                    </h3>
                  </div>
                  <button
                    onClick={handleCaixaSimulador}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-md text-[10px] font-bold uppercase bg-[#005ca9] text-white hover:opacity-90 transition-opacity"
                  >
                    <ExternalLink className="w-3 h-3" /> CAIXA SIMULADOR
                  </button>
                </div>

                {caixaWaiting && (
                  <div className="bg-accent/10 border border-accent/30 rounded-lg p-3 text-center animate-fade-in mb-3">
                    <p className="text-xs font-bold text-accent uppercase tracking-wider animate-pulse">
                      ⏳ Aguardando dados da simulação...
                    </p>
                    <button
                      onClick={() => setCaixaWaiting(false)}
                      className="text-[10px] text-muted-foreground underline mt-1 hover:text-foreground"
                    >
                      Já preenchi os dados
                    </button>
                  </div>
                )}
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <CurrencyInput
                    label="Valor Avaliação CAIXA"
                    value={fields.avaliacao}
                    onChange={(v) => handleCurrencyInput("avaliacao", v)}
                  />
                  <CurrencyInput
                    label="Valor de Lançamento"
                    value={fields.lancamento}
                    onChange={(v) => handleCurrencyInput("lancamento", v)}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  <ResultField label="Desconto de Lançamento" value={formatCurrency(results.descLanc)} />
                  <CurrencyInput
                    label="Documentação + ITBI Grátis (4%)"
                    value={fields.documentos || formatCurrencyInput(String(Math.round(getDocumentosValue() * 100)))}
                    onChange={(v) => handleCurrencyInput("documentos", v)}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  <CurrencyInput
                    label="Desconto Campanha mês"
                    value={fields.campanha}
                    onChange={(v) => handleCurrencyInput("campanha", v)}
                  />
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-primary">Total Benefícios</label>
                      <label className="text-xs font-semibold text-primary">Percentual</label>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 px-3 py-2.5 rounded-md border-l-4 bg-blue-50 border-l-gold text-primary text-sm font-bold">
                        {formatCurrency(results.beneficios)}
                      </div>
                      <span className="text-sm font-bold text-primary whitespace-nowrap">
                        {results.percBeneficios.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                </div>
                <div className="pt-2 text-[10px] text-muted-foreground italic text-right border-t border-primary/10">
                  {dataSimulacao()}
                </div>
              </div>

              {/* Bloco 2: Simulação Portal CAIXA */}
              <div className="bg-card rounded-xl border border-border p-5 space-y-4 shadow-sm">
                <div className="flex items-center gap-2 border-b border-primary/20 pb-3">
                  <span className="w-2.5 h-2.5 rounded-full bg-gold"></span>
                  <h3 className="text-sm font-extrabold text-primary uppercase tracking-wider">
                    Bloco 2: Simulação Portal CAIXA
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <CurrencyInput
                    label="Simulação Simulador CAIXA (Financiamento)"
                    value={fields.aprovacao}
                    onChange={(v) => handleCurrencyInput("aprovacao", v)}
                  />
                  <CurrencyInput
                    label="Saldo do FGTS"
                    value={fields.fgts}
                    onChange={(v) => handleCurrencyInput("fgts", v)}
                  />
                  <CurrencyInput
                    label="Subsídio Gov. Federal"
                    value={fields.subsidio}
                    onChange={(v) => handleCurrencyInput("subsidio", v)}
                  />
                  <CurrencyInput
                    label="Subsídio Estadual (Casa Paulista)"
                    value={fields.casa}
                    onChange={(v) => handleCurrencyInput("casa", v)}
                  />
                </div>
                <ResultField
                  label="Total Aprovação / Financiamento"
                  value={formatCurrency(results.totalAprov)}
                  className="mt-3 bg-blue-50/30"
                  extra={results.percAprov > 0 ? `${results.percAprov.toFixed(2).replace(".", ",")}%` : undefined}
                />

                <div className="flex items-center gap-2 border-b border-primary/20 pt-4 pb-2">
                  <span className="w-2 h-2 rounded-full bg-gold"></span>
                  <h4 className="text-xs font-bold text-primary uppercase tracking-wide">
                    Parcela Aproximada CAIXA
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <CurrencyInput
                    label="Parcela futura Caixa (Primeira)"
                    value={fields.parcelaCaixa}
                    onChange={(v) => handleCurrencyInput("parcelaCaixa", v)}
                  />
                  <div>
                    <label className="block text-xs font-semibold text-primary mb-1">% Fase Obras (Aproximada)</label>
                    <select
                      value={fields.percObras}
                      onChange={(e) => updateField("percObras", e.target.value)}
                      className="w-full px-3 py-2.5 border border-border rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold bg-[#F8FAFC]"
                    >
                      {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((v) => (
                        <option key={v} value={v}>
                          {v}%
                        </option>
                      ))}
                    </select>
                  </div>
                  <ResultField label="Valor Aprox. Fase Obras" value={formatCurrency(results.futuroCaixa)} />
                </div>
              </div>

              {/* Bloco 3: Entrada Construtora | Fluxo Pagamento */}
              <div className="bg-card rounded-xl border border-border p-5 space-y-4 shadow-sm">
                <div className="flex items-center gap-2 border-b border-primary/20 pb-3">
                  <span className="w-2.5 h-2.5 rounded-full bg-gold"></span>
                  <h3 className="text-sm font-extrabold text-primary uppercase tracking-wider">
                    Bloco 3: Entrada Construtora | Fluxo Pagamento
                  </h3>
                </div>

                {/* Ato Cliente | Saldo Entrada | Sinal (%) | Sinal (R$) */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="relative group">
                    <CurrencyInput
                      label="Ato Cliente"
                      value={fields.atoCliente}
                      onChange={(v) => handleCurrencyInput("atoCliente", v)}
                    />
                    <div className="absolute left-0 -top-8 z-50 hidden group-hover:flex group-focus-within:flex bg-amber-600 text-white text-[10px] font-semibold px-2 py-1 rounded shadow-lg whitespace-nowrap pointer-events-none">
                      ⚠️ Usar ato cliente se maior que sinal
                    </div>
                  </div>
                  <ResultField
                    label="Saldo Entrada"
                    value={formatCurrency(Math.max(0, results.entradaConstrutora - results.atoClienteValor))}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 mt-3">
                  <div>
                    {(() => {
                      const percSinalDesejavel = results.percAprov > 0 ? Math.max(0, 80 - results.percAprov) : 0;
                      const percSinalStr = percSinalDesejavel > 0 ? percSinalDesejavel.toFixed(2).replace(".", ",") : "0,00";
                      return (
                        <>
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-semibold text-primary">
                              {results.percAprov > 0 ? `Sinal Desejável Aprovação (${percSinalStr}%)` : "Sinal Desejável Aprovação (%)"}
                            </label>
                            {results.percAprov > 0 && percSinalDesejavel > 0 && (
                              <button
                                type="button"
                                onClick={() => updateField("resultPercentual", percSinalDesejavel.toFixed(2))}
                                className="text-[10px] text-amber-700 hover:text-amber-800 font-bold underline cursor-pointer"
                                title="Preencher com o percentual desejável de sinal"
                              >
                                Usar {percSinalStr}%
                              </button>
                            )}
                          </div>
                          <input
                            type="number"
                            step="0.01"
                            placeholder={results.percAprov > 0 ? `${percSinalStr}%` : "%"}
                            value={fields.resultPercentual}
                            onChange={(e) => updateField("resultPercentual", e.target.value)}
                            className="w-full px-3 py-2.5 border border-border rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold bg-[#F8FAFC]"
                          />
                        </>
                      );
                    })()}
                  </div>
                  <ResultField label="Sinal (R$)" value={formatCurrency(results.sinalValor)} />
                </div>

                {/* Fluxo Obras Const. + Adicional + Nº Parcelas + Total */}
                <div className="grid grid-cols-2 gap-3 mt-3">
                  <ResultField label="Fluxo Obras Const." value={formatCurrency(results.fluxoObras)} success />
                  {(() => {
                    const saldoEntrada = Math.max(0, results.entradaConstrutora - results.atoClienteValor);
                    const bloqueado = results.atoClienteValor < saldoEntrada;
                    return (
                      <div
                        onClick={() => {
                          if (bloqueado) {
                            toast({
                              title: "Campo bloqueado",
                              description: "Ato Cliente deve ser maior ou igual ao Saldo Entrada para liberar este campo.",
                              variant: "destructive",
                            });
                          }
                        }}
                      >
                        <CurrencyInput
                          label="Fluxo Const. Adicional"
                          value={bloqueado ? "" : fields.fluxoConstAdicional}
                          onChange={(v) => !bloqueado && handleCurrencyInput("fluxoConstAdicional", v)}
                        />
                      </div>
                    );
                  })()}
                </div>

                <div className="grid grid-cols-2 gap-3 mt-3">
                  <div>
                    <label className="block text-xs font-semibold text-primary mb-1">Nº Parcelas</label>
                    <input
                      type="number"
                      min="1"
                      placeholder="1"
                      value={fields.nrParcelasFluxo}
                      onChange={(e) => updateField("nrParcelasFluxo", e.target.value)}
                      className="w-full px-3 py-2.5 border border-border rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold bg-[#F8FAFC]"
                    />
                  </div>
                  <ResultField label="Total fluxo obras" value={formatCurrency(results.totalFluxoObrasConst)} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  <CurrencyInput
                    label="Total Intermediárias"
                    value={fields.intermediarias}
                    onChange={(v) => handleCurrencyInput("intermediarias", v)}
                  />
                  <div>
                    <label className="block text-xs font-semibold text-primary mb-1">Parcelamento Intermediárias</label>
                    <select
                      value={fields.parcInterm}
                      onChange={(e) => updateField("parcInterm", e.target.value)}
                      className="w-full px-3 py-2.5 border border-border rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold bg-[#F8FAFC]"
                    >
                      {[1, 2, 3, 4, 5, 6].map((v) => (
                        <option key={v} value={v}>
                          {String(v).padStart(2, "0")}x
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  <ResultField label="Valor Intermediárias" value={formatCurrency(results.valorIntermParc)} />
                  <CurrencyInput
                    label="Parcela Chaves"
                    value={fields.chaves}
                    onChange={(v) => handleCurrencyInput("chaves", v)}
                  />
                </div>

                {(() => {
                  const lancVal = parseCurrency(fields.lancamento) || 0;
                  const subtotalPercent = lancVal > 0 ? (results.subtotal / lancVal) * 100 : 0;
                  return (
                    <>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3 pt-3 border-t border-border">
                        <div>
                          <label className="block text-[10px] font-extrabold text-muted-foreground mb-1 uppercase tracking-wider truncate" title="Valor Construtora">
                            Valor Construtora
                          </label>
                          <div className="px-2 py-2.5 border border-border rounded-md text-xs font-bold text-primary bg-[#F8FAFC] truncate" title={formatCurrency(results.subtotal)}>
                            {formatCurrency(results.subtotal)}
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] font-extrabold text-muted-foreground mb-1 uppercase tracking-wider truncate" title="Plano (meses)">
                            Plano (meses)
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={fields.parcelasObras}
                            onChange={(e) => handleParcelasObrasChange(e.target.value)}
                            className="w-full px-2 py-2 border border-border rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold bg-[#F8FAFC]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-extrabold text-muted-foreground mb-1 uppercase tracking-wider truncate" title="Percentual Total">
                            Percentual Total
                          </label>
                          <div className="px-2 py-2.5 border border-border rounded-md text-xs font-bold text-primary bg-[#F8FAFC] truncate" title={`${subtotalPercent.toFixed(2)}%`}>
                            {subtotalPercent.toFixed(2)}%
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] font-extrabold text-muted-foreground mb-1 uppercase tracking-wider truncate" title="Valor Parcelas">
                            Valor Parcelas
                          </label>
                          <input
                            type="text"
                            value={fields.valorObrasManual || formatCurrency(results.valorObras)}
                            onChange={(e) => handleValorObrasManualChange(e.target.value)}
                            className="w-full px-2 py-2 border-2 border-gold/70 rounded-md text-xs font-bold text-primary bg-gold/5 focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold"
                            title="Você pode digitar o valor da parcela para recalcular o plano de meses"
                          />
                          <div className="text-[9px] text-muted-foreground mt-1 leading-tight font-medium">
                            Total valor parcelas {formatCurrency(Number(fields.parcelasObras || 0) * results.valorObras)}
                          </div>
                        </div>
                      </div>

                      {/* Saldo Financiamento Pós-Entrega/Plano (Pós-Obras) */}
                      <div className="border-t border-border pt-4 mt-4 space-y-3">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-gold"></span>
                          <h4 className="text-xs font-extrabold text-primary uppercase tracking-wider">
                            Saldo Financiamento Pós-Entrega/Plano (Pós-Obras)
                          </h4>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-[10px] font-extrabold text-muted-foreground mb-1 uppercase tracking-wider truncate" title="Percentual Máximo (%)">
                              Percentual Máximo (%)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              placeholder="0.00"
                              value={fields.percMaxPosObras}
                              onChange={(e) => updateField("percMaxPosObras", e.target.value)}
                              className="w-full px-2 py-2 border border-border rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold bg-[#F8FAFC]"
                            />
                            <div className="flex gap-1 mt-1">
                              {[5, 10, 15, 20].map((pct) => (
                                <button
                                  key={pct}
                                  type="button"
                                  onClick={() => updateField("percMaxPosObras", String(pct))}
                                  className="px-1 py-0.5 bg-muted hover:bg-gold/20 hover:text-primary rounded text-[9px] font-bold text-muted-foreground transition-all"
                                >
                                  {pct}%
                                </button>
                              ))}
                            </div>
                            <span className="text-[8px] text-muted-foreground block mt-1 leading-tight">
                              Do Lançamento ({formatCurrency(Math.max(0, lancVal - (parseCurrency(fields.campanha) || 0)))})
                            </span>
                          </div>

                          <div>
                            <label className="block text-[10px] font-extrabold text-muted-foreground mb-1 uppercase tracking-wider truncate" title="Total Pós-Obras">
                              Total Pós-Obras
                            </label>
                            <div className="px-2 py-2.5 border border-border rounded-md text-xs font-bold text-primary bg-[#F8FAFC] truncate" title={formatCurrency(results.totalPosObras)}>
                              {formatCurrency(results.totalPosObras)}
                            </div>
                          </div>

                          <div>
                            <label className="block text-[10px] font-extrabold text-muted-foreground mb-1 uppercase tracking-wider truncate" title="Plano (meses)">
                              Plano (meses)
                            </label>
                            <input
                              type="number"
                              min="0"
                              placeholder="0"
                              value={fields.planoMesesPosObras}
                              onChange={(e) => updateField("planoMesesPosObras", e.target.value)}
                              className="w-full px-2 py-2 border border-border rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold bg-[#F8FAFC]"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-extrabold text-primary mb-1 uppercase tracking-wider truncate text-gold" title="Prestação Estimada">
                              Prestação Estimada
                            </label>
                            <div className="px-2 py-2.5 border-2 border-gold/70 rounded-md text-xs font-bold text-primary bg-gold/5 truncate" title={`${formatCurrency(results.prestacaoEstimadaPosObras)}/mês`}>
                              {formatCurrency(results.prestacaoEstimadaPosObras)}/mês
                            </div>
                            <div className="text-[9px] text-muted-foreground mt-1 leading-tight font-medium">
                              Total prestação {formatCurrency(Number(fields.planoMesesPosObras || 0) * results.prestacaoEstimadaPosObras)} (demonstrativo)
                            </div>
                          </div>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Bloco 4: Dashboard Interativo */}
              <div id="bloco-4-dashboard" className="bg-card rounded-xl border border-border p-5 space-y-4 shadow-sm scroll-mt-24">
                <div 
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDashboardOpen(!dashboardOpen);
                  }}
                  className="flex items-center justify-between border-b border-primary/20 pb-3 cursor-pointer hover:bg-primary/5 p-1 rounded-lg transition-all select-none"
                  role="button"
                  aria-expanded={dashboardOpen}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-gold"></span>
                    <h3 className="text-sm font-extrabold text-primary uppercase tracking-wider">
                      Bloco 4: Dashboard Interativo (Gráficos e Indicadores)
                    </h3>
                  </div>
                  <div
                    className="p-1.5 px-3 bg-[#002D72]/5 hover:bg-[#002D72]/15 text-primary border border-[#002D72]/15 rounded-xl flex items-center gap-2 transition-all text-xs font-black uppercase tracking-wider"
                  >
                    <span>{dashboardOpen ? "Recolher" : "Expandir"}</span>
                    {dashboardOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </div>
                {dashboardOpen && (
                  <DashboardErrorBoundary>
                    <DashboardInterativo fields={fields} results={results} />
                  </DashboardErrorBoundary>
                )}
              </div>

              {/* Bloco 5: Documentos e Relatórios (posicionado na base da página) */}
              <div id="bloco-5-documentos" className="rounded-xl border-2 border-gold/40 bg-card overflow-hidden shadow-sm scroll-mt-24">
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDocsPanelOpen(!docsPanelOpen);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-4 py-4 elite-gradient text-gold hover:opacity-95 transition-opacity"
                  aria-expanded={docsPanelOpen}
                >
                  <span className="flex items-center gap-2 font-bold uppercase tracking-wider text-sm text-secondary">
                    <FolderOpen className="w-4 h-4 text-gold" />
                    Bloco 5: Documentos e Relatórios
                  </span>
                  {docsPanelOpen ? <ChevronUp className="w-4 h-4 text-gold" /> : <ChevronDown className="w-4 h-4 text-gold" />}
                </button>

                {docsPanelOpen && (
                  <div className="p-4 space-y-4 bg-background/40">
                    {/* Botão principal dourado: Proposta para o Cliente */}
                    <button
                      type="button"
                      onClick={() => setPropostaClienteOpen(true)}
                      className="w-full min-h-[48px] flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl text-sm font-extrabold uppercase tracking-wider gold-gradient text-primary shadow-md hover:opacity-95 active:scale-[0.99] transition-all"
                    >
                      <FileSignature className="w-5 h-5 shrink-0" />
                      Proposta para o Cliente
                    </button>

                    {/* Relatórios */}
                    <div>
                      <p className="text-[10px] font-black text-primary uppercase tracking-[2px] mb-2.5 px-1">
                        Relatórios
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={handlePrint}
                          className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-md text-xs font-bold uppercase gold-gradient text-primary hover:opacity-90 transition-opacity"
                        >
                          <Printer className="w-4 h-4" /> Gerar PDF
                        </button>
                        <button
                          onClick={() => {
                            if (isVisitor) {
                              alert("Função disponível apenas para assinantes ativos.");
                              return;
                            }
                            setVencimentosOpen(true);
                          }}
                          className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-md text-xs font-bold uppercase bg-card text-primary border-2 border-gold hover:bg-gold/10 transition-colors"
                        >
                          <CalendarClock className="w-4 h-4" /> Gerar Vencimentos
                        </button>
                        <div className="relative col-span-2">
                          <button
                            onClick={() => setPrintMenuOpen(!printMenuOpen)}
                            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-md text-xs font-bold uppercase bg-card text-primary border border-border hover:opacity-90 transition-opacity"
                          >
                            <Printer className="w-4 h-4" /> Gerar Relatório ▾
                          </button>
                          {printMenuOpen && (
                            <div className="absolute bottom-full mb-1 left-0 z-50 min-w-[220px] rounded-md border bg-popover p-1 shadow-lg">
                              <button
                                onClick={() => {
                                  setPrintMenuOpen(false);
                                  handlePrint();
                                }}
                                className="w-full text-left px-3 py-2 text-xs rounded hover:bg-accent hover:text-accent-foreground transition-colors"
                              >
                                Modelo 01 — Padrão Elite
                              </button>
                              <button
                                onClick={() => {
                                  setPrintMenuOpen(false);
                                  handlePrintModelo02();
                                }}
                                className="w-full text-left px-3 py-2 text-xs rounded hover:bg-accent hover:text-accent-foreground transition-colors"
                              >
                                Modelo 02 — Consultoria de Elite
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Envio */}
                    <div>
                      <p className="text-[10px] font-black text-primary uppercase tracking-[2px] mb-2.5 px-1">Envio</p>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="relative">
                          <button
                            onClick={handleWhatsApp}
                            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-md text-xs font-bold uppercase text-accent-foreground hover:opacity-90 transition-opacity"
                            style={{ background: "#25D366" }}
                          >
                            <Share2 className="w-4 h-4" /> WhatsApp
                          </button>
                          <button
                            onClick={() => setWaConnectOpen(true)}
                            title="Conectar WhatsApp por QR Code"
                            className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#128C7E] text-white border-2 border-card flex items-center justify-center hover:scale-110 transition-transform"
                          >
                            <QrCode className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          onClick={handleEmail}
                          className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-md text-xs font-bold uppercase text-accent-foreground hover:opacity-90 transition-opacity"
                          style={{ background: "#EA4335" }}
                        >
                          <Mail className="w-4 h-4" /> E-mail
                        </button>
                      </div>
                    </div>

                    {/* Documentos */}
                    <div>
                      <p className="text-[10px] font-black text-primary uppercase tracking-[2px] mb-2.5 px-1">
                        Documentos
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={handleDocsWhatsApp}
                          className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-md text-xs font-bold uppercase text-accent-foreground hover:opacity-90 transition-opacity"
                          style={{ background: "#34B7F1" }}
                        >
                          <FileText className="w-4 h-4" /> Documentos
                        </button>
                        <div className="relative">
                          <button
                            onClick={() => setDocMenuOpen(!docMenuOpen)}
                            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-md text-xs font-bold uppercase hover:opacity-90 transition-opacity"
                            style={{ background: "#C5A028", color: "#0A192F" }}
                          >
                            <FileCheck className="w-4 h-4" /> Documentos CAIXA ▾
                          </button>
                          {docMenuOpen && (
                            <div className="absolute bottom-full mb-1 left-0 z-50 min-w-[220px] rounded-md border bg-popover p-1 shadow-lg">
                              <button
                                onClick={() => {
                                  setDocMenuOpen(false);
                                  handleDocumentosCaixa();
                                }}
                                className="w-full text-left px-3 py-2 text-xs rounded hover:bg-accent hover:text-accent-foreground transition-colors"
                              >
                                1 - Ficha MO (Autorização de Pesquisa)
                              </button>
                              <button
                                onClick={() => {
                                  setDocMenuOpen(false);
                                  handleFichaCadastral();
                                }}
                                className="w-full text-left px-3 py-2 text-xs rounded hover:bg-accent hover:text-accent-foreground transition-colors"
                              >
                                2 - Ficha Cadastral
                              </button>
                              <button
                                onClick={() => {
                                  setDocMenuOpen(false);
                                  handleCartaCancelamento();
                                }}
                                className="w-full text-left px-3 py-2 text-xs rounded hover:bg-accent hover:text-accent-foreground transition-colors"
                              >
                                3 - Carta de Cancelamento
                              </button>
                              <button
                                onClick={() => {
                                  setDocMenuOpen(false);
                                  handleFichaCadastralEditavel();
                                }}
                                className="w-full text-left px-3 py-2 text-xs rounded hover:bg-accent hover:text-accent-foreground transition-colors"
                              >
                                4 - Ficha Cadastral Padrão Editável
                              </button>
                              <button
                                onClick={() => {
                                  setDocMenuOpen(false);
                                  handleDeclaracaoParentesco();
                                }}
                                className="w-full text-left px-3 py-2 text-xs rounded hover:bg-accent hover:text-accent-foreground transition-colors"
                              >
                                5 - Declaração de Parentesco
                              </button>
                              <button
                                onClick={() => {
                                  setDocMenuOpen(false);
                                  handleRendaInformal();
                                }}
                                className="w-full text-left px-3 py-2 text-xs rounded hover:bg-accent hover:text-accent-foreground transition-colors"
                              >
                                6 - Declaração de Renda Informal
                              </button>
                              <button
                                onClick={() => {
                                  setDocMenuOpen(false);
                                  handleDeclaracaoEndereco();
                                }}
                                className="w-full text-left px-3 py-2 text-xs rounded hover:bg-accent hover:text-accent-foreground transition-colors"
                              >
                                7 - Declaração de Endereço
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Zona de risco */}
                    <div className="pt-2 border-t border-border">
                      <button
                        onClick={handleClearForm}
                        className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-md text-xs font-bold uppercase bg-muted text-red-500 hover:bg-red-500/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" /> Limpar Dados
                      </button>
                    </div>
                  </div>
                )}
              </div>

            </div>
          )}

        </div>
      </div>

      <RelatorioVencimentos
        isOpen={vencimentosOpen}
        onClose={() => setVencimentosOpen(false)}
        mode="simulacao"
        simulacaoData={{
          entradaConstrutora: results.entradaConstrutora,
          atoClienteValor: results.atoClienteValor,
          sinalValor: results.sinalValor,
          intermediarias: parseCurrency(fields.intermediarias),
          parcInterm: parseInt(fields.parcInterm) || 1,
          valorIntermParc: results.valorIntermParc,
          chaves: parseCurrency(fields.chaves),
          valorObras: results.valorObras,
          parcelasObras: parseInt(fields.parcelasObras) || 1,
          fluxoObras: results.fluxoObras,
          fluxoConstAdicional: parseCurrency(fields.fluxoConstAdicional),
          totalFluxoObrasConst: results.totalFluxoObrasConst,
        }}
      />

      {waConnectOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/70 flex items-center justify-center p-4"
          onClick={() => setWaConnectOpen(false)}
        >
          <div className="relative max-w-md w-full" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setWaConnectOpen(false)}
              className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-card border-2 border-gold text-gold flex items-center justify-center hover:scale-110 transition-transform z-10"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
            <WhatsappQrCard />
          </div>
        </div>
      )}

      {activeDocModal && (
        <DocumentModal
          type={activeDocModal}
          fields={fields}
          adminData={adminData}
          onClose={() => setActiveDocModal(null)}
        />
      )}

      <PropostaClienteModal
        isOpen={propostaClienteOpen}
        onClose={() => setPropostaClienteOpen(false)}
        fields={fields}
        results={results}
        adminData={adminData}
        logoEmp={logoEmp}
      />
    </div>
  );
}

// Safe numeric helper to prevent NaN propagation and division-by-zero or non-finite issues
function safeNum(v: unknown): number {
  if (typeof v !== "number" || Number.isNaN(v) || !Number.isFinite(v)) return 0;
  return v;
}

interface DashboardErrorBoundaryProps {
  children: ReactNode;
}

interface DashboardErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class DashboardErrorBoundary extends Component<DashboardErrorBoundaryProps, DashboardErrorBoundaryState> {
  public state: DashboardErrorBoundaryState = {
    hasError: false
  };

  public static getDerivedStateFromError(error: Error): DashboardErrorBoundaryState {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: unknown) {
    console.warn("DashboardErrorBoundary caught an error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 space-y-2 text-xs">
          <span className="font-bold text-sm block">⚠️ Erro ao carregar o Dashboard Interativo</span>
          <p>Não foi possível carregar os gráficos interativos para estes valores de simulação. Verifique se os campos da simulação estão corretos.</p>
          {this.state.error && (
            <details className="mt-2 text-[10px] text-rose-600/85 cursor-pointer">
              <summary className="font-semibold focus:outline-none">Detalhes técnicos do erro</summary>
              <pre className="mt-1 p-2 bg-rose-100/50 rounded overflow-auto whitespace-pre-wrap max-h-32 text-[9px] text-rose-900 font-mono">
                {this.state.error.message || String(this.state.error)}
              </pre>
            </details>
          )}
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg transition-all mt-2"
          >
            Tentar Novamente
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

interface DashboardInterativoProps {
  fields?: Record<string, string>;
  results?: Partial<CalcResults>;
}

function DashboardInterativo({ fields = {}, results = {} }: DashboardInterativoProps) {
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => {
    setIsMounted(true);
  }, []);

  const [chartType, setChartType] = useState<"pizza" | "barras">("pizza");
  const [activePreset, setActivePreset] = useState<"geral" | "beneficios" | "recursos" | "pagamentos" | "todos" | "custom">("geral");
  const [showDemo, setShowDemo] = useState(false);

  // States for "Comprometimento de Renda"
  const [rendaInput, setRendaInput] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    return safeStorage.getItem("elite_sim_renda_cliente") || "";
  });

  const [vencInterm, setVencInterm] = useState<string>(() => {
    if (typeof window === "undefined") return "10/12/2026";
    return safeStorage.getItem("elite_sim_venc_interm") || "10/12/2026";
  });

  const [vencChaves, setVencChaves] = useState<string>(() => {
    if (typeof window === "undefined") return "15/06/2027";
    return safeStorage.getItem("elite_sim_venc_chaves") || "15/06/2027";
  });

  const [overrideValorInterm, setOverrideValorInterm] = useState<string>("");
  const [overrideValorChaves, setOverrideValorChaves] = useState<string>("");

  // Detect if there is any real simulation data entered
  const realAvaliacao = safeNum(parseCurrency(fields?.avaliacao));
  const realLancamento = safeNum(parseCurrency(fields?.lancamento));
  const hasRealData = realAvaliacao > 0 || realLancamento > 0;

  // Turn off demo mode if real data arrives
  useEffect(() => {
    if (hasRealData && showDemo) {
      setShowDemo(false);
    }
  }, [hasRealData, showDemo]);

  // Effective fields and results used for the calculations in this component
  const effFields = (showDemo && !hasRealData) ? {
    avaliacao: "R$ 350.000,00",
    lancamento: "R$ 330.000,00",
    campanha: "R$ 15.000,00",
    aprovacao: "R$ 240.000,00",
    fgts: "R$ 25.000,00",
    subsidio: "R$ 8.000,00",
    casa: "R$ 12.000,00",
    fluxoConstAdicional: "R$ 1.500,00",
    nrParcelasFluxo: "18",
    intermediarias: "R$ 18.000,00",
    chaves: "R$ 15.000,00",
    parcInterm: "3",
    parcelasObras: "36",
  } : fields;

  const effResults = (showDemo && !hasRealData) ? {
    descLanc: 20000,
    documentos: 13200,
    beneficios: 48200,
    totalAprov: 285000,
    atoClienteValor: 12000,
    entradaConstrutora: 33000,
    sinalValor: 6000,
    totalFluxoObrasConst: 15000,
    valorIntermParc: 6000,
    subtotal: 27000,
    valorObras: 750,
  } : results;

  // Get current mapped metrics with their live values and customized colors
  const avaliacao = safeNum(parseCurrency(effFields?.avaliacao));
  const lancamento = safeNum(parseCurrency(effFields?.lancamento));
  const descLanc = safeNum(effResults?.descLanc);
  const documentos = safeNum(effResults?.documentos);
  const campanha = safeNum(parseCurrency(effFields?.campanha));
  const totalBeneficios = safeNum(effResults?.beneficios);
  
  const financiamento = safeNum(parseCurrency(effFields?.aprovacao));
  const fgts = safeNum(parseCurrency(effFields?.fgts));
  const subsidioFed = safeNum(parseCurrency(effFields?.subsidio));
  const subsidioEst = safeNum(parseCurrency(effFields?.casa));
  const totalAprov = safeNum(effResults?.totalAprov);
  
  const atoCliente = safeNum(effResults?.atoClienteValor);
  const entradaConstrutora = safeNum(effResults?.entradaConstrutora);
  const saldoEntrada = Math.max(0, entradaConstrutora - atoCliente);
  const fluxoConstAdicional = safeNum(parseCurrency(effFields?.fluxoConstAdicional));
  const totalFluxoObras = safeNum(effResults?.totalFluxoObrasConst || effResults?.totalFluxoObras);
  const totalInterm = safeNum(parseCurrency(effFields?.intermediarias));
  const valorInterm = safeNum(effResults?.valorIntermParc);
  const saldoConst = safeNum(effResults?.subtotal);
  const valorParcelas = safeNum(effResults?.valorObras);
  const sinalValor = safeNum(effResults?.sinalValor);
  const parcelaChaves = safeNum(parseCurrency(effFields?.chaves));

  // Scalar values (non-monetary)
  const nrParcelasFluxo = effFields?.nrParcelasFluxo || "0";
  const parcIntermText = effFields?.parcInterm ? `${effFields.parcInterm}x` : "0x";
  const planoMeses = effFields?.parcelasObras || "—";

  const allMetrics = [
    { id: "avaliacao", label: "Valor Avaliação", value: avaliacao, color: "#475569", group: "Imóvel" },
    { id: "lancamento", label: "Valor de Lançamento", value: lancamento, color: "#64748B", group: "Imóvel" },
    { id: "descLanc", label: "Desconto Lançamento", value: descLanc, color: "#C5A028", group: "Benefícios" },
    { id: "documentos", label: "Documentação ITBI", value: documentos, color: "#10B981", group: "Benefícios" },
    { id: "campanha", label: "Desconto Campanha", value: campanha, color: "#059669", group: "Benefícios" },
    { id: "totalBeneficios", label: "Total Benefício", value: totalBeneficios, color: "#D97706", group: "Benefícios", isHighlight: true },
    { id: "financiamento", label: "Simulador CAIXA (Financiamento)", value: financiamento, color: "#002D72", group: "Financiamento" },
    { id: "fgts", label: "Saldo do FGTS", value: fgts, color: "#005ca9", group: "Financiamento" },
    { id: "subsidio", label: "Subsídio Gov. Federal", value: subsidioFed, color: "#2563EB", group: "Financiamento" },
    { id: "casa", label: "Subsídio Estadual (Casa Paulista)", value: subsidioEst, color: "#3B82F6", group: "Financiamento" },
    { id: "atoCliente", label: "Ato Cliente", value: atoCliente, color: "#EA580C", group: "Construtora" },
    { id: "saldoEntrada", label: "Saldo Entrada", value: saldoEntrada, color: "#CA8A04", group: "Construtora" },
    { id: "fluxoConstAdicional", label: "Fluxo Const. Adicional", value: fluxoConstAdicional, color: "#FBBF24", group: "Construtora" },
    { id: "totalFluxoObras", label: "Total fluxo obras", value: totalFluxoObras, color: "#06B6D4", group: "Construtora" },
    { id: "sinalValor", label: "Sinal (R$)", value: sinalValor, color: "#F43F5E", group: "Construtora" },
    { id: "valorInterm", label: "Valor Intermediárias", value: valorInterm, color: "#7C3AED", group: "Construtora" },
    { id: "totalInterm", label: "Total Intermediárias", value: totalInterm, color: "#8B5CF6", group: "Construtora" },
    { id: "parcelaChaves", label: "Parcela Chaves", value: parcelaChaves, color: "#DB2777", group: "Construtora" },
    { id: "saldoConst", label: "Saldo Construtora", value: saldoConst, color: "#4B5563", group: "Construtora" },
    { id: "valorParcelas", label: "Valor Parcelas", value: valorParcelas, color: "#EC4899", group: "Construtora" },
  ];

  // Presets definition mapping
  const presetMapping: Record<string, string[]> = {
    geral: ["financiamento", "fgts", "subsidio", "casa", "saldoEntrada", "atoCliente", "sinalValor", "parcelaChaves"],
    beneficios: ["descLanc", "documentos", "campanha", "totalBeneficios"],
    recursos: ["financiamento", "fgts", "subsidio", "casa", "atoCliente", "saldoEntrada", "sinalValor", "parcelaChaves"],
    pagamentos: ["atoCliente", "saldoEntrada", "sinalValor", "totalFluxoObras", "totalInterm", "parcelaChaves", "saldoConst", "valorParcelas"],
    todos: allMetrics.map((m) => m.id),
  };

  const [selectedIds, setSelectedIds] = useState<string[]>(presetMapping.geral);

  // When preset is clicked, set its active IDs
  const handlePresetSelect = (p: typeof activePreset) => {
    setActivePreset(p);
    if (p !== "custom") {
      setSelectedIds(presetMapping[p]);
    }
  };

  const toggleMetric = (id: string) => {
    setActivePreset("custom");
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  // Filter out any selected metrics that have 0 value to clean up the chart
  const activeData = allMetrics
    .filter((m) => selectedIds.includes(m.id) && m.value > 0)
    .map((m) => ({
      name: m.label,
      value: m.value,
      color: m.color,
    }));

  const totalSum = activeData.reduce((sum, item) => sum + item.value, 0);

  if (!isMounted) {
    return (
      <div className="h-64 flex flex-col items-center justify-center text-center text-xs text-muted-foreground bg-[#F8FAFC]/50 rounded-lg border border-dashed border-primary/20 p-6">
        <BarChart3 className="w-8 h-8 text-gold animate-bounce mb-2" />
        <span className="font-bold uppercase tracking-wider mb-1 text-primary">Carregando Dashboard Interativo...</span>
        <span>Aguarde um instante para os indicadores serem carregados.</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Demo Banner Notification */}
      {showDemo && !hasRealData && (
        <div className="bg-amber-500/10 border border-amber-500/30 text-amber-700 p-3 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-base">📌</span>
            <div>
              <span className="font-bold">Modo de demonstração ativo:</span> Exibindo simulação de exemplo. Preencha os valores reais nas seções acima para atualizar o gráfico automaticamente.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowDemo(false)}
            className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded text-[10px] font-black uppercase tracking-wider transition-colors shrink-0"
          >
            Ocultar Exemplo
          </button>
        </div>
      )}

      {/* Dynamic Selector Toolbar */}
      <div className="flex flex-col gap-4 bg-[#F8FAFC] p-4 rounded-xl border border-border">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Preset Buttons */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-black uppercase text-muted-foreground mr-1 tracking-wider">Filtros:</span>
            {([
              { id: "geral", label: "Geral" },
              { id: "recursos", label: "Recursos" },
              { id: "pagamentos", label: "Fluxo Pagto" },
              { id: "beneficios", label: "Benefícios" },
              { id: "todos", label: "Ver Tudo" },
            ] as const).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePresetSelect(p.id)}
                className={`px-2.5 py-1 rounded text-[11px] font-bold uppercase transition-all duration-200 border ${
                  activePreset === p.id
                    ? "bg-[#002D72] text-white border-primary shadow-sm"
                    : "bg-white text-muted-foreground hover:bg-muted border-border"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Chart Type Selector */}
          <div className="flex items-center bg-white p-1 rounded-lg border border-border self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setChartType("pizza")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide transition-all ${
                chartType === "pizza"
                  ? "bg-gold text-[#0A192F] shadow-sm font-black"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              🍕 Donut
            </button>
            <button
              type="button"
              onClick={() => setChartType("barras")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide transition-all ${
                chartType === "barras"
                  ? "bg-gold text-[#0A192F] shadow-sm font-black"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              📊 Barras
            </button>
          </div>
        </div>

        {/* Dynamic Metric Toggles */}
        <div className="space-y-2 pt-2 border-t border-border/80">
          <p className="text-[10px] font-black uppercase text-muted-foreground tracking-wider">Selecione valores personalizados no gráfico:</p>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2">
            {allMetrics.map((m) => {
              const isSelected = selectedIds.includes(m.id);
              const isAvailable = m.value > 0;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={!isAvailable}
                  onClick={() => toggleMetric(m.id)}
                  className={`flex items-center justify-between text-[11px] px-2.5 py-2 rounded-lg border transition-all truncate text-left ${
                    !isAvailable
                      ? "opacity-40 cursor-not-allowed bg-slate-50 border-dashed"
                      : isSelected
                      ? "font-bold shadow-xs scale-[1.01]"
                      : "bg-white hover:bg-slate-50 text-muted-foreground"
                  }`}
                  style={{
                    borderColor: isSelected && isAvailable ? m.color : "rgb(226, 232, 240)",
                    borderWidth: isSelected ? "2px" : "1px",
                    background: isSelected && isAvailable ? `${m.color}12` : "white",
                  }}
                >
                  <span className="truncate flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: m.color }}
                    />
                    {m.label}
                  </span>
                  <span className="font-extrabold text-[10px] ml-1 shrink-0" style={{ color: isSelected ? m.color : "inherit" }}>
                    {isAvailable ? formatCurrency(m.value) : "—"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Chart Section */}
      <div className="bg-card border border-border rounded-xl p-4 shadow-xs">
        {totalSum === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-center text-xs text-muted-foreground bg-muted/20 rounded-lg border border-dashed border-primary/20 p-6">
            <BarChart3 className="w-8 h-8 text-gold animate-pulse mb-2" />
            <span className="font-bold uppercase tracking-wider mb-1 text-primary">Aguardando dados numéricos</span>
            <span className="mb-3">Preencha os valores nas seções acima para ativar o gráfico interativo de simulação.</span>
            <button
              type="button"
              onClick={() => setShowDemo(true)}
              className="px-4 py-2 bg-[#002D72] text-white hover:bg-[#002D72]/90 rounded-lg text-xs font-bold uppercase transition-all shadow-sm"
            >
              Ativar Modo Demonstração (Gráfico Exemplo)
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Visual Chart Frame */}
            <div className="lg:col-span-7 h-64 w-full flex items-center justify-center relative bg-[#F8FAFC]/50 rounded-xl border border-border p-3">
              {chartType === "pizza" ? (
                <>
                  <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                      <Pie
                        data={activeData}
                        innerRadius={60}
                        outerRadius={85}
                        paddingAngle={activeData.length > 1 ? 3 : 0}
                        dataKey="value"
                      >
                        {activeData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value: unknown) => formatCurrency(Number(value) || 0)} />
                    </PieChart>
                  </ResponsiveContainer>
                  {/* Central Text on Donut */}
                  <div className="absolute flex flex-col items-center justify-center pointer-events-none text-center">
                    <span className="text-[9px] uppercase tracking-[1.5px] text-muted-foreground font-black">Soma Ativa</span>
                    <span className="text-sm font-black text-primary bg-white/80 px-2 py-0.5 rounded shadow-sm">{formatCurrency(totalSum)}</span>
                  </div>
                </>
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={activeData} margin={{ top: 15, right: 10, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 9, fontWeight: "bold", fill: "#64748B" }}
                      interval={0}
                      angle={-15}
                      textAnchor="end"
                      height={45}
                    />
                    <YAxis
                      tick={{ fontSize: 9, fontWeight: "semibold", fill: "#64748B" }}
                      tickFormatter={(v) => `R$ ${Math.round(v / 1000)}k`}
                      width={55}
                    />
                    <Tooltip formatter={(value: unknown) => formatCurrency(Number(value) || 0)} />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                      {activeData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Live Chart Legend & Mathematical Proportions */}
            <div className="lg:col-span-5 space-y-3">
              <div className="border-b border-border pb-2">
                <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest block mb-0.5">Representação Ativa</span>
                <span className="text-xs text-muted-foreground">Proporções dinâmicas dos valores ativos no gráfico atual:</span>
              </div>
              <div className="max-h-48 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                {activeData.map((item, index) => {
                  const pct = totalSum > 0 ? (item.value / totalSum) * 100 : 0;
                  return (
                    <div key={index} className="flex flex-col gap-0.5 p-2 rounded bg-[#F8FAFC] border border-border/60 hover:bg-white transition-colors">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="flex items-center gap-1.5 truncate">
                          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                          <span className="truncate text-[11px] text-primary">{item.name}</span>
                        </span>
                        <span className="text-primary font-bold text-[11px] font-mono shrink-0">{formatCurrency(item.value)}</span>
                      </div>
                      {/* Percent status bar */}
                      <div className="flex items-center gap-2 mt-1">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: item.color }} />
                        </div>
                        <span className="text-[10px] font-black text-muted-foreground min-w-[32px] text-right">{pct.toFixed(1)}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Extra Highlight Badges (Total Benefício em Destaque & Secondary Metrics) */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        {/* TOTAL BENEFÍCIO EM DESTAQUE */}
        <div className="md:col-span-2 rounded-xl p-4 bg-emerald-50 border-2 border-emerald-500/40 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[9px] font-black uppercase tracking-widest text-emerald-800">Total Benefício em Destaque</span>
            <p className="text-lg font-black text-emerald-700 font-mono tracking-tight">{formatCurrency(totalBeneficios)}</p>
            <p className="text-[10px] text-emerald-600/90 font-medium">Soma de descontos de lançamento, campanha e benefícios de documentações.</p>
          </div>
          <div className="bg-emerald-500/10 p-2.5 rounded-xl text-emerald-600 text-lg">
            💎
          </div>
        </div>

        {/* Nº PARCELAS DO FLUXO */}
        <div className="rounded-xl p-4 bg-slate-50 border border-slate-200/80 flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-[9px] font-black uppercase tracking-widest text-[#002D72]">Nº Parcelas Fluxo</span>
            <p className="text-lg font-black text-[#002D72]">
              {nrParcelasFluxo} {nrParcelasFluxo === "1" || nrParcelasFluxo === 1 ? "parcela" : "parcelas"}
            </p>
            <p className="text-[10px] text-muted-foreground">Frequência mensal do fluxo de obras</p>
          </div>
          <div className="bg-[#002D72]/5 p-2 rounded-lg text-[#002D72] text-sm font-bold">
            {nrParcelasFluxo}x
          </div>
        </div>

        {/* INTERMEDIÁRIAS */}
        <div className="rounded-xl p-4 bg-purple-50 border border-purple-200 flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-[9px] font-black uppercase tracking-widest text-purple-800">Pagtos Intermediários</span>
            <p className="text-lg font-black text-purple-700">{parcIntermText}</p>
            <p className="text-[10px] text-purple-600">Reflete parcelamentos maiores no decorrer das obras</p>
          </div>
          <div className="bg-purple-100 p-2 rounded-lg text-purple-800 text-xs font-extrabold uppercase">
            {parcIntermText}
          </div>
        </div>

        {/* PLANO DE MESES (CONSTRUTORA) */}
        <div className="rounded-xl p-4 bg-amber-50 border border-amber-200 flex items-center justify-between md:col-start-1 md:col-span-2">
          <div className="space-y-0.5">
            <span className="text-[9px] font-black uppercase tracking-widest text-amber-800">Plano Construtora (meses)</span>
            <p className="text-lg font-black text-amber-700">
              {planoMeses} {planoMeses === "1" || planoMeses === 1 || String(planoMeses) === "1" ? "mês" : "meses"}
            </p>
            <p className="text-[10px] text-amber-600">Tempo de vigência acordado no plano de parcelamento estruturado</p>
          </div>
          <div className="bg-amber-100 p-2.5 rounded-xl text-amber-700 text-base font-bold">
            📅
          </div>
        </div>

        {/* VALOR PARCELAS (CONSTRUTORA) */}
        <div className="rounded-xl p-4 bg-pink-50 border-2 border-pink-400/40 flex items-center justify-between md:col-span-2">
          <div className="space-y-0.5">
            <span className="text-[9px] font-black uppercase tracking-widest text-pink-800">Valor das Parcelas</span>
            <p className="text-lg font-black text-pink-700 font-mono">{formatCurrency(valorParcelas)}</p>
            <p className="text-[10px] text-pink-600">Encargo mensal estimado a ser quitado com a construtora</p>
          </div>
          <div className="bg-pink-100 p-2.5 rounded-xl text-pink-700 text-base font-bold">
            📄
          </div>
        </div>
      </div>

      {/* SEÇÃO: COMPROMETIMENTO DE RENDA DO CLIENTE */}
      <div className="mt-8 bg-[#0B192F] text-white rounded-2xl p-5 border border-[#1E3A8A]/50 shadow-md">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 bg-[#C5A010]/20 rounded-lg shrink-0">
            <BarChart3 className="w-5 h-5 text-[#C5A059]" />
          </div>
          <div>
            <h4 className="text-sm font-black uppercase tracking-wider text-white">💰 Comprometimento de Renda</h4>
            <p className="text-[11px] text-slate-300">Monitore a saúde financeira do cliente simulando o impacto real das parcelas por vencimento.</p>
          </div>
        </div>

        {(() => {
          const rendaCalculada = parseCurrency(rendaInput) || 0;
          const instValueCalc = valorParcelas;
          const intermValueCalc = overrideValorInterm ? parseCurrency(overrideValorInterm) : valorInterm;
          const chavesValueCalc = overrideValorChaves ? parseCurrency(overrideValorChaves) : (parseCurrency(fields?.chaves) || 0);

          const instPct = rendaCalculada > 0 ? (instValueCalc / rendaCalculada) * 100 : 0;
          const intermTotalCalc = intermValueCalc + instValueCalc;
          const intermPct = rendaCalculada > 0 ? (intermTotalCalc / rendaCalculada) * 100 : 0;
          const chavesTotalCalc = chavesValueCalc + instValueCalc;
          const chavesPct = rendaCalculada > 0 ? (chavesTotalCalc / rendaCalculada) * 100 : 0;

          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Inputs Section */}
              <div className="lg:col-span-4 bg-[#112240] p-4 rounded-xl border border-slate-700/60 space-y-4">
                <div>
                  <label className="block text-[10px] font-black uppercase text-[#C5A059] tracking-widest mb-1.5">Renda do Cliente</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-xs text-slate-400 font-bold">R$</span>
                    <input
                      type="text"
                      placeholder="Ex: R$ 5.000,00"
                      value={rendaInput}
                      onChange={(e) => {
                        const formatted = formatCurrencyInput(e.target.value);
                        setRendaInput(formatted);
                        safeStorage.setItem("elite_sim_renda_cliente", formatted);
                      }}
                      className="w-full bg-[#0A192F] text-white font-extrabold text-sm rounded-lg pl-9 pr-3 py-1.5 border border-slate-600 focus:outline-none focus:border-[#C5A059] transition-colors font-mono"
                    />
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-700/70">
                  <label className="block text-[9px] font-black uppercase text-[#C5A059] tracking-widest mb-1.5">📅 Vencimento Intermediárias</label>
                  <input
                    type="text"
                    placeholder="Ex: 10/12/2026"
                    value={vencInterm}
                    onChange={(e) => {
                      setVencInterm(e.target.value);
                      safeStorage.setItem("elite_sim_venc_interm", e.target.value);
                    }}
                    className="w-full bg-[#0A192F] text-white text-xs rounded-lg px-3 py-1.5 border border-slate-600 focus:outline-none focus:border-[#C5A059] transition-colors"
                  />
                  <label className="block text-[9px] font-black uppercase text-slate-400 tracking-widest mt-2 mb-1">Valor Intermediária</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1.5 text-[11px] text-slate-400 font-bold">R$</span>
                    <input
                      type="text"
                      placeholder={formatCurrency(valorInterm)}
                      value={overrideValorInterm}
                      onChange={(e) => {
                        const formatted = formatCurrencyInput(e.target.value);
                        setOverrideValorInterm(formatted);
                      }}
                      className="w-full bg-[#0A192F] text-white font-bold text-xs rounded-lg pl-9 pr-3 py-1 border border-slate-600 focus:outline-none focus:border-[#C5A059] transition-colors font-mono"
                    />
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-700/70">
                  <label className="block text-[9px] font-black uppercase text-[#C5A059] tracking-widest mb-1.5">🔑 Vencimento Chaves</label>
                  <input
                    type="text"
                    placeholder="Ex: 15/06/2027"
                    value={vencChaves}
                    onChange={(e) => {
                      setVencChaves(e.target.value);
                      safeStorage.setItem("elite_sim_venc_chaves", e.target.value);
                    }}
                    className="w-full bg-[#0A192F] text-white text-xs rounded-lg px-3 py-1.5 border border-slate-600 focus:outline-none focus:border-[#C5A059] transition-colors"
                  />
                  <label className="block text-[9px] font-black uppercase text-slate-400 tracking-widest mt-2 mb-1">Valor Parcela Chaves</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1.5 text-[11px] text-slate-400 font-bold">R$</span>
                    <input
                      type="text"
                      placeholder={formatCurrency(parseCurrency(fields?.chaves) || 0)}
                      value={overrideValorChaves}
                      onChange={(e) => {
                        const formatted = formatCurrencyInput(e.target.value);
                        setOverrideValorChaves(formatted);
                      }}
                      className="w-full bg-[#0A192F] text-white font-bold text-xs rounded-lg pl-9 pr-3 py-1 border border-slate-600 focus:outline-none focus:border-[#C5A059] transition-colors font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Calculations & Results Metrics */}
              <div className="lg:col-span-8 space-y-4">
                {rendaCalculada === 0 ? (
                  <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center p-6 bg-[#112240] rounded-xl border border-dashed border-slate-700/80">
                    <span className="text-3xl mb-3">💸</span>
                    <span className="text-xs font-black uppercase tracking-wider text-[#C5A059]">Insira a renda mensal do cliente</span>
                    <p className="text-[11px] text-slate-400 max-w-sm mt-1.5">Informe a renda do cliente à esquerda para demonstrar as proporções reais de comprometimento das parcelas.</p>
                  </div>
                ) : (
                  <div className="space-y-5 bg-[#112240] p-5 rounded-xl border border-slate-700/60">
                    {/* Metric Renda em Destaque */}
                    <div className="flex items-center justify-between border-b border-slate-700/60 pb-3">
                      <div>
                        <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest block">Renda Declarada</span>
                        <span className="text-2xl font-extrabold text-[#C5A059] font-mono">{formatCurrency(rendaCalculada)}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest block mb-0.5">Status Geral</span>
                        <span className={`text-[10px] uppercase font-black px-3 py-1 rounded-full ${
                          instPct <= 30 ? "bg-emerald-500/10 text-emerald-400 border border-emerald-400/20" :
                          instPct <= 45 ? "bg-amber-500/10 text-amber-400 border border-amber-400/20" :
                          "bg-rose-500/10 text-rose-400 border border-rose-400/20"
                        }`}>
                          {instPct <= 30 ? "Margem Segura ✓" : instPct <= 45 ? "Atenção ⚠️" : "Alto Risco 🚨"}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-5">
                      {/* Item 1: Valor das Parcelas Padrão (Mensal) */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="text-slate-200">1. Parcelas Mensais da Construtora</span>
                          <span className="font-mono text-slate-100">{formatCurrency(instValueCalc)} / Mês</span>
                        </div>
                        {/* Progress Bar & Indicators */}
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                instPct <= 30 ? "bg-emerald-500" : instPct <= 45 ? "bg-amber-500" : "bg-rose-500"
                              }`}
                              style={{ width: `${Math.min(instPct, 100)}%` }}
                            />
                          </div>
                          <span className={`text-xs font-black min-w-[45px] text-right ${
                            instPct <= 30 ? "text-emerald-400" : instPct <= 45 ? "text-amber-400" : "text-rose-400"
                          }`}>
                            {instPct.toFixed(1)}%
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 flex justify-between">
                          <span>Impacto sobre a renda mensal recorrente.</span>
                          {instPct > 30 && <span className="text-amber-400 font-medium font-bold">Ideal compor renda familiar.</span>}
                        </div>
                      </div>

                      {/* Item 2: Intermediária Vencimento + Parcela */}
                      <div className="space-y-1.5 pt-4 border-t border-slate-700/60">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <div className="flex items-center gap-1.5">
                            <span className="text-slate-200">2. Mês com Intermediária</span>
                            {vencInterm && (
                              <span className="text-[9px] font-black text-[#C5A059] bg-[#C5A010]/20 px-1.5 py-0.5 rounded border border-[#C5A059]/20">Venc. {vencInterm}</span>
                            )}
                          </div>
                          <div className="text-right">
                            <span className="font-mono text-slate-100">{formatCurrency(intermTotalCalc)}</span>
                            <p className="text-[9px] text-slate-400 font-medium">({formatCurrency(intermValueCalc)} interm. + {formatCurrency(instValueCalc)} parc.)</p>
                          </div>
                        </div>
                        {/* Progress Bar & Indicators */}
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                intermPct <= 30 ? "bg-emerald-500" : intermPct <= 45 ? "bg-amber-500" : "bg-rose-500"
                              }`}
                              style={{ width: `${Math.min(intermPct, 100)}%` }}
                            />
                          </div>
                          <span className={`text-xs font-black min-w-[45px] text-right ${
                            intermPct <= 30 ? "text-emerald-400" : intermPct <= 45 ? "text-amber-400" : "text-rose-400"
                          }`}>
                            {intermPct.toFixed(1)}%
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400">
                          Impacto acumulado no mês de vencimento da parcela intermediária somada à parcela normal.
                        </p>
                      </div>

                      {/* Item 3: Parcela Chaves + Parcela */}
                      <div className="space-y-1.5 pt-4 border-t border-slate-700/60">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <div className="flex items-center gap-1.5">
                            <span className="text-slate-200">3. Mês da Parcela Chaves</span>
                            {vencChaves && (
                              <span className="text-[9px] font-black text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded border border-rose-500/20">Venc. {vencChaves}</span>
                            )}
                          </div>
                          <div className="text-right">
                            <span className="font-mono text-slate-100">{formatCurrency(chavesTotalCalc)}</span>
                            <p className="text-[9px] text-slate-400 font-medium">({formatCurrency(chavesValueCalc)} chaves + {formatCurrency(instValueCalc)} parc.)</p>
                          </div>
                        </div>
                        {/* Progress Bar & Indicators */}
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                chavesPct <= 30 ? "bg-emerald-500" : chavesPct <= 45 ? "bg-amber-500" : "bg-rose-500"
                              }`}
                              style={{ width: `${Math.min(chavesPct, 100)}%` }}
                            />
                          </div>
                          <span className={`text-xs font-black min-w-[45px] text-right ${
                            chavesPct <= 30 ? "text-emerald-400" : chavesPct <= 45 ? "text-amber-400" : "text-rose-400"
                          }`}>
                            {chavesPct.toFixed(1)}%
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400">
                          Impacto acumulado no mês da parcela das chaves de entrega somada à parcela normal.
                        </p>
                      </div>
                    </div>

                    {/* Info Disclaimer Alert */}
                    <div className="mt-3 p-3.5 rounded-lg bg-blue-500/10 text-slate-300 text-[11px] border border-blue-500/20 flex gap-2">
                      <span className="text-sm shrink-0">💡</span>
                      <div>
                        <span className="font-bold text-blue-300">Dica do Elite:</span> O comprometimento financeiro ideal em parcelas mensais imobiliárias é de até <span className="font-bold text-white">30% da renda familiar total</span> para garantir a segurança no fluxo de obras do cliente.
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}

// Sub-components
function Section({
  title,
  subtitle,
  children,
  headerExtra,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  headerExtra?: React.ReactNode;
}) {
  return (
    <div className="bg-card rounded-lg border border-primary/20 overflow-hidden shadow-md hover:shadow-lg transition-all duration-300">
      <div className="flex items-center justify-between px-4 py-3 elite-gradient border-b border-gold gap-2 flex-wrap">
        <h2 className="text-xs font-bold text-gold uppercase tracking-wider">{title}</h2>
        {headerExtra}
        {subtitle && <span className="text-[10px] text-white/80 font-bold uppercase tracking-wider">{subtitle}</span>}
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function Input({
  placeholder,
  value,
  onChange,
  onBlur,
  className,
}: {
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  className?: string;
}) {
  return (
    <input
      type="text"
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      className={`w-full px-3 py-2.5 border rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold bg-card ${className || "border-border"}`}
    />
  );
}

function CurrencyInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-primary mb-1">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2.5 border border-border rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold bg-card"
      />
    </div>
  );
}

function ResultField({
  label,
  value,
  highlight,
  success,
  large,
  className,
  extra,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  success?: boolean;
  large?: boolean;
  className?: string;
  extra?: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label className="block text-xs font-semibold text-primary mb-1">{label}</label>
      <div
        className={`px-3 py-2.5 rounded-md border-l-4 text-sm font-bold flex items-center justify-between gap-2
        ${highlight ? "bg-blue-50 border-l-gold text-primary" : ""}
        ${success ? "bg-green-50 border-l-success text-success" : ""}
        ${!highlight && !success ? "bg-muted border-l-gold/50 text-primary" : ""}
        ${large ? "text-lg" : ""}
      `}
      >
        <span>{value}</span>
        {extra && (
          <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded shrink-0">
            {extra}
          </span>
        )}
      </div>
    </div>
  );
}
