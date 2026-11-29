import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  serverTimestamp,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { db, handleFirestoreError, OperationType } from "@/lib/firebase";
import { isAdminEmail } from "@/lib/eliteUtils";
import {
  DEFAULT_PRIMARY_HEX,
  DEFAULT_SECONDARY_HEX,
  isValidHexColor,
  sanitizeSiteDisplay,
  type ImobiliariaConfig,
} from "@/lib/imobiliariaConfig";

export const IMOBILIARIAS_COLLECTION = "imobiliarias";

export type ImobiliariaStatus = "ativa" | "inativa";

// Verbatim limits synchronized with firebase-blueprint.json -> ImobiliariaRecord
export const IMOBILIARIA_LIMITS = {
  id: 128,
  nomeMin: 2,
  nomeMax: 120,
  enderecoMax: 180,
  contatoMax: 60,
  emailMin: 3,
  emailMax: 254,
  siteMax: 140,
  logoMax: 120000,
} as const;

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export interface ImobiliariaFirebaseRecord {
  id: string;
  nome: string;
  endereco?: string;
  contato?: string;
  email: string;
  site?: string;
  usarCoresPersonalizadas: boolean;
  corPrimaria: string;
  corSecundaria: string;
  logo?: string;
  status: ImobiliariaStatus;
  ownerUid: string;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ImobiliariaSaveInput {
  nome: string;
  endereco?: string;
  contato?: string;
  email: string;
  site?: string;
  usarCoresPersonalizadas: boolean;
  corPrimaria: string;
  corSecundaria: string;
  logo?: string | null;
  status?: ImobiliariaStatus;
}

export function normalizeImobiliariaEmail(email: string): string {
  return email.trim().toLowerCase().slice(0, IMOBILIARIA_LIMITS.emailMax);
}

export function isValidImobiliariaId(id: string): boolean {
  return id.length >= 1 && id.length <= IMOBILIARIA_LIMITS.id && VALID_ID_REGEX.test(id);
}

/**
 * Generates a deterministic, rules-safe Firestore document ID from the agency email.
 * Always matches `^[a-zA-Z0-9_-]+$` (<= 128 chars).
 */
export async function buildImobiliariaDocId(email: string): Promise<string> {
  const normalized = normalizeImobiliariaEmail(email);
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(normalized);
    const hashBuffer = await crypto.subtle.digest("SHA-256", encoded);
    const hex = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return `imob_${hex.slice(0, 28)}`;
  }

  // Deterministic fallback when WebCrypto subtle is unavailable
  const slug = normalized
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  return `imob_${slug || "registro"}`;
}

/**
 * Compresses an uploaded logo data URL onto an offscreen canvas when needed
 * so it stays well within Firestore's document size limit and the 120,000-char rule cap.
 */
export async function compressLogoForFirestore(
  dataUrl: string | null | undefined,
  maxLength: number = IMOBILIARIA_LIMITS.logoMax,
): Promise<string | undefined> {
  if (!dataUrl || typeof dataUrl !== "string") return undefined;
  const trimmed = dataUrl.trim();
  if (!trimmed.startsWith("data:image/")) return undefined;
  if (trimmed.length <= maxLength) return trimmed;

  if (typeof window === "undefined" || typeof document === "undefined") {
    return undefined;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDimension = 280;
        const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round((img.width || maxDimension) * scale));
        const height = Math.max(1, Math.round((img.height || maxDimension) * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(undefined);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        const attempts: Array<{ mime: string; quality?: number }> = [
          { mime: "image/webp", quality: 0.82 },
          { mime: "image/webp", quality: 0.65 },
          { mime: "image/jpeg", quality: 0.72 },
          { mime: "image/jpeg", quality: 0.5 },
        ];

        for (const attempt of attempts) {
          const candidate = canvas.toDataURL(attempt.mime, attempt.quality);
          if (candidate.startsWith("data:image/") && candidate.length <= maxLength) {
            resolve(candidate);
            return;
          }
        }
        resolve(undefined);
      } catch {
        resolve(undefined);
      }
    };
    img.onerror = () => resolve(undefined);
    img.src = trimmed;
  });
}

