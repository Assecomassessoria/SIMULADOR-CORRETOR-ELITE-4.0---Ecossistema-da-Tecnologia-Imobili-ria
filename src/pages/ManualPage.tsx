import { useState } from "react";
import { ArrowLeft, Download, Printer, BookOpen, CheckCircle2, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import SystemLogo from "@/components/SystemLogo";
import {
  MANUAL_CHAPTERS,
  exportManualCompletoPdf,
} from "@/lib/manualPdfGenerator";

const ManualPage = () => {
  const navigate = useNavigate();
  const [downloading, setDownloading] = useState(false);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    toast.info("Gerando Manual Completo em PDF...");
    try {
      const result = await exportManualCompletoPdf();
      toast.success(`Manual Completo baixado com sucesso (${result.totalPages} páginas)!`);
    } catch {
      toast.error("Não foi possível gerar o PDF do manual. Tente novamente.");
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Barra superior de ações */}
      <header className="print:hidden sticky top-0 z-50 bg-[#08142b] text-white border-b-2 border-[#c8a146]/60 shadow-md">
        <div className="max-w-4xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#eed180] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar ao Simulador
          </button>

          <div className="hidden sm:flex items-center gap-2 ml-2 pl-3 border-l border-white/15">
            <SystemLogo className="w-7 h-7 object-cover rounded-md border border-[#c8a146]/50 flex-shrink-0" />
            <span className="text-xs font-bold uppercase tracking-wider text-[#eed180]">
              Manual Completo 4.0
            </span>
          </div>

          <div className="flex-1" />

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/20 text-xs font-semibold text-white/90 hover:bg-white/10 transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span className="hidden sm:inline">Imprimir</span>
          </button>

          <button
            type="button"
            disabled={downloading}
            onClick={() => void handleDownloadPdf()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#c8a146] text-[#08142b] text-xs font-extrabold uppercase tracking-wide hover:bg-[#dcb558] transition-colors disabled:opacity-60 shadow"
          >
            {downloading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            {downloading ? "Gerando PDF..." : "Baixar Manual Completo (PDF)"}
          </button>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 print:px-2 print:py-2 space-y-8">
        {/* Capa / Hero */}
        <section className="rounded-2xl bg-[#08142b] text-white p-6 sm:p-8 border-2 border-[#c8a146]/60 shadow-lg text-center space-y-4">
          <SystemLogo className="w-20 h-20 mx-auto object-cover rounded-2xl border-2 border-[#c8a146]/70 shadow-md bg-white/95 p-1" />
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#eed180]">
              Documentação Oficial do Usuário
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-wide">
              Manual Completo do Simulador
            </h1>
            <p className="text-sm sm:text-base font-semibold text-[#c8a146]">
              Simulador Corretor de Elite 4.0 — Venda Segura
            </p>
            <p className="text-xs text-slate-300">
              14 Capítulos · Atualizado em {new Date().toLocaleDateString("pt-BR")}
            </p>
          </div>

          <div className="print:hidden pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#c8a146] text-[#08142b] text-sm font-extrabold uppercase tracking-wide hover:bg-[#dcb558] transition-colors disabled:opacity-60 shadow-lg"
            >
              {downloading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              {downloading ? "Preparando PDF..." : "Baixar Manual Completo em PDF"}
            </button>
          </div>
        </section>

        {/* Sumário Interativo */}
        <section className="rounded-xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4 pb-2 border-b border-slate-200">
            <BookOpen className="w-5 h-5 text-[#c8a146]" />
            <h2 className="text-base font-extrabold uppercase tracking-wide text-[#08142b]">
              Sumário Completo (14 Capítulos)
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {MANUAL_CHAPTERS.map((chapter) => (
              <a
                key={chapter.number}
                href={`#capitulo-${chapter.number}`}
                className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200/80 hover:border-[#c8a146] hover:bg-amber-50/40 transition-colors no-underline"
              >
                <span className="w-7 h-7 rounded-md bg-[#08142b] text-[#eed180] text-xs font-bold flex items-center justify-center shrink-0">
                  {String(chapter.number).padStart(2, "0")}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#08142b] leading-snug">
                    {chapter.title}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {chapter.subtitle}
                  </div>
                </div>
              </a>
            ))}
          </div>
        </section>

        {/* Capítulos */}
        <div className="space-y-6">
          {MANUAL_CHAPTERS.map((chapter) => (
            <article
              key={chapter.number}
              id={`capitulo-${chapter.number}`}
              className="rounded-xl bg-white border border-slate-200 shadow-sm overflow-hidden scroll-mt-20"
            >
              <div className="bg-[#08142b] text-white px-5 py-4 border-l-4 border-[#c8a146]">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#eed180]">
                  Capítulo {String(chapter.number).padStart(2, "0")}
                </span>
                <h2 className="text-base sm:text-lg font-extrabold mt-0.5">{chapter.title}</h2>
                <p className="text-xs text-slate-300 mt-0.5">{chapter.subtitle}</p>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                <p className="text-sm text-slate-700 leading-relaxed">{chapter.intro}</p>

                {chapter.sections.map((section) => (
                  <div key={section.heading} className="space-y-3">
                    <h3 className="text-sm font-extrabold text-[#08142b] border-b border-[#c8a146]/40 pb-1">
                      {section.heading}
                    </h3>

                    {section.paragraphs?.map((p, idx) => (
                      <p key={idx} className="text-sm text-slate-700 leading-relaxed">
                        {p}
                      </p>
                    ))}

                    {section.bullets && (
                      <ul className="space-y-1.5">
                        {section.bullets.map((b, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-sm text-slate-700 leading-relaxed">
                            <CheckCircle2 className="w-4 h-4 text-[#c8a146] shrink-0 mt-0.5" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {section.steps && (
                      <ol className="space-y-2">
                        {section.steps.map((s, idx) => (
                          <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 leading-relaxed">
                            <span className="w-5 h-5 rounded bg-[#08142b] text-[#eed180] text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                              {idx + 1}
                            </span>
                            <span>{s}</span>
                          </li>
                        ))}
                      </ol>
                    )}

                    {section.table && (
                      <div className="overflow-x-auto rounded-lg border border-slate-200">
                        <table className="w-full text-xs text-left border-collapse">
                          <thead>
                            <tr className="bg-[#08142b] text-[#eed180]">
                              {section.table.headers.map((h) => (
                                <th key={h} className="px-3 py-2 font-bold uppercase tracking-wide">
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {section.table.rows.map((row, rIdx) => (
                              <tr key={rIdx} className={rIdx % 2 === 0 ? "bg-slate-50/70" : "bg-white"}>
                                {row.map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className={`px-3 py-2 align-top ${
                                      cIdx === 0 ? "font-bold text-[#08142b]" : "text-slate-700"
                                    }`}
                                  >
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {section.tip && (
                      <div className="rounded-lg border border-amber-300 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 leading-relaxed">
                        {section.tip}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>

        {/* Rodapé */}
        <footer className="pt-6 pb-8 border-t border-slate-200 text-center text-xs text-slate-500 space-y-1">
          <p>
            © Todos os direitos reservados — <strong>INFORMETEC - Tecnologia em Informações</strong> · CNPJ
            00.921.557/0001-65 | Apoio TI: <strong>Rodrigo Dias</strong>
          </p>
          <p>
            SIMULADOR CORRETOR DE ELITE 4.0 — Venda Segura · Lourenço Junior (CRECI/SP 237.626-F) · (11) 94677-0656
          </p>
        </footer>
      </main>
    </div>
  );
};

export default ManualPage;
