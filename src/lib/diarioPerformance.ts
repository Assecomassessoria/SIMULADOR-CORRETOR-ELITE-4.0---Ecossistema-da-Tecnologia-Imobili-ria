import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import jsPDF from "jspdf";
import { db, handleFirestoreError, OperationType } from "@/lib/firebase";

export const DIARIO_COLLECTION = "diario_alta_performance";
export const DIARIO_STORAGE_KEY = "elite_diario_alta_performance_v1";
export const DIARIO_THUMBNAIL_SRC = "/assets/aistudio/image_be583231__1__f1828157.jpg";

// Verbatim limits synchronized with firebase-blueprint.json & firestore.rules
export const DIARIO_LIMITS = {
  idMax: 128,
  counterMin: 0,
  counterMax: 9999,
  checklistJsonMax: 8000,
  prioridadesJsonMax: 2000,
  reflectionMax: 1500,
} as const;

export type DiarioEnergia = "baixo" | "moderado" | "alto" | "maximo";
export type DiarioBloco = "manha" | "campo" | "fechamento";

export type DiarioMetricKey =
  | "prospeccoes"
  | "followups"
  | "simulacoes"
  | "visitas"
  | "propostas"
  | "captacoes";

export type DiarioMetaKey =
  | "metaProspeccoes"
  | "metaFollowups"
  | "metaSimulacoes"
  | "metaVisitas"
  | "metaPropostas"
  | "metaCaptacoes";

export interface DiarioChecklistItem {
  id: string;
  bloco: DiarioBloco;
  texto: string;
  concluido: boolean;
  custom?: boolean;
}

export interface DiarioPrioridade {
  id: string;
  texto: string;
  concluido: boolean;
}

export interface DiarioEntry {
  data: string; // YYYY-MM-DD
  energia: DiarioEnergia;
  prospeccoes: number;
  metaProspeccoes: number;
  followups: number;
  metaFollowups: number;
  simulacoes: number;
  metaSimulacoes: number;
  visitas: number;
  metaVisitas: number;
  propostas: number;
  metaPropostas: number;
  captacoes: number;
  metaCaptacoes: number;
  checklist: DiarioChecklistItem[];
  prioridades: DiarioPrioridade[];
  vitorias: string;
  desafios: string;
  acaoAmanha: string;
  updatedAtMs: number;
  syncedToCloud?: boolean;
}

export interface DiarioMetricDescriptor {
  key: DiarioMetricKey;
  metaKey: DiarioMetaKey;
  label: string;
  shortLabel: string;
  hint: string;
  defaultMeta: number;
}

export const DIARIO_METRICS: DiarioMetricDescriptor[] = [
  {
    key: "prospeccoes",
    metaKey: "metaProspeccoes",
    label: "Prospecções Ativas",
    shortLabel: "Prospecções",
    hint: "Novos contatos, ligações ou mensagens",
    defaultMeta: 20,
  },
  {
    key: "followups",
    metaKey: "metaFollowups",
    label: "Follow-ups de Leads",
    shortLabel: "Follow-ups",
    hint: "Retornos em clientes da carteira",
    defaultMeta: 30,
  },
  {
    key: "simulacoes",
    metaKey: "metaSimulacoes",
    label: "Simulações Enviadas",
    shortLabel: "Simulações",
    hint: "Cenários Caixa / Pró-Soluto gerados",
    defaultMeta: 5,
  },
  {
    key: "visitas",
    metaKey: "metaVisitas",
    label: "Visitas / Reuniões",
    shortLabel: "Visitas",
    hint: "Plantões, decorados ou videochamadas",
    defaultMeta: 2,
  },
  {
    key: "propostas",
    metaKey: "metaPropostas",
    label: "Propostas / Fechamentos",
    shortLabel: "Propostas",
    hint: "Propostas formais ou pastas montadas",
    defaultMeta: 2,
  },
  {
    key: "captacoes",
    metaKey: "metaCaptacoes",
    label: "Captações / Indicações",
    shortLabel: "Captações",
    hint: "Novos imóveis ou indicações qualificadas",
    defaultMeta: 3,
  },
];

export const DIARIO_ENERGIA_OPTIONS: { value: DiarioEnergia; label: string; description: string }[] = [
  { value: "baixo", label: "Baixo", description: "Ritmo lento" },
  { value: "moderado", label: "Moderado", description: "Ritmo estável" },
  { value: "alto", label: "Alto", description: "Foco forte" },
  { value: "maximo", label: "Máximo", description: "Alta performance" },
];