export function validateImobiliariaInput(input: ImobiliariaSaveInput): {
  valid: boolean;
  error?: string;
  sanitized?: {
    nome: string;
    endereco?: string;
    contato?: string;
    email: string;
    site?: string;
    usarCoresPersonalizadas: boolean;
    corPrimaria: string;
    corSecundaria: string;
    logo?: string;
    status: ImobiliariaStatus;
  };
} {
  const nome = input.nome.trim().slice(0, IMOBILIARIA_LIMITS.nomeMax);
  if (nome.length < IMOBILIARIA_LIMITS.nomeMin) {
    return { valid: false, error: "Informe o nome da imobiliária (mínimo 2 caracteres)." };
  }

  const email = normalizeImobiliariaEmail(input.email);
  if (email.length < IMOBILIARIA_LIMITS.emailMin || !email.includes("@")) {
    return { valid: false, error: "Informe um e-mail válido para cadastrar a imobiliária no Firebase." };
  }

  const corPrimaria = input.corPrimaria.trim() || DEFAULT_PRIMARY_HEX;
  const corSecundaria = input.corSecundaria.trim() || DEFAULT_SECONDARY_HEX;
  if (!isValidHexColor(corPrimaria) || !isValidHexColor(corSecundaria)) {
    return { valid: false, error: "Informe cores em formato hexadecimal válido (ex: #08142b)." };
  }

  const endereco = (input.endereco || "").trim().slice(0, IMOBILIARIA_LIMITS.enderecoMax) || undefined;
  const contato = (input.contato || "").trim().slice(0, IMOBILIARIA_LIMITS.contatoMax) || undefined;
  const site = sanitizeSiteDisplay(input.site || "").slice(0, IMOBILIARIA_LIMITS.siteMax) || undefined;
  const status: ImobiliariaStatus = input.status === "inativa" ? "inativa" : "ativa";

  let logo: string | undefined;
  if (input.logo && typeof input.logo === "string") {
    const trimmedLogo = input.logo.trim();
    if (trimmedLogo.startsWith("data:image/")) {
      if (trimmedLogo.length > IMOBILIARIA_LIMITS.logoMax) {
        return {
          valid: false,
          error: "A logo excedeu o limite otimizado para o banco de dados. Selecione uma imagem menor.",
        };
      }
      logo = trimmedLogo;
    }
  }

  return {
    valid: true,
    sanitized: {
      nome,
      endereco,
      contato,
      email,
      site,
      usarCoresPersonalizadas: Boolean(input.usarCoresPersonalizadas),
      corPrimaria,
      corSecundaria,
      logo,
      status,
    },
  };
}

export function buildCreateImobiliariaPayload(
  id: string,
  sanitized: NonNullable<ReturnType<typeof validateImobiliariaInput>["sanitized"]>,
  uid: string,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id,
    nome: sanitized.nome,
    email: sanitized.email,
    usarCoresPersonalizadas: sanitized.usarCoresPersonalizadas,
    corPrimaria: sanitized.corPrimaria,
    corSecundaria: sanitized.corSecundaria,
    status: sanitized.status,
    ownerUid: uid,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (sanitized.endereco) payload.endereco = sanitized.endereco;
  if (sanitized.contato) payload.contato = sanitized.contato;
  if (sanitized.site) payload.site = sanitized.site;
  if (sanitized.logo) payload.logo = sanitized.logo;

  return payload;
}

export function buildUpdateImobiliariaPayload(
  sanitized: NonNullable<ReturnType<typeof validateImobiliariaInput>["sanitized"]>,
  isAdminCaller: boolean,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    nome: sanitized.nome,
    endereco: sanitized.endereco ?? deleteField(),
    contato: sanitized.contato ?? deleteField(),
    site: sanitized.site ?? deleteField(),
    usarCoresPersonalizadas: sanitized.usarCoresPersonalizadas,
    corPrimaria: sanitized.corPrimaria,
    corSecundaria: sanitized.corSecundaria,
    logo: sanitized.logo ?? deleteField(),
    updatedAt: serverTimestamp(),
  };

  if (isAdminCaller) {
    payload.email = sanitized.email;
    payload.status = sanitized.status;
  }

  return payload;
}

