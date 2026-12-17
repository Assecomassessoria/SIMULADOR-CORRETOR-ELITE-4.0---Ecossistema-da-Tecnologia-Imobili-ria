import { useCallback, useEffect, useRef, useState } from "react";
import {
  MESES_CONFIG,
  clampDiarioDay,
  getDiarioDayData,
  getDiarioField,
  getDiarioMesForDay,
  saveDiarioField,
} from "@/lib/diarioCorretorData";

export const DIARIO_CORRETOR_LOGO_SRC = "/assets/aistudio/image_be583231__1__f1828157.jpg";

type DiarioView = "cover" | "howto" | "months" | "review" | `day-${number}`;

interface DiarioCorretorTabProps {
  onBackToSimulacao?: () => void;
}

export default function DiarioCorretorTab(_props: DiarioCorretorTabProps) {
  const [currentView, setCurrentView] = useState<DiarioView>("cover");
  const [dayInputText, setDayInputText] = useState<string>("");
  const [showSaveBadge, setShowSaveBadge] = useState<boolean>(false);

  // Day-specific interactive fields
  const [dayNote, setDayNote] = useState<string>("");
  const [dayClient, setDayClient] = useState<string>("");
  const [dayNext, setDayNext] = useState<string>("");

  // Review interactive fields
  const [reviewLearned, setReviewLearned] = useState<string>("");
  const [reviewThanks, setReviewThanks] = useState<string>("");
  const [reviewSign, setReviewSign] = useState<string>("");
  const [reviewDate, setReviewDate] = useState<string>("");

  const badgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const topAnchorRef = useRef<HTMLDivElement | null>(null);

  const activeDayNumber = currentView.startsWith("day-")
    ? clampDiarioDay(currentView.replace("day-", ""))
    : null;

  const selectValue = (() => {
    if (activeDayNumber !== null) {
      const mes = getDiarioMesForDay(activeDayNumber);
      return `day-${mes.inicio}`;
    }
    return currentView;
  })();

  const triggerSaveBadge = useCallback(() => {
    setShowSaveBadge(true);
    if (badgeTimerRef.current) {
      clearTimeout(badgeTimerRef.current);
    }
    badgeTimerRef.current = setTimeout(() => {
      setShowSaveBadge(false);
    }, 1600);
  }, []);

  useEffect(() => {
    return () => {
      if (badgeTimerRef.current) {
        clearTimeout(badgeTimerRef.current);
      }
    };
  }, []);

  // Load persisted notes whenever switching day or entering review
  useEffect(() => {
    if (activeDayNumber !== null) {
      setDayNote(getDiarioField(`day_${activeDayNumber}_note`));
      setDayClient(getDiarioField(`day_${activeDayNumber}_client`));
      setDayNext(getDiarioField(`day_${activeDayNumber}_next`));
    } else if (currentView === "review") {
      setReviewLearned(getDiarioField("review_learned"));
      setReviewThanks(getDiarioField("review_thanks"));
      setReviewSign(getDiarioField("review_sign"));
      setReviewDate(getDiarioField("review_date"));
    }
  }, [activeDayNumber, currentView]);

  const navigate = useCallback((view: DiarioView, syncInput = true) => {
    setCurrentView(view);
    if (syncInput) {
      if (view.startsWith("day-")) {
        setDayInputText(String(clampDiarioDay(view.replace("day-", ""))));
      } else {
        setDayInputText("");
      }
    }
    if (topAnchorRef.current) {
      topAnchorRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const handleSelectNavigation = (val: string) => {
    if (val === "cover" || val === "howto" || val === "months" || val === "review") {
      navigate(val);
      return;
    }
    if (val.startsWith("day-")) {
      const day = clampDiarioDay(val.replace("day-", ""));
      navigate(`day-${day}`);
    }
  };

  const goToDay = useCallback(
    (val: number | string) => {
      const day = clampDiarioDay(val);
      navigate(`day-${day}`);
    },
    [navigate]
  );

  const handleDayInputChange = (raw: string) => {
    setDayInputText(raw);
    const trimmed = raw.trim();
    if (!trimmed) return;
    const parsed = parseInt(trimmed, 10);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 365) {
      navigate(`day-${parsed}`, false);
    }
  };

  const commitDayInput = () => {
    if (!dayInputText.trim()) return;
    goToDay(dayInputText);
  };

  const prevPage = () => {
    if (currentView === "cover") return;
    if (currentView === "howto") return navigate("cover");
    if (currentView === "months") return navigate("howto");
    if (currentView === "review") return navigate("day-365");
    if (activeDayNumber !== null) {
      if (activeDayNumber <= 1) return navigate("months");
      return navigate(`day-${activeDayNumber - 1}`);
    }
  };

  const nextPage = () => {
    if (currentView === "cover") return navigate("howto");
    if (currentView === "howto") return navigate("months");
    if (currentView === "months") return navigate("day-1");
    if (currentView === "review") return;
    if (activeDayNumber !== null) {
      if (activeDayNumber >= 365) return navigate("review");
      return navigate(`day-${activeDayNumber + 1}`);
    }
  };

  const handleFieldSave = (key: string, value: string, setter: (v: string) => void) => {
    setter(value);
    saveDiarioField(key, value);
    triggerSaveBadge();
  };

  const dayData = activeDayNumber !== null ? getDiarioDayData(activeDayNumber) : null;

  return (
    <div
      ref={topAnchorRef}
      className="diario-sans diario-print-root bg-[#f4f5f7] text-[#1f2937] leading-[1.6] rounded-xl overflow-hidden shadow-sm pb-8 print:bg-white print:rounded-none print:shadow-none print:pb-0"
    >
      {/* Barra de Navegação Superior */}
      <header className="bg-[#0e223d] text-white px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_4px_12px_rgba(0,0,0,0.15)] border-b-2 border-[#c89d3c] print:hidden">
        <div className="flex items-center gap-3">
          <img
            src={DIARIO_CORRETOR_LOGO_SRC}
            alt="Diário do Corretor de Alta Performance"
            className="w-10 h-10 rounded-lg object-cover border border-[#c89d3c]/70 shrink-0 shadow"
          />
          <div className="flex flex-col">
            <span className="text-[11px] tracking-[2px] text-[#c89d3c] font-bold uppercase leading-tight">
              Simulador Corretor Elite 4.0
            </span>
            <strong className="diario-serif text-[15px] sm:text-[16px] font-bold text-white leading-snug">
              Diário do Corretor de Alta Performance
            </strong>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Selecionar seção ou mês do diário"
            value={selectValue}
            onChange={(e) => handleSelectNavigation(e.target.value)}
            className="px-3 py-2 rounded-[6px] border border-white/20 bg-[#17345c] text-white diario-sans text-[13px] outline-none focus:border-[#c89d3c] max-w-full"
          >
            <option value="cover">Capa</option>
            <option value="howto">Como Usar</option>
            <option value="months">Os 12 Meses</option>
            <optgroup label="Meses (Dias 1 a 365)">
              {MESES_CONFIG.map((mes) => (
                <option key={mes.nome} value={`day-${mes.inicio}`}>
                  {mes.nome} - {mes.tema}
                </option>
              ))}
            </optgroup>
            <option value="review">Revisão do Ano &amp; Compromisso</option>
          </select>

          <input
            type="number"
            aria-label="Ir para o dia (1 a 365)"
            min={1}
            max={365}
            placeholder="Dia (1-365)"
            value={dayInputText}
            onChange={(e) => handleDayInputChange(e.target.value)}
            onBlur={commitDayInput}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                commitDayInput();
              }
            }}
            className="w-[105px] px-3 py-2 rounded-[6px] border border-white/20 bg-[#17345c] text-white placeholder:text-white/60 diario-sans text-[13px] outline-none focus:border-[#c89d3c]"
          />

          <button
            type="button"
            onClick={prevPage}
            disabled={currentView === "cover"}
            className="px-3 py-2 rounded-[6px] border border-white/20 bg-white/15 text-white diario-sans text-[13px] font-bold cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            ◀ Anterior
          </button>

          <button
            type="button"
            onClick={nextPage}
            disabled={currentView === "review"}
            className="px-3 py-2 rounded-[6px] border border-white/20 bg-white/15 text-white diario-sans text-[13px] font-bold cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            Próximo ▶
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-2 rounded-[6px] border-none bg-[#c89d3c] text-[#0e223d] diario-sans text-[13px] font-bold cursor-pointer transition-opacity hover:opacity-90"
          >
            🖨️ Imprimir / PDF
          </button>
        </div>
      </header>

      {/* Container Principal (Formato Página A4) */}
      <div className="max-w-[820px] mx-auto my-7 px-4 print:m-0 print:max-w-full print:p-0">
        {currentView === "cover" && (
          <section className="bg-[#0e223d] text-white text-center rounded-[8px] shadow-[0_10px_30px_rgba(0,0,0,0.08)] px-5 py-7 sm:px-[56px] sm:py-[48px] min-h-[82vh] flex flex-col justify-center items-center print:shadow-none print:p-6 print:min-h-0">
            <div className="text-[#c89d3c] tracking-[3px] text-[13px] font-semibold uppercase mb-[18px]">
              Simulador Corretor Elite 4.0
            </div>
            <h1 className="diario-serif text-[28px] sm:text-[40px] leading-[1.25] font-bold mb-[24px] text-white">
              Diário do Corretor de
              <br />
              Alta Performance
            </h1>
            <div className="w-[80px] h-[4px] bg-[#c89d3c] mx-auto mb-[28px]" />
            <p className="text-[17px] text-[#e5e7eb] max-w-[540px] mx-auto mb-[32px]">
              365 dias para corretores, imobiliárias e construtoras que fecham com verdade, processo e presença.
            </p>
            <div className="border border-[#c89d3c] px-6 py-5 sm:px-8 sm:py-6 max-w-[600px] mx-auto mb-[36px] bg-white/[0.03]">
              <h4 className="text-white font-bold mb-2 text-[15px]">
                Bônus da renovação do plano anual
              </h4>
              <p className="text-[14px] text-[#d1d5db]">
                Um princípio, uma reflexão e uma ação prática por dia — ligados à rotina comercial e à plataforma completa: CRM, simulação, proposta no WhatsApp e em PDF, documentos Caixa, fechamento e pós-venda.
              </p>
            </div>
            <p className="text-[15px] text-[#e5e7eb] max-w-[540px] mx-auto mb-[12px]">
              Foco no fechamento e na entrega.
              <br />
              A simulação rápida é o meio; a confiança é o caminho.
            </p>
            <button
              type="button"
              onClick={() => navigate("howto")}
              className="mt-[10px] px-7 py-3 rounded-[6px] border-none bg-[#c89d3c] text-[#0e223d] diario-sans text-[15px] font-bold cursor-pointer transition-opacity hover:opacity-90 print:hidden"
            >
              Começar a Jornada
            </button>
            <div className="text-[13px] text-[#c89d3c] mt-[24px]">
              Diário do Corretor de Alta Performance • 365 Dias
            </div>
          </section>
        )}

        {currentView === "howto" && (
          <section className="bg-white rounded-[8px] shadow-[0_10px_30px_rgba(0,0,0,0.08)] px-5 py-7 sm:px-[56px] sm:py-[48px] min-h-[82vh] flex flex-col justify-between print:shadow-none print:p-5 print:min-h-0">
            <div>
              <div className="flex justify-between items-end border-b-2 border-[#c89d3c] pb-[14px] mb-[28px] gap-4">
                <div className="diario-serif text-[28px] sm:text-[32px] font-bold text-[#0e223d] leading-tight">
                  Como <span className="text-[#c89d3c]">usar</span>
                </div>
                <div className="text-right text-[13px] text-[#6b7280]">Guia de Uso</div>
              </div>

              <p className="text-[15.5px] text-[#374151] mb-[18px]">
                Reserve de cinco a dez minutos no início do dia, antes do plantão e antes das redes sociais. Leia o princípio, medite na reflexão, execute a ação prática e escreva nas linhas o que você fez, o que aprendeu e qual cliente foi alcançado.
              </p>
              <p className="text-[15.5px] text-[#374151] mb-[18px]">
                Cada mês tem um tema que acompanha o ciclo real da venda: fundamentos, disciplina, prospecção, qualificação, simulação, proposta, documentos, objeções, fechamento, pós-venda, gestão e gratidão. Você pode começar em 1º de janeiro ou no dia em que receber o material — o importante é não pular dias: constância acima de intensidade.
              </p>

              <div className="bg-[#f5efe0] border-l-[5px] border-[#c89d3c] px-[22px] py-[18px] rounded-r-[6px] mb-[28px] font-medium text-[#0e223d]">
                <strong>Regra de ouro, repetida o ano inteiro:</strong> nunca prometa aprovação de financiamento. Diga{" "}
                <em>enquadrado na simulação, sujeito à análise do banco</em>, confirme as exigências vigentes de documentos e prometa apenas o que depende de você: clareza, processo e acompanhamento.
              </div>

              <div className="text-[11px] font-bold tracking-[2px] text-[#c89d3c] uppercase mb-[6px] mt-6">
                Ritual de 10 Minutos
              </div>
              <ol className="list-decimal ml-5 mt-3 text-[#0e223d] space-y-1.5">
                <li>Leia o princípio em voz alta.</li>
                <li>Reflita e responda à pergunta de exame.</li>
                <li>Execute a ação prática na plataforma ou com um cliente real.</li>
                <li>Repita a frase do dia antes da primeira conversa.</li>
                <li>Anote resultado, nome do cliente e próximo passo.</li>
              </ol>

              <p className="text-[13px] text-[#6b7280] mt-6">
                Datas em ano comum (365 dias). Em ano bissexto, repita o Dia 365 ou use-o como dia de revisão em 29 de fevereiro.
              </p>
            </div>

            <div className="flex flex-wrap justify-between gap-2 border-t border-[#e5e7eb] pt-3 mt-8 text-[11px] text-[#6b7280]">
              <span>Diário do Corretor de Alta Performance</span>
              <span>Simulador Corretor Elite 4.0 • Como Usar</span>
            </div>
          </section>
        )}

        {currentView === "months" && (
          <section className="bg-white rounded-[8px] shadow-[0_10px_30px_rgba(0,0,0,0.08)] px-5 py-7 sm:px-[56px] sm:py-[48px] min-h-[82vh] flex flex-col justify-between print:shadow-none print:p-5 print:min-h-0">
            <div>
              <div className="flex justify-between items-end border-b-2 border-[#c89d3c] pb-[14px] mb-[28px] gap-4">
                <div className="diario-serif text-[26px] sm:text-[32px] font-bold text-[#0e223d] leading-tight">
                  Os <span className="text-[#c89d3c]">12 meses</span> do ano
                </div>
                <div className="text-right text-[13px] text-[#6b7280]">Índice Anual</div>
              </div>

              <p className="text-[14px] text-[#6b7280] mb-[18px]">
                Clique em qualquer mês para ir diretamente ao primeiro dia correspondente.
              </p>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse mt-4">
                  <tbody>
                    {MESES_CONFIG.map((m) => (
                      <tr
                        key={m.nome}
                        onClick={() => goToDay(m.inicio)}
                        className="hover:bg-[#f5efe0] transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-2 border-b border-[#e5d3a7] align-top text-[#c89d3c] font-bold w-[110px] sm:w-[130px]">
                          {m.nome}
                        </td>
                        <td className="py-3 px-2 border-b border-[#e5d3a7] align-top">
                          <strong className="text-[#0e223d]">{m.tema}</strong>
                          <br />
                          <span className="text-[13px] text-[#6b7280]">{m.sub}</span>
                        </td>
                        <td className="py-3 px-2 border-b border-[#e5d3a7] align-top text-right text-[12px] text-[#6b7280] whitespace-nowrap">
                          Dias {m.inicio}–{m.fim}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-2 border-t border-[#e5e7eb] pt-3 mt-8 text-[11px] text-[#6b7280]">
              <span>Diário do Corretor de Alta Performance</span>
              <span>Simulador Corretor Elite 4.0 • Os 12 Meses</span>
            </div>
          </section>
        )}

        {dayData && (
          <section className="bg-white rounded-[8px] shadow-[0_10px_30px_rgba(0,0,0,0.08)] px-5 py-7 sm:px-[56px] sm:py-[48px] min-h-[82vh] flex flex-col justify-between print:shadow-none print:p-5 print:min-h-0">
            <div>
              <div className="flex justify-between items-end border-b-2 border-[#c89d3c] pb-[14px] mb-[28px] gap-4">
                <div className="diario-serif text-[28px] sm:text-[32px] font-bold text-[#0e223d] leading-tight">
                  Dia <span className="text-[#c89d3c]">{dayData.day}</span>
                </div>
                <div className="text-right text-[13px] text-[#6b7280]">
                  <strong className="text-[#1f2937]">
                    {dayData.dayOfMonth} de {dayData.mes.nome.toLowerCase()}
                  </strong>
                  <br />
                  {dayData.mes.tema}
                </div>
              </div>

              <div className="text-[11px] font-bold tracking-[2px] text-[#c89d3c] uppercase mb-[6px]">
                Princípio do Dia
              </div>
              <h2 className="diario-serif text-[22px] sm:text-[24px] font-bold text-[#0e223d] mb-[24px]">
                {dayData.principio}
              </h2>

              <div className="text-[11px] font-bold tracking-[2px] text-[#c89d3c] uppercase mb-[6px]">
                Reflexão
              </div>
              <p className="text-[15.5px] text-[#374151] mb-[18px]">{dayData.reflexao}</p>
              <p className="text-[15px] text-[#0e223d] mb-[26px]">
                <strong>Pergunta de exame:</strong> {dayData.pergunta}
              </p>

              <div className="text-[11px] font-bold tracking-[2px] text-[#c89d3c] uppercase mb-[6px]">
                Ação Prática de Hoje
              </div>
              <div className="bg-[#f5efe0] border-l-[5px] border-[#c89d3c] px-[22px] py-[18px] rounded-r-[6px] mb-[28px] font-medium text-[#0e223d]">
                {dayData.acao}
              </div>

              <div className="diario-serif italic text-center text-[17px] text-[#0e223d] mt-6 mb-8">
                &ldquo;{dayData.frase}&rdquo;
              </div>

              <div className="text-[11px] font-bold tracking-[2px] text-[#c89d3c] uppercase mb-[6px]">
                Minha Anotação
              </div>
              <div>
                <textarea
                  aria-label="Minha Anotação"
                  placeholder="Escreva aqui o que você fez, o que aprendeu e como aplicou este princípio hoje..."
                  value={dayNote}
                  onChange={(e) =>
                    handleFieldSave(`day_${dayData.day}_note`, e.target.value, setDayNote)
                  }
                  className="diario-ruled-textarea w-full h-[165px] border-none bg-transparent text-[14px] text-[#0e223d] placeholder:text-[#9ca3af] resize-y outline-none px-1"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-6 text-[13px] text-[#6b7280]">
                <div className="flex flex-col gap-1">
                  <label htmlFor={`diario-client-${dayData.day}`}>Cliente alcançado hoje:</label>
                  <input
                    id={`diario-client-${dayData.day}`}
                    type="text"
                    value={dayClient}
                    onChange={(e) =>
                      handleFieldSave(`day_${dayData.day}_client`, e.target.value, setDayClient)
                    }
                    className="border-0 border-b border-[#9ca3af] focus:border-[#c89d3c] px-1 py-1.5 text-[14px] text-[#0e223d] bg-transparent outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor={`diario-next-${dayData.day}`}>Próximo passo e data:</label>
                  <input
                    id={`diario-next-${dayData.day}`}
                    type="text"
                    value={dayNext}
                    onChange={(e) =>
                      handleFieldSave(`day_${dayData.day}_next`, e.target.value, setDayNext)
                    }
                    className="border-0 border-b border-[#9ca3af] focus:border-[#c89d3c] px-1 py-1.5 text-[14px] text-[#0e223d] bg-transparent outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-2 border-t border-[#e5e7eb] pt-3 mt-8 text-[11px] text-[#6b7280]">
              <span>Diário do Corretor de Alta Performance</span>
              <span>Simulador Corretor Elite 4.0 • Dia {dayData.day}/365</span>
            </div>
          </section>
        )}

        {currentView === "review" && (
          <section className="bg-white rounded-[8px] shadow-[0_10px_30px_rgba(0,0,0,0.08)] px-5 py-7 sm:px-[56px] sm:py-[48px] min-h-[82vh] flex flex-col justify-between print:shadow-none print:p-5 print:min-h-0">
            <div>
              <div className="flex justify-between items-end border-b-2 border-[#c89d3c] pb-[14px] mb-[28px] gap-4">
                <div className="diario-serif text-[26px] sm:text-[32px] font-bold text-[#0e223d] leading-tight">
                  Revisão do ano e <span className="text-[#c89d3c]">compromisso</span>
                </div>
                <div className="text-right text-[13px] text-[#6b7280]">Encerramento</div>
              </div>

              <p className="text-[15.5px] text-[#374151] mb-[18px]">
                Você chegou ao fim dos 365 dias. Antes de virar a página para o próximo ano, responda com verdade — de preferência relendo suas anotações mês a mês.
              </p>

              <div className="text-[11px] font-bold tracking-[2px] text-[#c89d3c] uppercase mb-[6px] mt-5">
                O que o ano me ensinou
              </div>
              <div>
                <textarea
                  aria-label="O que o ano me ensinou"
                  placeholder="Anote as principais lições do ano..."
                  value={reviewLearned}
                  onChange={(e) =>
                    handleFieldSave("review_learned", e.target.value, setReviewLearned)
                  }
                  className="diario-ruled-textarea w-full h-[130px] border-none bg-transparent text-[14px] text-[#0e223d] placeholder:text-[#9ca3af] resize-y outline-none px-1"
                />
              </div>

              <div className="text-[11px] font-bold tracking-[2px] text-[#c89d3c] uppercase mb-[6px] mt-5">
                Clientes e parceiros a agradecer
              </div>
              <div>
                <textarea
                  aria-label="Clientes e parceiros a agradecer"
                  placeholder="Liste nomes de clientes, parceiros e familiares..."
                  value={reviewThanks}
                  onChange={(e) =>
                    handleFieldSave("review_thanks", e.target.value, setReviewThanks)
                  }
                  className="diario-ruled-textarea w-full h-[130px] border-none bg-transparent text-[14px] text-[#0e223d] placeholder:text-[#9ca3af] resize-y outline-none px-1"
                />
              </div>

              <div className="text-[11px] font-bold tracking-[2px] text-[#c89d3c] uppercase mb-[6px] mt-6">
                Meu compromisso para o próximo ano
              </div>
              <div className="bg-[#f5efe0] border-l-[5px] border-[#c89d3c] px-[22px] py-[18px] rounded-r-[6px] mb-[28px] font-medium text-[#0e223d]">
                Eu me comprometo a manter princípio, processo e presença: prospecção diária, qualificação com escuta, simulação personalizada, proposta entregue no WhatsApp e em PDF, pasta de documentos completa, fechamento sereno e pós-venda que gera indicação — sem nunca prometer aprovação que depende do banco.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-6 text-[13px] text-[#6b7280]">
                <div className="flex flex-col gap-1">
                  <label htmlFor="diario-review-sign">Assinatura:</label>
                  <input
                    id="diario-review-sign"
                    type="text"
                    value={reviewSign}
                    onChange={(e) =>
                      handleFieldSave("review_sign", e.target.value, setReviewSign)
                    }
                    className="border-0 border-b border-[#9ca3af] focus:border-[#c89d3c] px-1 py-1.5 text-[14px] text-[#0e223d] bg-transparent outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="diario-review-date">Data:</label>
                  <input
                    id="diario-review-date"
                    type="text"
                    placeholder="__/__/____"
                    value={reviewDate}
                    onChange={(e) =>
                      handleFieldSave("review_date", e.target.value, setReviewDate)
                    }
                    className="border-0 border-b border-[#9ca3af] focus:border-[#c89d3c] px-1 py-1.5 text-[14px] text-[#0e223d] bg-transparent outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-2 border-t border-[#e5e7eb] pt-3 mt-8 text-[11px] text-[#6b7280]">
              <span>Diário do Corretor de Alta Performance – 365 dias</span>
              <span>Bônus da renovação do plano anual • Simulador Corretor Elite 4.0</span>
            </div>
          </section>
        )}
      </div>

      {/* Badge flutuante de salvamento */}
      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-20 sm:bottom-5 right-5 z-50 bg-[#0e223d] text-[#c89d3c] px-4 py-2 rounded-full text-[12px] font-semibold shadow-[0_4px_10px_rgba(0,0,0,0.2)] transition-opacity duration-300 pointer-events-none print:hidden ${
          showSaveBadge ? "opacity-100" : "opacity-0"
        }`}
      >
        ✓ Anotação salva
      </div>
    </div>
  );
}