export const DIARIO_BLOCO_LABELS: Record<DiarioBloco, { title: string; subtitle: string }> = {
  manha: { title: "Bloco Manhã — Preparação & Prospecção", subtitle: "Comece gerando pipeline antes de abrir distrações" },
  campo: { title: "Bloco Campo — Negociação & Visitas", subtitle: "Transforme atendimento em simulação e visita" },
  fechamento: { title: "Bloco Fechamento — CRM & Próximo Dia", subtitle: "Deixe o funil limpo e amanhã planejado" },
};

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const VALID_ENERGIAS = new Set<DiarioEnergia>(["baixo", "moderado", "alto", "maximo"]);
const VALID_BLOCOS = new Set<DiarioBloco>(["manha", "campo", "fechamento"]);

export function getTodayIsoDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const base = isValidIsoDate(isoDate) ? isoDate : getTodayIsoDate();
  const [y, m, d] = base.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dt.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatIsoDatePtBr(isoDate: string): string {
  if (!isValidIsoDate(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

export function formatIsoDateLongPtBr(isoDate: string): string {
  if (!isValidIsoDate(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const formatted = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(dt);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function clampCounter(value: unknown, fallback = 0): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(DIARIO_LIMITS.counterMin, Math.min(DIARIO_LIMITS.counterMax, Math.round(parsed)));
}

export function createDefaultChecklist(): DiarioChecklistItem[] {
  return [
    {
      id: "m1",
      bloco: "manha",
      texto: "Revisar metas do mês, agenda do dia e leads quentes no CRM",
      concluido: false,
    },
    {
      id: "m2",
      bloco: "manha",
      texto: "Executar bloco focado de prospecção ativa (ligações e WhatsApp)",
      concluido: false,
    },
    {
      id: "m3",
      bloco: "manha",
      texto: "Publicar conteúdo estratégico ou oportunidade de imóvel",
      concluido: false,
    },
    {
      id: "c1",
      bloco: "campo",
      texto: "Enviar simulações técnicas personalizadas (Caixa + Pró-Soluto)",
      concluido: false,
    },
    {
      id: "c2",
      bloco: "campo",
      texto: "Fazer follow-up estruturado em propostas e negociações abertas",
      concluido: false,
    },
    {
      id: "c3",
      bloco: "campo",
      texto: "Conduzir atendimentos, visitas presenciais ou reuniões de fechamento",
      concluido: false,
    },
    {
      id: "f1",
      bloco: "fechamento",
      texto: "Atualizar estágios do funil no CRM e registrar objeções",
      concluido: false,
    },
    {
      id: "f2",
      bloco: "fechamento",
      texto: "Conferir pendências de documentação e aprovações de crédito",
      concluido: false,
    },
    {
      id: "f3",
      bloco: "fechamento",
      texto: "Definir as 3 prioridades inegociáveis de amanhã",
      concluido: false,
    },
  ];
}

export function createDefaultPrioridades(): DiarioPrioridade[] {
  return [
    { id: "p1", texto: "", concluido: false },
    { id: "p2", texto: "", concluido: false },
    { id: "p3", texto: "", concluido: false },
  ];
}

export function createDefaultDiarioEntry(isoDate: string = getTodayIsoDate()): DiarioEntry {
  const safeDate = isValidIsoDate(isoDate) ? isoDate : getTodayIsoDate();
  return {
    data: safeDate,
    energia: "alto",
    prospeccoes: 0,
    metaProspeccoes: 20,
    followups: 0,
    metaFollowups: 30,
    simulacoes: 0,
    metaSimulacoes: 5,
    visitas: 0,
    metaVisitas: 2,
    propostas: 0,
    metaPropostas: 2,
    captacoes: 0,
    metaCaptacoes: 3,
    checklist: createDefaultChecklist(),
    prioridades: createDefaultPrioridades(),
    vitorias: "",
    desafios: "",
    acaoAmanha: "",
    updatedAtMs: Date.now(),
    syncedToCloud: false,
  };
}

function sanitizeChecklist(raw: unknown): DiarioChecklistItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return createDefaultChecklist();
  }
  const items: DiarioChecklistItem[] = [];
  for (let i = 0; i < Math.min(raw.length, 30); i++) {
    const item = raw[i] as Partial<DiarioChecklistItem> | null;
    if (!item || typeof item.texto !== "string") continue;
    const texto = item.texto.trim().slice(0, 180);
    if (!texto) continue;
    const bloco: DiarioBloco = item.bloco && VALID_BLOCOS.has(item.bloco) ? item.bloco : "manha";
    const id = typeof item.id === "string" && item.id.trim() ? item.id.trim().slice(0, 40) : `item_${i + 1}`;
    items.push({
      id,
      bloco,
      texto,
      concluido: Boolean(item.concluido),
      ...(item.custom ? { custom: true } : {}),
    });
  }
  return items.length > 0 ? items : createDefaultChecklist();
}

function sanitizePrioridades(raw: unknown): DiarioPrioridade[] {
  const defaults = createDefaultPrioridades();
  if (!Array.isArray(raw)) return defaults;
  return defaults.map((slot, index) => {
    const candidate = raw[index] as Partial<DiarioPrioridade> | undefined;
    if (!candidate) return slot;
    return {
      id: typeof candidate.id === "string" && candidate.id.trim() ? candidate.id.trim().slice(0, 24) : slot.id,
      texto: typeof candidate.texto === "string" ? candidate.texto.slice(0, 220) : "",
      concluido: Boolean(candidate.concluido),
    };
  });
}

export function sanitizeDiarioEntry(
  raw: Partial<DiarioEntry> | null | undefined,
  fallbackDate: string = getTodayIsoDate(),
): DiarioEntry {
  const base = createDefaultDiarioEntry(raw?.data && isValidIsoDate(raw.data) ? raw.data : fallbackDate);
  if (!raw) return base;

  const energia: DiarioEnergia = raw.energia && VALID_ENERGIAS.has(raw.energia) ? raw.energia : base.energia;
  return {
    data: base.data,
    energia,
    prospeccoes: clampCounter(raw.prospeccoes, base.prospeccoes),
    metaProspeccoes: clampCounter(raw.metaProspeccoes, base.metaProspeccoes),
    followups: clampCounter(raw.followups, base.followups),
    metaFollowups: clampCounter(raw.metaFollowups, base.metaFollowups),
    simulacoes: clampCounter(raw.simulacoes, base.simulacoes),
    metaSimulacoes: clampCounter(raw.metaSimulacoes, base.metaSimulacoes),
    visitas: clampCounter(raw.visitas, base.visitas),
    metaVisitas: clampCounter(raw.metaVisitas, base.metaVisitas),
    propostas: clampCounter(raw.propostas, base.propostas),
    metaPropostas: clampCounter(raw.metaPropostas, base.metaPropostas),
    captacoes: clampCounter(raw.captacoes, base.captacoes),
    metaCaptacoes: clampCounter(raw.metaCaptacoes, base.metaCaptacoes),
    checklist: sanitizeChecklist(raw.checklist),
    prioridades: sanitizePrioridades(raw.prioridades),
    vitorias: typeof raw.vitorias === "string" ? raw.vitorias.slice(0, DIARIO_LIMITS.reflectionMax) : "",
    desafios: typeof raw.desafios === "string" ? raw.desafios.slice(0, DIARIO_LIMITS.reflectionMax) : "",
    acaoAmanha: typeof raw.acaoAmanha === "string" ? raw.acaoAmanha.slice(0, DIARIO_LIMITS.reflectionMax) : "",
    updatedAtMs: typeof raw.updatedAtMs === "number" && Number.isFinite(raw.updatedAtMs) ? raw.updatedAtMs : Date.now(),
    syncedToCloud: Boolean(raw.syncedToCloud),
  };
}

export function computeChecklistProgress(entry: DiarioEntry): { done: number; total: number; pct: number } {
  const total = entry.checklist.length;
  if (total === 0) return { done: 0, total: 0, pct: 0 };
  const done = entry.checklist.filter((item) => item.concluido).length;
  return { done, total, pct: Math.round((done / total) * 100) };
}

export function computeGoalCompletion(entry: DiarioEntry): number {
  const activeMetrics = DIARIO_METRICS.filter((m) => entry[m.metaKey] > 0);
  if (activeMetrics.length === 0) return 0;
  const totalPct = activeMetrics.reduce((acc, m) => {
    const target = entry[m.metaKey];
    const ratio = Math.min(1, entry[m.key] / target);
    return acc + ratio * 100;
  }, 0);
  return Math.round(totalPct / activeMetrics.length);
}

export function computePerformanceScore(entry: DiarioEntry): number {
  const goalsPct = computeGoalCompletion(entry);
  const checklistPct = computeChecklistProgress(entry).pct;
  const filledPriorities = entry.prioridades.filter((p) => p.texto.trim().length > 0);
  const donePriorities = filledPriorities.filter((p) => p.concluido).length;
  const prioritiesPct =
    filledPriorities.length > 0 ? Math.round((donePriorities / filledPriorities.length) * 100) : 0;

  return Math.round(goalsPct * 0.6 + checklistPct * 0.25 + prioritiesPct * 0.15);
}

export function isEntryActiveDay(entry: DiarioEntry | undefined): boolean {
  if (!entry) return false;
  const hasCounter = DIARIO_METRICS.some((m) => entry[m.key] > 0);
  const hasChecklist = entry.checklist.some((c) => c.concluido);
  const hasPriority = entry.prioridades.some((p) => p.texto.trim().length > 0 && p.concluido);
  const hasNotes =
    entry.vitorias.trim().length > 0 || entry.desafios.trim().length > 0 || entry.acaoAmanha.trim().length > 0;
  return hasCounter || hasChecklist || hasPriority || hasNotes;
}

export function computeStreakDays(
  entries: Record<string, DiarioEntry>,
  referenceDate: string = getTodayIsoDate(),
): number {
  let cursor = isValidIsoDate(referenceDate) ? referenceDate : getTodayIsoDate();
  if (!isEntryActiveDay(entries[cursor])) {
    const yesterday = shiftIsoDate(cursor, -1);
    if (!isEntryActiveDay(entries[yesterday])) {
      return 0;
    }
    cursor = yesterday;
  }

  let streak = 0;
  while (streak < 365 && isEntryActiveDay(entries[cursor])) {
    streak += 1;
    cursor = shiftIsoDate(cursor, -1);
  }
  return streak;
}

export interface Diario7DaysSummary {
  activeDays: number;
  prospeccoes: number;
  followups: number;
  simulacoes: number;
  visitas: number;
  propostas: number;
  captacoes: number;
  avgScore: number;
}

export function computeLast7DaysSummary(
  entries: Record<string, DiarioEntry>,
  referenceDate: string = getTodayIsoDate(),
): Diario7DaysSummary {
  const base = isValidIsoDate(referenceDate) ? referenceDate : getTodayIsoDate();
  let activeDays = 0;
  let prospeccoes = 0;
  let followups = 0;
  let simulacoes = 0;
  let visitas = 0;
  let propostas = 0;
  let captacoes = 0;
  let scoreSum = 0;

  for (let i = 0; i < 7; i++) {
    const dateKey = shiftIsoDate(base, -i);
    const entry = entries[dateKey];
    if (!entry) continue;
    prospeccoes += entry.prospeccoes;
    followups += entry.followups;
    simulacoes += entry.simulacoes;
    visitas += entry.visitas;
    propostas += entry.propostas;
    captacoes += entry.captacoes;
    if (isEntryActiveDay(entry)) {
      activeDays += 1;
      scoreSum += computePerformanceScore(entry);
    }
  }

  return {
    activeDays,
    prospeccoes,
    followups,
    simulacoes,
    visitas,
    propostas,
    captacoes,
    avgScore: activeDays > 0 ? Math.round(scoreSum / activeDays) : 0,
  };
}

// === Local Storage Persistence ===

export function loadLocalDiarioEntries(): Record<string, DiarioEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(DIARIO_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<DiarioEntry>>;
    if (!parsed || typeof parsed !== "object") return {};
    const out: Record<string, DiarioEntry> = {};
    for (const [dateKey, value] of Object.entries(parsed)) {
      if (!isValidIsoDate(dateKey)) continue;
      out[dateKey] = sanitizeDiarioEntry({ ...value, data: dateKey }, dateKey);
    }
    return out;
  } catch {
    return {};
  }
}

export function saveLocalDiarioEntry(entry: DiarioEntry): Record<string, DiarioEntry> {
  const sanitized = sanitizeDiarioEntry(entry, entry.data);
  const current = loadLocalDiarioEntries();
  current[sanitized.data] = { ...sanitized, updatedAtMs: Date.now() };
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(DIARIO_STORAGE_KEY, JSON.stringify(current));
    } catch {
      // Ignore quota errors gracefully
    }
  }
  return current;
}