export function toImobiliariaConfig(record: ImobiliariaFirebaseRecord): ImobiliariaConfig {
  return {
    nome: record.nome || "",
    endereco: record.endereco || "",
    contato: record.contato || "",
    email: record.email || "",
    site: record.site || "",
    usarCoresPersonalizadas: Boolean(record.usarCoresPersonalizadas),
    corPrimaria: isValidHexColor(record.corPrimaria) ? record.corPrimaria : DEFAULT_PRIMARY_HEX,
    corSecundaria: isValidHexColor(record.corSecundaria) ? record.corSecundaria : DEFAULT_SECONDARY_HEX,
    logo: record.logo && record.logo.startsWith("data:image/") ? record.logo : null,
  };
}

function mapDocToImobiliaria(id: string, data: Record<string, unknown>): ImobiliariaFirebaseRecord {
  return {
    id: typeof data.id === "string" ? data.id : id,
    nome: typeof data.nome === "string" ? data.nome : "",
    endereco: typeof data.endereco === "string" ? data.endereco : undefined,
    contato: typeof data.contato === "string" ? data.contato : undefined,
    email: typeof data.email === "string" ? data.email : "",
    site: typeof data.site === "string" ? data.site : undefined,
    usarCoresPersonalizadas: Boolean(data.usarCoresPersonalizadas),
    corPrimaria: typeof data.corPrimaria === "string" ? data.corPrimaria : DEFAULT_PRIMARY_HEX,
    corSecundaria: typeof data.corSecundaria === "string" ? data.corSecundaria : DEFAULT_SECONDARY_HEX,
    logo: typeof data.logo === "string" ? data.logo : undefined,
    status: data.status === "inativa" ? "inativa" : "ativa",
    ownerUid: typeof data.ownerUid === "string" ? data.ownerUid : "",
    createdBy: typeof data.createdBy === "string" ? data.createdBy : "",
    createdAt: (data.createdAt as Timestamp | null | undefined) ?? null,
    updatedAt: (data.updatedAt as Timestamp | null | undefined) ?? null,
  };
}