export function deleteLocalDiarioEntry(isoDate: string): Record<string, DiarioEntry> {
  const current = loadLocalDiarioEntries();
  delete current[isoDate];
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(DIARIO_STORAGE_KEY, JSON.stringify(current));
    } catch {
      // Ignore quota errors gracefully
    }
  }
  return current;
}

// === Firestore Persistence (Strictly Synchronized with firestore.rules) ===

export function buildDiarioDocId(uid: string, isoDate: string): string {
  const cleanUid = uid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 100);
  const safeDate = isValidIsoDate(isoDate) ? isoDate : getTodayIsoDate();
  return `${cleanUid}_${safeDate}`.slice(0, DIARIO_LIMITS.idMax);
}

export function serializeChecklistForFirestore(items: DiarioChecklistItem[]): string {
  const sanitized = sanitizeChecklist(items);
  let serialized = JSON.stringify(sanitized);
  if (serialized.length <= DIARIO_LIMITS.checklistJsonMax) return serialized;

  const trimmed = [...sanitized];
  while (trimmed.length > 1 && serialized.length > DIARIO_LIMITS.checklistJsonMax) {
    trimmed.pop();
    serialized = JSON.stringify(trimmed);
  }
  return serialized.slice(0, DIARIO_LIMITS.checklistJsonMax);
}

export function serializePrioridadesForFirestore(items: DiarioPrioridade[]): string {
  const sanitized = sanitizePrioridades(items);
  const serialized = JSON.stringify(sanitized);
  if (serialized.length <= DIARIO_LIMITS.prioridadesJsonMax) return serialized;
  const shortened = sanitized.map((p) => ({ ...p, texto: p.texto.slice(0, 120) }));
  return JSON.stringify(shortened).slice(0, DIARIO_LIMITS.prioridadesJsonMax);
}

export function buildCreateDiarioPayload(
  docId: string,
  uid: string,
  entry: DiarioEntry,
): Record<string, unknown> {
  const s = sanitizeDiarioEntry(entry, entry.data);
  const payload: Record<string, unknown> = {
    id: docId,
    ownerUid: uid,
    data: s.data,
    energia: s.energia,
    prospeccoes: s.prospeccoes,
    metaProspeccoes: s.metaProspeccoes,
    followups: s.followups,
    metaFollowups: s.metaFollowups,
    simulacoes: s.simulacoes,
    metaSimulacoes: s.metaSimulacoes,
    visitas: s.visitas,
    metaVisitas: s.metaVisitas,
    propostas: s.propostas,
    metaPropostas: s.metaPropostas,
    captacoes: s.captacoes,
    metaCaptacoes: s.metaCaptacoes,
    checklistJson: serializeChecklistForFirestore(s.checklist),
    prioridadesJson: serializePrioridadesForFirestore(s.prioridades),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (s.vitorias.trim()) payload.vitorias = s.vitorias.trim().slice(0, DIARIO_LIMITS.reflectionMax);
  if (s.desafios.trim()) payload.desafios = s.desafios.trim().slice(0, DIARIO_LIMITS.reflectionMax);
  if (s.acaoAmanha.trim()) payload.acaoAmanha = s.acaoAmanha.trim().slice(0, DIARIO_LIMITS.reflectionMax);

  return payload;
}

export function buildUpdateDiarioPayload(entry: DiarioEntry): Record<string, unknown> {
  const s = sanitizeDiarioEntry(entry, entry.data);
  const vitorias = s.vitorias.trim().slice(0, DIARIO_LIMITS.reflectionMax);
  const desafios = s.desafios.trim().slice(0, DIARIO_LIMITS.reflectionMax);
  const acaoAmanha = s.acaoAmanha.trim().slice(0, DIARIO_LIMITS.reflectionMax);

  return {
    energia: s.energia,
    prospeccoes: s.prospeccoes,
    metaProspeccoes: s.metaProspeccoes,
    followups: s.followups,
    metaFollowups: s.metaFollowups,
    simulacoes: s.simulacoes,
    metaSimulacoes: s.metaSimulacoes,
    visitas: s.visitas,
    metaVisitas: s.metaVisitas,
    propostas: s.propostas,
    metaPropostas: s.metaPropostas,
    captacoes: s.captacoes,
    metaCaptacoes: s.metaCaptacoes,
    checklistJson: serializeChecklistForFirestore(s.checklist),
    prioridadesJson: serializePrioridadesForFirestore(s.prioridades),
    vitorias: vitorias || deleteField(),
    desafios: desafios || deleteField(),
    acaoAmanha: acaoAmanha || deleteField(),
    updatedAt: serverTimestamp(),
  };
}

function mapFirestoreDocToEntry(data: Record<string, unknown>): DiarioEntry | null {
  const isoDate = typeof data.data === "string" ? data.data : "";
  if (!isValidIsoDate(isoDate)) return null;

  let checklist: DiarioChecklistItem[] | undefined;
  if (typeof data.checklistJson === "string") {
    try {
      checklist = JSON.parse(data.checklistJson) as DiarioChecklistItem[];
    } catch {
      checklist = undefined;
    }
  }

  let prioridades: DiarioPrioridade[] | undefined;
  if (typeof data.prioridadesJson === "string") {
    try {
      prioridades = JSON.parse(data.prioridadesJson) as DiarioPrioridade[];
    } catch {
      prioridades = undefined;
    }
  }

  const updatedAt = data.updatedAt as Timestamp | undefined;
  const updatedAtMs =
    updatedAt && typeof updatedAt.toMillis === "function" ? updatedAt.toMillis() : Date.now();

  return sanitizeDiarioEntry(
    {
      data: isoDate,
      energia: data.energia as DiarioEnergia,
      prospeccoes: Number(data.prospeccoes),
      metaProspeccoes: Number(data.metaProspeccoes),
      followups: Number(data.followups),
      metaFollowups: Number(data.metaFollowups),
      simulacoes: Number(data.simulacoes),
      metaSimulacoes: Number(data.metaSimulacoes),
      visitas: Number(data.visitas),
      metaVisitas: Number(data.metaVisitas),
      propostas: Number(data.propostas),
      metaPropostas: Number(data.metaPropostas),
      captacoes: Number(data.captacoes),
      metaCaptacoes: Number(data.metaCaptacoes),
      checklist,
      prioridades,
      vitorias: typeof data.vitorias === "string" ? data.vitorias : "",
      desafios: typeof data.desafios === "string" ? data.desafios : "",
      acaoAmanha: typeof data.acaoAmanha === "string" ? data.acaoAmanha : "",
      updatedAtMs,
      syncedToCloud: true,
    },
    isoDate,
  );
}

export async function loadDiarioEntriesFirebase(user: User): Promise<Record<string, DiarioEntry>> {
  if (!user.emailVerified) return {};
  const colRef = collection(db, DIARIO_COLLECTION);
  const q = query(colRef, where("ownerUid", "==", user.uid));

  try {
    const snap = await getDocs(q);
    const out: Record<string, DiarioEntry> = {};
    for (const d of snap.docs) {
      const mapped = mapFirestoreDocToEntry(d.data() as Record<string, unknown>);
      if (mapped) {
        out[mapped.data] = mapped;
      }
    }
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, DIARIO_COLLECTION);
  }
}