function sortImobiliarias(records: ImobiliariaFirebaseRecord[]): ImobiliariaFirebaseRecord[] {
  return [...records].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/**
 * Lists registered real estate agencies visible to the authenticated verified user.
 * Queries are strictly aligned with zero-lookup `allow list` Firestore security rules.
 */
export async function listImobiliariasFirebase(currentUser: User): Promise<ImobiliariaFirebaseRecord[]> {
  if (!currentUser.emailVerified) {
    return [];
  }

  const colRef = collection(db, IMOBILIARIAS_COLLECTION);
  const userEmail = normalizeImobiliariaEmail(currentUser.email || "");

  try {
    if (isAdminEmail(userEmail)) {
      const snap = await getDocs(colRef);
      return sortImobiliarias(snap.docs.map((d) => mapDocToImobiliaria(d.id, d.data() as Record<string, unknown>)));
    }

    const byOwnerQ = query(colRef, where("ownerUid", "==", currentUser.uid));
    const ownerSnap = await getDocs(byOwnerQ);
    const merged = new Map<string, ImobiliariaFirebaseRecord>();
    for (const d of ownerSnap.docs) {
      merged.set(d.id, mapDocToImobiliaria(d.id, d.data() as Record<string, unknown>));
    }

    if (userEmail) {
      const byEmailQ = query(colRef, where("email", "==", userEmail));
      const emailSnap = await getDocs(byEmailQ);
      for (const d of emailSnap.docs) {
        merged.set(d.id, mapDocToImobiliaria(d.id, d.data() as Record<string, unknown>));
      }
    }

    return sortImobiliarias(Array.from(merged.values()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, IMOBILIARIAS_COLLECTION);
  }
}

/**
 * Subscribes in real time to `/imobiliarias` strictly scoped to the verified caller's ruleset.
 */
export function subscribeImobiliariasFirebase(
  currentUser: User,
  onData: (records: ImobiliariaFirebaseRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  if (!currentUser.emailVerified) {
    onData([]);
    return () => undefined;
  }

  const colRef = collection(db, IMOBILIARIAS_COLLECTION);
  const userEmail = normalizeImobiliariaEmail(currentUser.email || "");
  const q = isAdminEmail(userEmail)
    ? colRef
    : query(colRef, where("ownerUid", "==", currentUser.uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = sortImobiliarias(
        snapshot.docs.map((d) => mapDocToImobiliaria(d.id, d.data() as Record<string, unknown>)),
      );
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, IMOBILIARIAS_COLLECTION);
      } catch (wrapped) {
        if (onError) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    },
  );
}

/**
 * Creates or updates a real estate agency registration in Firestore `/imobiliarias/{imobiliariaId}`.
 */
export async function saveImobiliariaFirebase(
  input: ImobiliariaSaveInput,
  currentUser: User,
  options?: { existingId?: string | null; isAdminCaller?: boolean },
): Promise<ImobiliariaFirebaseRecord> {
  if (!currentUser || !currentUser.emailVerified) {
    throw new Error("Conecte-se com uma conta Google verificada para salvar no banco de dados Firebase.");
  }

  const compressedLogo = input.logo
    ? await compressLogoForFirestore(input.logo, IMOBILIARIA_LIMITS.logoMax)
    : undefined;

  if (input.logo && !compressedLogo) {
    throw new Error("Não foi possível otimizar a logo para o Firebase. Tente uma imagem PNG ou JPG menor.");
  }

  const validation = validateImobiliariaInput({
    ...input,
    logo: compressedLogo ?? null,
  });

  if (!validation.valid || !validation.sanitized) {
    throw new Error(validation.error || "Dados da imobiliária inválidos.");
  }

  const sanitized = validation.sanitized;
  const docId =
    options?.existingId && isValidImobiliariaId(options.existingId)
      ? options.existingId
      : await buildImobiliariaDocId(sanitized.email);

  if (!isValidImobiliariaId(docId)) {
    throw new Error("Identificador da imobiliária inválido.");
  }

  const docPath = `${IMOBILIARIAS_COLLECTION}/${docId}`;
  const docRef = doc(db, IMOBILIARIAS_COLLECTION, docId);
  const callerIsAdmin = Boolean(options?.isAdminCaller || isAdminEmail(currentUser.email));

  let existsSnap = false;
  let existingData: Record<string, unknown> | undefined;
  try {
    const snap = await getDoc(docRef);
    existsSnap = snap.exists();
    if (existsSnap) {
      existingData = snap.data() as Record<string, unknown>;
    }
  } catch (error) {
    // If read fails due to non-existence or permission on a new deterministic ID, check carefully:
    const msg = error instanceof Error ? error.message : String(error);
    if (!msg.toLowerCase().includes("permission")) {
      handleFirestoreError(error, OperationType.GET, docPath);
    }
    existsSnap = false;
  }

  if (existsSnap) {
    const updatePayload = buildUpdateImobiliariaPayload(sanitized, callerIsAdmin);
    try {
      await updateDoc(docRef, updatePayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
    return {
      id: docId,
      nome: sanitized.nome,
      endereco: sanitized.endereco,
      contato: sanitized.contato,
      email: callerIsAdmin
        ? sanitized.email
        : typeof existingData?.email === "string"
          ? existingData.email
          : sanitized.email,
      site: sanitized.site,
      usarCoresPersonalizadas: sanitized.usarCoresPersonalizadas,
      corPrimaria: sanitized.corPrimaria,
      corSecundaria: sanitized.corSecundaria,
      logo: sanitized.logo,
      status: callerIsAdmin
        ? sanitized.status
        : existingData?.status === "inativa"
          ? "inativa"
          : "ativa",
      ownerUid: typeof existingData?.ownerUid === "string" ? existingData.ownerUid : currentUser.uid,
      createdBy: typeof existingData?.createdBy === "string" ? existingData.createdBy : currentUser.uid,
    };
  }

  const createPayload = buildCreateImobiliariaPayload(docId, sanitized, currentUser.uid);
  try {
    await setDoc(docRef, createPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  return {
    id: docId,
    nome: sanitized.nome,
    endereco: sanitized.endereco,
    contato: sanitized.contato,
    email: sanitized.email,
    site: sanitized.site,
    usarCoresPersonalizadas: sanitized.usarCoresPersonalizadas,
    corPrimaria: sanitized.corPrimaria,
    corSecundaria: sanitized.corSecundaria,
    logo: sanitized.logo,
    status: sanitized.status,
    ownerUid: currentUser.uid,
    createdBy: currentUser.uid,
  };
}

/**
 * Deletes a registered real estate agency from Firestore `/imobiliarias/{imobiliariaId}`.
 */
export async function deleteImobiliariaFirebase(id: string): Promise<void> {
  if (!isValidImobiliariaId(id)) {
    throw new Error("ID da imobiliária inválido.");
  }
  const docPath = `${IMOBILIARIAS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, IMOBILIARIAS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