export async function saveDiarioEntryFirebase(user: User, entry: DiarioEntry): Promise<DiarioEntry> {
  if (!user.emailVerified) {
    throw new Error("Conecte-se com uma conta verificada para sincronizar o diário na nuvem.");
  }

  const sanitized = sanitizeDiarioEntry(entry, entry.data);
  const docId = buildDiarioDocId(user.uid, sanitized.data);
  if (!VALID_ID_REGEX.test(docId)) {
    throw new Error("Identificador do registro do diário inválido.");
  }

  const docPath = `${DIARIO_COLLECTION}/${docId}`;
  const docRef = doc(db, DIARIO_COLLECTION, docId);

  let existsSnap = false;
  try {
    const snap = await getDoc(docRef);
    existsSnap = snap.exists();
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (!msg.toLowerCase().includes("permission")) {
      handleFirestoreError(error, OperationType.GET, docPath);
    }
    existsSnap = false;
  }

  if (existsSnap) {
    try {
      await updateDoc(docRef, buildUpdateDiarioPayload(sanitized));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
  } else {
    try {
      await setDoc(docRef, buildCreateDiarioPayload(docId, user.uid, sanitized));
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
  }

  return {
    ...sanitized,
    updatedAtMs: Date.now(),
    syncedToCloud: true,
  };
}

export async function deleteDiarioEntryFirebase(user: User, isoDate: string): Promise<void> {
  if (!user.emailVerified || !isValidIsoDate(isoDate)) return;
  const docId = buildDiarioDocId(user.uid, isoDate);
  if (!VALID_ID_REGEX.test(docId)) return;

  const docPath = `${DIARIO_COLLECTION}/${docId}`;
  try {
    await deleteDoc(doc(db, DIARIO_COLLECTION, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

// === Export Helpers (WhatsApp & PDF) ===

export function formatDiarioWhatsAppText(entry: DiarioEntry, brokerName?: string): string {
  const s = sanitizeDiarioEntry(entry, entry.data);
  const progress = computeChecklistProgress(s);
  const score = computePerformanceScore(s);
  const energiaLabel = DIARIO_ENERGIA_OPTIONS.find((o) => o.value === s.energia)?.label || s.energia;

  const lines: string[] = [
    `*DIÁRIO DO CORRETOR DE ALTA PERFORMANCE*`,
    `Data: ${formatIsoDatePtBr(s.data)}${brokerName?.trim() ? ` | Corretor: ${brokerName.trim()}` : ""}`,
    `Índice de Execução: *${score}%* | Foco/Energia: *${energiaLabel}*`,
    ``,
    `*INDICADORES DO DIA*`,
    ...DIARIO_METRICS.map((m) => `• ${m.label}: ${s[m.key]}/${s[m.metaKey]}`),
    `• Ritual concluído: ${progress.done}/${progress.total} (${progress.pct}%)`,
  ];

  const filledPriorities = s.prioridades.filter((p) => p.texto.trim());
  if (filledPriorities.length > 0) {
    lines.push(``, `*PRIORIDADES INEGOCIÁVEIS*`);
    for (const p of filledPriorities) {
      lines.push(`${p.concluido ? "[x]" : "[ ]"} ${p.texto.trim()}`);
    }
  }

  if (s.vitorias.trim()) {
    lines.push(``, `*Vitórias do dia:* ${s.vitorias.trim()}`);
  }
  if (s.desafios.trim()) {
    lines.push(`*Objeções / Desafios:* ${s.desafios.trim()}`);
  }
  if (s.acaoAmanha.trim()) {
    lines.push(`*Primeira ação de amanhã:* ${s.acaoAmanha.trim()}`);
  }

  lines.push(``, `_Simulador Corretor de Elite 4.0 — Venda Segura_`);
  return lines.join("\n");
}

async function loadImageAsDataUrl(src: string): Promise<string | null> {
  if (typeof window === "undefined") return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || 256;
        canvas.height = img.naturalHeight || 256;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL("image/jpeg", 0.9));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function exportDiarioDiaPdf(entry: DiarioEntry, brokerName?: string): Promise<void> {
  const s = sanitizeDiarioEntry(entry, entry.data);
  const docPdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = docPdf.internal.pageSize.getWidth();
  const pageHeight = docPdf.internal.pageSize.getHeight();
  const margin = 15;

  // Watermark
  docPdf.saveGraphicsState();
  docPdf.setTextColor(215, 220, 230);
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(16);
  docPdf.text("SIMULADOR CORRETOR DE ELITE 4.0 - SIMULAÇÕES PERSONALIZADAS", pageWidth / 2, pageHeight / 2, {
    align: "center",
    angle: 35,
  });
  docPdf.restoreGraphicsState();

  // Header band
  docPdf.setFillColor(15, 24, 41);
  docPdf.rect(0, 0, pageWidth, 34, "F");
  docPdf.setFillColor(197, 155, 70);
  docPdf.rect(0, 34, pageWidth, 1.4, "F");

  const thumbDataUrl = await loadImageAsDataUrl(DIARIO_THUMBNAIL_SRC);
  if (thumbDataUrl) {
    docPdf.addImage(thumbDataUrl, "JPEG", margin, 5, 24, 24);
  }

  const titleX = thumbDataUrl ? margin + 29 : margin;
  docPdf.setTextColor(225, 189, 108);
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(14);
  docPdf.text("DIÁRIO DO CORRETOR DE ALTA PERFORMANCE", titleX, 15);

  docPdf.setTextColor(235, 240, 248);
  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(9.5);
  const subtitle = `${formatIsoDateLongPtBr(s.data)}${brokerName?.trim() ? `  •  ${brokerName.trim()}` : ""}`;
  docPdf.text(subtitle, titleX, 22);

  const score = computePerformanceScore(s);
  const progress = computeChecklistProgress(s);
  const energiaLabel = DIARIO_ENERGIA_OPTIONS.find((o) => o.value === s.energia)?.label || s.energia;
  docPdf.setTextColor(197, 155, 70);
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(9);
  docPdf.text(
    `Índice de Execução: ${score}%   |   Ritual: ${progress.done}/${progress.total} (${progress.pct}%)   |   Energia: ${energiaLabel}`,
    titleX,
    29,
  );

  let y = 44;

  // Section 1: Indicadores & Metas
  docPdf.setTextColor(15, 24, 41);
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(11);
  docPdf.text("1. Indicadores e Metas do Dia", margin, y);
  y += 5;

  const colW = (pageWidth - margin * 2 - 8) / 3;
  DIARIO_METRICS.forEach((m, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = margin + col * (colW + 4);
    const boxY = y + row * 19;
    const val = s[m.key];
    const target = s[m.metaKey];
    const pct = target > 0 ? Math.min(100, Math.round((val / target) * 100)) : 0;

    docPdf.setDrawColor(218, 223, 232);
    docPdf.setFillColor(248, 250, 252);
    docPdf.roundedRect(x, boxY, colW, 16, 1.5, 1.5, "FD");

    docPdf.setTextColor(95, 106, 125);
    docPdf.setFont("helvetica", "bold");
    docPdf.setFontSize(7.5);
    docPdf.text(m.label.toUpperCase(), x + 3, boxY + 5);

    docPdf.setTextColor(15, 24, 41);
    docPdf.setFont("helvetica", "bold");
    docPdf.setFontSize(12);
    docPdf.text(`${val} / ${target}`, x + 3, boxY + 12.5);

    docPdf.setTextColor(168, 127, 45);
    docPdf.setFontSize(8.5);
    docPdf.text(`${pct}%`, x + colW - 3, boxY + 12.5, { align: "right" });
  });

  y += 44;

  // Section 2: Prioridades Top 3
  docPdf.setTextColor(15, 24, 41);
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(11);
  docPdf.text("2. Prioridades Inegociáveis (Top 3)", margin, y);
  y += 5;

  s.prioridades.forEach((p, idx) => {
    const label = p.texto.trim() || "(Não preenchida)";
    const prefix = p.concluido ? "[CONCLUÍDA]" : "[PENDENTE]";
    docPdf.setFont("helvetica", p.concluido ? "bold" : "normal");
    docPdf.setFontSize(9.5);
    docPdf.setTextColor(p.concluido ? 22 : 55, p.concluido ? 128 : 65, p.concluido ? 61 : 81);
    const wrapped = docPdf.splitTextToSize(`${idx + 1}. ${prefix} ${label}`, pageWidth - margin * 2);
    docPdf.text(wrapped, margin, y);
    y += wrapped.length * 4.8 + 1.5;
  });

  y += 3;

  // Section 3: Checklist de Alta Performance
  docPdf.setTextColor(15, 24, 41);
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(11);
  docPdf.text(`3. Checklist de Alta Performance (${progress.done}/${progress.total})`, margin, y);
  y += 5;

  s.checklist.forEach((item) => {
    if (y > pageHeight - 40) {
      docPdf.addPage();
      y = 20;
    }
    docPdf.setFont("helvetica", "normal");
    docPdf.setFontSize(9);
    docPdf.setTextColor(item.concluido ? 22 : 70, item.concluido ? 115 : 80, item.concluido ? 60 : 95);
    const wrapped = docPdf.splitTextToSize(`${item.concluido ? "[X]" : "[  ]"}  ${item.texto}`, pageWidth - margin * 2);
    docPdf.text(wrapped, margin, y);
    y += wrapped.length * 4.5 + 1;
  });

  y += 4;

  // Section 4: Diário de Bordo
  const reflections: { title: string; content: string }[] = [
    { title: "Vitórias e aprendizados do dia", content: s.vitorias.trim() },
    { title: "Principais objeções e desafios", content: s.desafios.trim() },
    { title: "Primeira ação estratégica de amanhã", content: s.acaoAmanha.trim() },
  ];

  if (y > pageHeight - 55) {
    docPdf.addPage();
    y = 20;
  }
  docPdf.setTextColor(15, 24, 41);
  docPdf.setFont("helvetica", "bold");
  docPdf.setFontSize(11);
  docPdf.text("4. Diário de Bordo & Revisão", margin, y);
  y += 5;

  reflections.forEach((block) => {
    if (y > pageHeight - 25) {
      docPdf.addPage();
      y = 20;
    }
    docPdf.setFont("helvetica", "bold");
    docPdf.setFontSize(9);
    docPdf.setTextColor(15, 24, 41);
    docPdf.text(block.title, margin, y);
    y += 4.2;

    docPdf.setFont("helvetica", "normal");
    docPdf.setFontSize(9);
    docPdf.setTextColor(60, 70, 85);
    const lines = docPdf.splitTextToSize(block.content || "Sem registro neste campo.", pageWidth - margin * 2);
    docPdf.text(lines, margin, y);
    y += lines.length * 4.4 + 3.5;
  });

  // Footer
  docPdf.setDrawColor(218, 223, 232);
  docPdf.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);
  docPdf.setFont("helvetica", "normal");
  docPdf.setFontSize(8);
  docPdf.setTextColor(110, 120, 135);
  docPdf.text("Simulador Corretor de Elite 4.0 — Venda Segura", margin, pageHeight - 9);
  docPdf.text(`Registro ${formatIsoDatePtBr(s.data)}`, pageWidth - margin, pageHeight - 9, { align: "right" });

  docPdf.save(`diario-alta-performance-${s.data}.pdf`);
}
