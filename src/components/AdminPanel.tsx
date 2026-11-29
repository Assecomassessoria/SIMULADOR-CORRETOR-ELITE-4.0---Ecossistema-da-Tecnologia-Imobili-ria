import { useState, useEffect, useRef } from "react";
import {
  Settings,
  X,
  Upload,
  Trash2,
  Eye,
  EyeOff,
  KeyRound,
  Users,
  MessageCircle,
  RefreshCw,
  Webhook,
  CheckCircle2,
  AlertCircle,
  Building2,
  Palette,
  RotateCcw,
  Database,
  Plus,
  Pencil,
  Check,
  Cloud,
  LogIn,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getAdminData, saveAdminData, AdminData, validatePassword, formatCRECI, resetSystem, changeAdminPassword, getMcmvRules, saveMcmvRules, DEFAULT_MCMV_RULES, type McmvRule } from "@/lib/eliteUtils";
import TabelaVendasManager from "./admin/TabelaVendasManager";
import {
  getCrmWebhooks,
  saveCrmWebhooks,
  testCrmWebhook,
  PROVIDER_META,
  type CrmProvider,
  type CrmWebhooksConfig,
} from "@/lib/crmWebhooks";
import { getStoredTenants, saveCustomTenant, applyTenantTheme, type TenantConfig } from "@/lib/tenant";
import {
  getImobiliariaConfig,
  saveImobiliariaConfig,
  clearImobiliariaConfig,
  hasImobiliariaData,
  EMPTY_IMOBILIARIA_CONFIG,
  DEFAULT_PRIMARY_HEX,
  DEFAULT_SECONDARY_HEX,
  isValidHexColor,
  type ImobiliariaConfig,
} from "@/lib/imobiliariaConfig";
import { useFirebaseAuth } from "@/contexts/FirebaseContext";
import {
  subscribeImobiliariasFirebase,
  saveImobiliariaFirebase,
  deleteImobiliariaFirebase,
  toImobiliariaConfig,
  type ImobiliariaFirebaseRecord,
  type ImobiliariaStatus,
} from "@/lib/imobiliariasFirebase";

const IMOBILIARIA_COLOR_PRESETS = [
  { label: "Padrão Elite", primary: DEFAULT_PRIMARY_HEX, secondary: DEFAULT_SECONDARY_HEX },
  { label: "Esmeralda", primary: "#064e3b", secondary: "#d97706" },
  { label: "Azul Royal", primary: "#1e3a8a", secondary: "#38bdf8" },
  { label: "Vinho", primary: "#7f1d1d", secondary: "#d4af37" },
  { label: "Grafite", primary: "#18181b", secondary: "#f59e0b" },
] as const;

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onDataUpdate: (data: AdminData) => void;
  isVisitor?: boolean;
}

export default function AdminPanel({ isOpen, onClose, onDataUpdate, isVisitor = false }: AdminPanelProps) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [adminPass, setAdminPass] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const { user, isAuthReady, isGoogleMaster, signInWithGoogle } = useFirebaseAuth();
  const [data, setData] = useState<AdminData>(getAdminData());
  const [imobCfg, setImobCfg] = useState<ImobiliariaConfig>(() => getImobiliariaConfig());
  const [imobStatus, setImobStatus] = useState<ImobiliariaStatus>("ativa");
  const [editingImobId, setEditingImobId] = useState<string | null>(null);
  const [firebaseImobs, setFirebaseImobs] = useState<ImobiliariaFirebaseRecord[]>([]);
  const [firebaseImobsLoading, setFirebaseImobsLoading] = useState(false);
  const [firebaseImobsSaving, setFirebaseImobsSaving] = useState(false);
  const [firebaseImobsError, setFirebaseImobsError] = useState<string | null>(null);
  const [imobSearch, setImobSearch] = useState("");
  const [confirmDeleteImobId, setConfirmDeleteImobId] = useState<string | null>(null);
  const [connectingFirebase, setConnectingFirebase] = useState(false);
  const [showImobConfig, setShowImobConfig] = useState(true);
  const empInputRef = useRef<HTMLInputElement>(null);
  const brokerInputRef = useRef<HTMLInputElement>(null);
  const imobLogoInputRef = useRef<HTMLInputElement>(null);

  // Change admin password state
  const [showChangePwd, setShowChangePwd] = useState(false);
  const [curAdminPwd, setCurAdminPwd] = useState("");
  const [newAdminPwd, setNewAdminPwd] = useState("");
  const [confirmAdminPwd, setConfirmAdminPwd] = useState("");
  const [showCur, setShowCur] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [changingPwd, setChangingPwd] = useState(false);

  // CRM Webhooks
  const [showCrm, setShowCrm] = useState(false);
  const [crmCfg, setCrmCfg] = useState<CrmWebhooksConfig>(() => getCrmWebhooks());
  const [crmTestResult, setCrmTestResult] = useState<Record<string, { ok: boolean; msg: string } | undefined>>({});
  const [crmTesting, setCrmTesting] = useState<CrmProvider | null>(null);

  // MCMV Dynamic motor state
  const [mcmvRules, setMcmvRules] = useState<McmvRule[]>([]);
  const [showMcmvConfig, setShowMcmvConfig] = useState(false);

  // Tenant states
  const [showTenantConfig, setShowTenantConfig] = useState(false);
  const [tenants, setTenants] = useState<TenantConfig[]>([]);
  const [activePreviewSlug, setActivePreviewSlug] = useState<string>(() => localStorage.getItem("tenant_preview_slug") || "");
  const [newTenantName, setNewTenantName] = useState("");
  const [newTenantSlug, setNewTenantSlug] = useState("");
  const [newTenantPrimary, setNewTenantPrimary] = useState("#000000");
  const [newTenantSecondary, setNewTenantSecondary] = useState("#ffffff");
  const [newTenantCreci, setNewTenantCreci] = useState("");
  const [newTenantPhone, setNewTenantPhone] = useState("");

  const updateCrm = (p: CrmProvider, patch: Partial<CrmWebhooksConfig[CrmProvider]>) => {
    setCrmCfg((prev) => {
      const next = { ...prev, [p]: { ...prev[p], ...patch } };
      saveCrmWebhooks(next);
      return next;
    });
  };

  const handleTestCrm = async (p: CrmProvider) => {
    setCrmTesting(p);
    setCrmTestResult((r) => ({ ...r, [p]: undefined }));
    const res = await testCrmWebhook(p, crmCfg[p]);
    setCrmTestResult((r) => ({
      ...r,
      [p]: res.ok
        ? { ok: true, msg: `OK (HTTP ${res.status})` }
        : { ok: false, msg: res.error || `HTTP ${res.status || "?"}` },
    }));
    setCrmTesting(null);
  };

  // Métricas (corretores ativos + tentativas WhatsApp)
  const [stats, setStats] = useState<{
    corretoresAtivos: number;
    pinsAtivos: number;
    whatsappTentativas: number;
    whatsappCorretoresUnicos: number;
    ultimasTentativas: Array<{ identifier: string; created_at: string; result_state: string | null }>;
  } | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  const loadStats = async () => {
    setStatsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-stats", { body: {} });
      if (!error && data) setStats(data);
    } finally {
      setStatsLoading(false);
    }
  };

  useEffect(() => {
    if (isLoggedIn && !isVisitor) void loadStats();
  }, [isLoggedIn, isVisitor]);

  const handleChangeAdminPwd = async () => {
    if (newAdminPwd.length < 6) {
      alert("A nova senha deve ter pelo menos 6 caracteres.");
      return;
    }
    if (newAdminPwd !== confirmAdminPwd) {
      alert("Confirmação não confere com a nova senha.");
      return;
    }
    setChangingPwd(true);
    try {
      const r = await changeAdminPassword(curAdminPwd, newAdminPwd);
      if (r.valid) {
        alert("Senha administrativa alterada com sucesso!");
        setCurAdminPwd("");
        setNewAdminPwd("");
        setConfirmAdminPwd("");
        setShowChangePwd(false);
      } else {
        alert(r.error || "Falha ao alterar senha.");
      }
    } finally {
      setChangingPwd(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setData(getAdminData());
      setImobCfg(getImobiliariaConfig());
      setImobStatus("ativa");
      setEditingImobId(null);
      setConfirmDeleteImobId(null);
      setFirebaseImobsError(null);
      setMcmvRules(getMcmvRules());
      setTenants(getStoredTenants());
      setAdminPass("");
      setLoginError(null);
      setShowAdminPass(false);
      // Visitors skip password, go directly to read-only view
      setIsLoggedIn(isVisitor ? true : false);
    }
  }, [isOpen, isVisitor]);

  useEffect(() => {
    if (!isOpen || !isLoggedIn || isVisitor || !isAuthReady || !user?.emailVerified) {
      setFirebaseImobs([]);
      setFirebaseImobsLoading(false);
      return;
    }

    setFirebaseImobsLoading(true);
    setFirebaseImobsError(null);
    const unsubscribe = subscribeImobiliariasFirebase(
      user,
      (records) => {
        setFirebaseImobs(records);
        setFirebaseImobsLoading(false);
      },
      (err) => {
        setFirebaseImobsLoading(false);
        setFirebaseImobsError(
          err.message.includes("Missing or insufficient permissions")
            ? "Sem permissão para listar imobiliárias com esta conta."
            : "Não foi possível carregar o cadastro de imobiliárias do Firebase.",
        );
      },
    );

    return () => unsubscribe();
  }, [isOpen, isLoggedIn, isVisitor, isAuthReady, user]);

  const handleAdminLogin = async () => {
    const trimmedPass = adminPass.trim();
    if (!trimmedPass) {
      setLoginError("Informe a senha administrativa para acessar o painel.");
      return;
    }
    setLoginError(null);
    setLoading(true);
    try {
      const result = await validatePassword(trimmedPass, "admin");
      if (result.valid) {
        setIsLoggedIn(true);
        setLoginError(null);
        toast.success("Acesso administrativo liberado.");
      } else {
        setLoginError("Senha administrativa incorreta.");
        toast.error("Senha administrativa incorreta.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleImobLogoUpload = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Selecione um arquivo de imagem válido (PNG, JPG, WebP ou SVG).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Logo muito grande. Tamanho máximo permitido: 5MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      if (base64) {
        setImobCfg((prev) => ({ ...prev, logo: base64 }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConnectFirebase = async () => {
    setConnectingFirebase(true);
    setFirebaseImobsError(null);
    try {
      const outcome = await signInWithGoogle();
      if (outcome.authorization.authorized) {
        toast.success("Conectado ao Firebase! Banco de imobiliárias liberado.");
      } else {
        toast.error(outcome.authorization.message || "Conta sem autorização para o banco Firebase.");
      }
    } catch {
      toast.error("Não foi possível conectar com o Google.");
    } finally {
      setConnectingFirebase(false);
    }
  };

  const handleSaveImobiliaria = async (options?: { applyLocally?: boolean; syncFirebase?: boolean }) => {
    const applyLocally = options?.applyLocally ?? true;
    const syncFirebase = options?.syncFirebase ?? Boolean(user?.emailVerified);

    if (
      imobCfg.usarCoresPersonalizadas &&
      (!isValidHexColor(imobCfg.corPrimaria) || !isValidHexColor(imobCfg.corSecundaria))
    ) {
      toast.error("Informe cores em formato hexadecimal válido (ex: #08142b).");
      return;
    }

    if (syncFirebase) {
      if (!user?.emailVerified) {
        toast.error("Conecte sua conta Google verificada para salvar no Firebase.");
        return;
      }
      setFirebaseImobsSaving(true);
      setFirebaseImobsError(null);
      try {
        const saved = await saveImobiliariaFirebase(
          {
            nome: imobCfg.nome,
            endereco: imobCfg.endereco,
            contato: imobCfg.contato,
            email: imobCfg.email,
            site: imobCfg.site,
            usarCoresPersonalizadas: imobCfg.usarCoresPersonalizadas,
            corPrimaria: imobCfg.corPrimaria,
            corSecundaria: imobCfg.corSecundaria,
            logo: imobCfg.logo,
            status: imobStatus,
          },
          user,
          { existingId: editingImobId, isAdminCaller: isGoogleMaster },
        );
        setEditingImobId(saved.id);

        if (applyLocally) {
          saveImobiliariaConfig(toImobiliariaConfig(saved));
          toast.success("Imobiliária salva no Firebase e aplicada ao painel!");
        } else {
          toast.success("Imobiliária cadastrada no banco de dados Firebase!");
        }
      } catch (err) {
        const raw = err instanceof Error ? err.message : "Erro ao salvar imobiliária no Firebase.";
        const friendly = raw.includes("Missing or insufficient permissions")
          ? "Sem permissão no Firebase para cadastrar este e-mail. Use uma conta Master/Admin ou o mesmo e-mail da sua conta."
          : raw;
        setFirebaseImobsError(friendly);
        toast.error(friendly);
      } finally {
        setFirebaseImobsSaving(false);
      }
      return;
    }

    if (applyLocally) {
      const ok = saveImobiliariaConfig(imobCfg);
      if (ok) {
        toast.success("Configuração da Imobiliária salva localmente e aplicada ao painel!");
      } else {
        toast.error("Não foi possível salvar. Tente reduzir o tamanho da logo.");
      }
    }
  };

  const handleEditFirebaseImob = (record: ImobiliariaFirebaseRecord) => {
    setImobCfg(toImobiliariaConfig(record));
    setImobStatus(record.status);
    setEditingImobId(record.id);
    setConfirmDeleteImobId(null);
    toast.info(`Editando imobiliária "${record.nome}".`);
  };

  const handleApplyFirebaseImob = (record: ImobiliariaFirebaseRecord) => {
    const cfg = toImobiliariaConfig(record);
    setImobCfg(cfg);
    setImobStatus(record.status);
    setEditingImobId(record.id);
    const ok = saveImobiliariaConfig(cfg);
    if (ok) {
      toast.success(`Marca "${record.nome}" aplicada ao painel!`);
    } else {
      toast.error("Não foi possível aplicar esta configuração localmente.");
    }
  };

  const handleDeleteFirebaseImob = async (record: ImobiliariaFirebaseRecord) => {
    try {
      await deleteImobiliariaFirebase(record.id);
      if (editingImobId === record.id) {
        setEditingImobId(null);
      }
      setConfirmDeleteImobId(null);
      toast.success(`Imobiliária "${record.nome}" removida do Firebase.`);
    } catch {
      toast.error("Não foi possível excluir a imobiliária do Firebase.");
    }
  };

  const handleNewImobiliariaForm = () => {
    setImobCfg({ ...EMPTY_IMOBILIARIA_CONFIG });
    setImobStatus("ativa");
    setEditingImobId(null);
    setConfirmDeleteImobId(null);
  };

  const handleResetImobiliaria = () => {
    clearImobiliariaConfig();
    setImobCfg({ ...EMPTY_IMOBILIARIA_CONFIG });
    setImobStatus("ativa");
    setEditingImobId(null);
    toast.info("Personalização removida. Padrão original do Simulador restaurado.");
  };

  const updateField = (key: keyof AdminData, value: string) => {
    // Input length limits
    const maxLengths: Partial<Record<keyof AdminData, number>> = {
      empName: 100,
      brokerName: 100,
      creci: 15,
      whatsapp: 20,
    };
    const max = maxLengths[key];
    if (max && value.length > max) return;

    const updated = { ...data, [key]: value };
    setData(updated);
    saveAdminData({ [key]: value });
    onDataUpdate(updated);
  };

  const handleImageUpload = (type: "imgEmp" | "imgBroker", file: File) => {
    if (!file.type.startsWith("image/")) return;
    if (file.size > 5 * 1024 * 1024) {
      alert("Imagem muito grande. Máximo 5MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      const updated = { ...data, [type]: base64 };
      setData(updated);
      saveAdminData({ [type]: base64 });
      onDataUpdate(updated);
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = async (type: "imgEmp" | "imgBroker") => {
    const pass = prompt("Digite a senha para remover a foto:");
    if (pass === null) return;
    const result = await validatePassword(pass, "remove_photo");
    if (result.valid) {
      const updated = { ...data, [type]: null };
      setData(updated);
      saveAdminData({ [type]: null });
      onDataUpdate(updated);
      alert("Foto removida com sucesso!");
    } else {
      alert("Senha incorreta!");
    }
  };

  const handleReset = async () => {
    const pass = prompt("ATENÇÃO: Isso apagará TODOS os dados.\nDigite a SENHA DE RESET para confirmar:");
    if (pass === null) return;
    const result = await validatePassword(pass, "reset");
    if (result.valid) {
      if (confirm("Tem certeza absoluta? Todos os dados serão deletados.")) {
        resetSystem();
        alert("Sistema resetado com sucesso!");
        location.reload();
      }
    } else {
      alert("Senha de reset incorreta!");
    }
  };

  const handleDrop = (type: "imgEmp" | "imgBroker") => (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleImageUpload(type, file);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center"
      style={{ background: "rgba(0, 31, 63, 0.95)" }}
    >
      <div className="bg-card w-[90%] max-w-xl max-h-[85vh] overflow-y-auto rounded-xl shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border sticky top-0 bg-card z-10">
          <h2 className="text-sm font-bold text-primary uppercase">Manutenção de Dados Empreendimento e Corretores</h2>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded transition-colors">
            <X className="w-5 h-5 text-destructive" />
          </button>
        </div>

        {!isLoggedIn ? (
          /* Admin Login */
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAdminLogin();
            }}
            className="p-6 space-y-4 text-center"
          >
            <p className="text-muted-foreground text-sm font-semibold">Acesso Protegido</p>
            <div className="relative">
              <input
                type={showAdminPass ? "text" : "password"}
                value={adminPass}
                onChange={(e) => {
                  setAdminPass(e.target.value);
                  if (loginError) setLoginError(null);
                }}
                placeholder="Senha Admin"
                autoComplete="current-password"
                maxLength={50}
                className="w-full px-4 py-3 pr-10 border border-border rounded-lg text-center focus:outline-none focus:ring-2 focus:ring-gold bg-background text-foreground"
              />
              <button
                type="button"
                onClick={() => setShowAdminPass(!showAdminPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
                tabIndex={-1}
                aria-label={showAdminPass ? "Ocultar senha" : "Mostrar senha"}
              >
                {showAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {loginError && (
              <div
                role="alert"
                className="flex items-center justify-center gap-1.5 text-xs font-semibold text-destructive bg-destructive/10 border border-destructive/30 rounded-lg px-3 py-2"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-primary text-gold font-bold uppercase hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {loading ? "Verificando..." : "Acessar Painel"}
            </button>
          </form>
        ) : (
          /* Admin Panel */
          <div
            className={`p-4 space-y-5 ${isVisitor ? "[&_input]:pointer-events-none [&_input]:opacity-70 [&_button]:pointer-events-none [&_button]:opacity-70" : ""}`}
          >
            {!isVisitor && (
              <div className="rounded-lg border border-gold/30 bg-primary/5 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-primary uppercase">Métricas da Plataforma</h3>
                  <button
                    onClick={loadStats}
                    disabled={statsLoading}
                    className="p-1 text-primary/70 hover:text-primary transition-colors"
                    title="Atualizar"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${statsLoading ? "animate-spin" : ""}`} />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <StatBox
                    icon={<Users className="w-4 h-4" />}
                    label="Corretores ativos"
                    value={stats?.corretoresAtivos ?? 0}
                    subtitle={`${stats?.pinsAtivos ?? 0} PINs ativos`}
                  />
                  <StatBox
                    icon={<MessageCircle className="w-4 h-4 text-emerald-600" />}
                    label="Tentativas WhatsApp"
                    value={stats?.whatsappTentativas ?? 0}
                    subtitle={`${stats?.whatsappCorretoresUnicos ?? 0} corretores únicos`}
                  />
                </div>
                {stats?.ultimasTentativas && stats.ultimasTentativas.length > 0 && (
                  <details className="text-[10px] text-muted-foreground">
                    <summary className="cursor-pointer hover:text-primary">Últimas tentativas</summary>
                    <ul className="mt-1 space-y-0.5 font-mono">
                      {stats.ultimasTentativas.map((t, i) => (
                        <li key={i} className="truncate">
                          {new Date(t.created_at).toLocaleString("pt-BR")} · {t.identifier}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            )}

            {/* Configuração da Imobiliária (Personalização) */}
            <div className="border-2 border-gold/50 rounded-lg p-4 space-y-3 bg-primary/[0.02]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-primary uppercase flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-gold shrink-0" />
                  Configuração da Imobiliária (Personalização)
                </h3>
                <button
                  type="button"
                  onClick={() => setShowImobConfig((v) => !v)}
                  className="text-[10px] text-primary underline hover:text-gold shrink-0"
                >
                  {showImobConfig ? "Fechar" : "Abrir"}
                </button>
              </div>

              {showImobConfig && (
                <div className="space-y-3 pt-1">
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Opcional: preencha somente se desejar personalizar o simulador com a marca da sua imobiliária.
                    Enquanto estiver em branco, o sistema mantém integralmente o visual e o nome padrão{" "}
                    <strong>Simulador Corretor de Elite 4.0 — Venda Segura</strong>.
                  </p>

                  <AdminInput
                    label="Nome da Imobiliária"
                    value={imobCfg.nome}
                    onChange={(v) => !isVisitor && setImobCfg((prev) => ({ ...prev, nome: v }))}
                    placeholder="Ex: Prime Imóveis & Consultoria"
                  />

                  <AdminInput
                    label="Endereço"
                    value={imobCfg.endereco}
                    onChange={(v) => !isVisitor && setImobCfg((prev) => ({ ...prev, endereco: v }))}
                    placeholder="Ex: Av. Paulista, 1000 - São Paulo/SP"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <AdminInput
                      label="Contato"
                      value={imobCfg.contato}
                      onChange={(v) => !isVisitor && setImobCfg((prev) => ({ ...prev, contato: v }))}
                      placeholder="(11) 99999-9999"
                    />
                    <AdminInput
                      label="Email"
                      value={imobCfg.email}
                      onChange={(v) => !isVisitor && setImobCfg((prev) => ({ ...prev, email: v }))}
                      placeholder="contato@imobiliaria.com.br"
                    />
                  </div>

                  <AdminInput
                    label="Site"
                    value={imobCfg.site}
                    onChange={(v) => !isVisitor && setImobCfg((prev) => ({ ...prev, site: v }))}
                    placeholder="https://www.suaimobiliaria.com.br"
                  />

                  {/* Ajuste de Cores */}
                  <div className="rounded-lg border border-border bg-background/60 p-3 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-xs font-bold text-primary cursor-pointer">
                        <input
                          type="checkbox"
                          checked={imobCfg.usarCoresPersonalizadas}
                          onChange={(e) =>
                            !isVisitor &&
                            setImobCfg((prev) => ({
                              ...prev,
                              usarCoresPersonalizadas: e.target.checked,
                            }))
                          }
                          className="accent-gold w-4 h-4"
                        />
                        <Palette className="w-3.5 h-3.5 text-gold" />
                        Ajuste de Cores da Imobiliária
                      </label>
                      <span className="text-[10px] font-semibold text-muted-foreground">
                        {imobCfg.usarCoresPersonalizadas ? "Personalizado" : "Padrão Elite"}
                      </span>
                    </div>

                    {imobCfg.usarCoresPersonalizadas && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] font-bold text-primary uppercase mb-1">
                              Cor Primária (Cabeçalho e Menu)
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                aria-label="Selecionar cor primária da imobiliária"
                                value={isValidHexColor(imobCfg.corPrimaria) ? imobCfg.corPrimaria : DEFAULT_PRIMARY_HEX}
                                onChange={(e) =>
                                  setImobCfg((prev) => ({ ...prev, corPrimaria: e.target.value }))
                                }
                                className="w-9 h-9 rounded border border-border cursor-pointer bg-transparent p-0.5 shrink-0"
                              />
                              <input
                                type="text"
                                aria-label="Código hexadecimal da cor primária"
                                maxLength={7}
                                value={imobCfg.corPrimaria}
                                onChange={(e) =>
                                  setImobCfg((prev) => ({ ...prev, corPrimaria: e.target.value }))
                                }
                                placeholder="#08142b"
                                className="w-full px-2.5 py-2 border border-border rounded text-xs font-mono bg-card text-foreground focus:outline-none focus:ring-1 focus:ring-gold"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-primary uppercase mb-1">
                              Cor Secundária (Destaques e Botões)
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                aria-label="Selecionar cor secundária da imobiliária"
                                value={isValidHexColor(imobCfg.corSecundaria) ? imobCfg.corSecundaria : DEFAULT_SECONDARY_HEX}
                                onChange={(e) =>
                                  setImobCfg((prev) => ({ ...prev, corSecundaria: e.target.value }))
                                }
                                className="w-9 h-9 rounded border border-border cursor-pointer bg-transparent p-0.5 shrink-0"
                              />
                              <input
                                type="text"
                                aria-label="Código hexadecimal da cor secundária"
                                maxLength={7}
                                value={imobCfg.corSecundaria}
                                onChange={(e) =>
                                  setImobCfg((prev) => ({ ...prev, corSecundaria: e.target.value }))
                                }
                                placeholder="#c8a146"
                                className="w-full px-2.5 py-2 border border-border rounded text-xs font-mono bg-card text-foreground focus:outline-none focus:ring-1 focus:ring-gold"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Quick color presets */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-semibold text-muted-foreground mr-1">
                            Sugestões:
                          </span>
                          {IMOBILIARIA_COLOR_PRESETS.map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() =>
                                setImobCfg((prev) => ({
                                  ...prev,
                                  corPrimaria: preset.primary,
                                  corSecundaria: preset.secondary,
                                }))
                              }
                              className="flex items-center gap-1.5 px-2 py-1 rounded border border-border bg-card hover:border-gold text-[10px] font-semibold text-foreground transition-colors"
                            >
                              <span
                                className="w-3 h-3 rounded-sm border border-black/15"
                                style={{ backgroundColor: preset.primary }}
                              />
                              <span
                                className="w-3 h-3 rounded-sm border border-black/15"
                                style={{ backgroundColor: preset.secondary }}
                              />
                              {preset.label}
                            </button>
                          ))}
                        </div>

                        {/* Live Header Preview */}
                        <div
                          className="rounded-lg px-3 py-2.5 flex items-center gap-2.5 border-b-2"
                          style={{
                            backgroundColor: isValidHexColor(imobCfg.corPrimaria)
                              ? imobCfg.corPrimaria
                              : DEFAULT_PRIMARY_HEX,
                            borderBottomColor: isValidHexColor(imobCfg.corSecundaria)
                              ? imobCfg.corSecundaria
                              : DEFAULT_SECONDARY_HEX,
                          }}
                        >
                          {imobCfg.logo && (
                            <img
                              src={imobCfg.logo}
                              alt="Prévia da logo"
                              className="h-8 max-w-[90px] object-contain rounded bg-white/95 p-0.5 shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div
                              className="text-xs font-bold uppercase truncate"
                              style={{
                                color: isValidHexColor(imobCfg.corSecundaria)
                                  ? imobCfg.corSecundaria
                                  : DEFAULT_SECONDARY_HEX,
                              }}
                            >
                              {imobCfg.nome.trim() || "Simulador Corretor de Elite 4.0"}
                            </div>
                            <div className="text-[9px] text-white/80 uppercase tracking-wider truncate">
                              {imobCfg.contato.trim() || imobCfg.site.trim() || "Prévia do topo do painel"}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Logo da Imobiliária */}
                  {!isVisitor && (
                    <div className="space-y-2">
                      <label className="block text-[10px] font-bold text-primary uppercase">
                        Logo da Imobiliária (exibida no topo do painel no lugar de Simulador Corretor de Elite 4.0 / Venda Segura)
                      </label>
                      <div
                        className="border-2 border-dashed border-gold/40 rounded-lg p-3.5 text-center cursor-pointer hover:bg-gold/5 transition-colors"
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          const file = e.dataTransfer.files[0];
                          if (file) handleImobLogoUpload(file);
                        }}
                        onClick={() => imobLogoInputRef.current?.click()}
                      >
                        <Upload className="w-5 h-5 mx-auto text-gold/60 mb-1" />
                        <p className="text-xs text-muted-foreground">
                          Clique ou arraste a logo da imobiliária (PNG, JPG, WebP ou SVG)
                        </p>
                        <input
                          ref={imobLogoInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleImobLogoUpload(file);
                            e.target.value = "";
                          }}
                        />
                      </div>

                      {imobCfg.logo && (
                        <div className="flex items-center gap-3 p-2 rounded-lg border border-border bg-card">
                          <img
                            src={imobCfg.logo}
                            alt="Logo da Imobiliária"
                            className="h-12 max-w-[140px] object-contain rounded bg-white p-1 border border-border"
                          />
                          <button
                            type="button"
                            onClick={() => setImobCfg((prev) => ({ ...prev, logo: null }))}
                            className="ml-auto px-2.5 py-1.5 rounded text-xs font-semibold text-destructive hover:bg-destructive/10 flex items-center gap-1 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remover Logo
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {!isVisitor && (
                    <div className="space-y-3 pt-1">
                      {editingImobId && (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-gold/40 bg-gold/10 px-3 py-2 text-[11px]">
                          <span className="font-semibold text-primary">
                            Editando cadastro no Firebase: <strong>{imobCfg.nome || editingImobId}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={handleNewImobiliariaForm}
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-primary underline hover:text-gold shrink-0"
                          >
                            <Plus className="w-3 h-3" />
                            Novo Cadastro
                          </button>
                        </div>
                      )}

                      {user?.emailVerified && isGoogleMaster && (
                        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background/60 px-3 py-2">
                          <span className="text-[10px] font-bold uppercase text-primary">
                            Status do Cadastro (Firebase)
                          </span>
                          <div className="flex items-center gap-1.5">
                            {(["ativa", "inativa"] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setImobStatus(st)}
                                className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase transition-colors ${
                                  imobStatus === st
                                    ? st === "ativa"
                                      ? "bg-emerald-600 text-white"
                                      : "bg-destructive text-white"
                                    : "bg-card border border-border text-muted-foreground hover:text-primary"
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2">
                        {user?.emailVerified ? (
                          <>
                            <button
                              type="button"
                              disabled={firebaseImobsSaving}
                              onClick={() => void handleSaveImobiliaria({ applyLocally: true, syncFirebase: true })}
                              className="flex-1 min-h-[38px] px-4 py-2 rounded-lg bg-primary text-gold font-bold text-xs uppercase hover:opacity-90 transition-opacity disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                            >
                              <Cloud className="w-3.5 h-3.5" />
                              {firebaseImobsSaving
                                ? "Salvando no Firebase..."
                                : editingImobId
                                  ? "Atualizar no Firebase & Aplicar"
                                  : "Salvar no Firebase & Aplicar"}
                            </button>
                            <button
                              type="button"
                              disabled={firebaseImobsSaving}
                              onClick={() => void handleSaveImobiliaria({ applyLocally: false, syncFirebase: true })}
                              className="min-h-[38px] px-3 py-2 rounded-lg border border-primary/40 bg-card text-primary hover:bg-primary/5 text-xs font-bold uppercase transition-colors disabled:opacity-50 inline-flex items-center gap-1.5"
                              title="Cadastra ou atualiza a imobiliária no banco de dados Firebase sem alterar o visual atual deste dispositivo"
                            >
                              <Database className="w-3.5 h-3.5 text-gold" />
                              Apenas Cadastrar
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleSaveImobiliaria({ applyLocally: true, syncFirebase: false })}
                            className="flex-1 min-h-[38px] px-4 py-2 rounded-lg bg-primary text-gold font-bold text-xs uppercase hover:opacity-90 transition-opacity"
                          >
                            Salvar Configuração Local
                          </button>
                        )}
                        {hasImobiliariaData(imobCfg) && (
                          <button
                            type="button"
                            onClick={handleResetImobiliaria}
                            className="min-h-[38px] px-3 py-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-destructive hover:border-destructive/40 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Restaurar Padrão
                          </button>
                        )}
                      </div>

                      {/* Banco de Dados Firebase — Imobiliárias Cadastradas */}
                      <div className="rounded-lg border border-gold/40 bg-card p-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-primary uppercase">
                            <Database className="w-3.5 h-3.5 text-gold shrink-0" />
                            <span>Banco de Dados Firebase — Imobiliárias</span>
                          </div>
                          {user?.emailVerified && (
                            <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-500/10 border border-emerald-500/30 rounded px-2 py-0.5">
                              {firebaseImobs.length} {firebaseImobs.length === 1 ? "cadastro" : "cadastros"}
                            </span>
                          )}
                        </div>

                        {!user?.emailVerified ? (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md bg-muted/60 p-2.5">
                            <p className="text-[11px] text-muted-foreground">
                              Conecte sua conta Google verificada para salvar, listar e gerenciar o cadastro de
                              imobiliárias na nuvem (Firebase Firestore).
                            </p>
                            <button
                              type="button"
                              disabled={connectingFirebase}
                              onClick={() => void handleConnectFirebase()}
                              className="px-3 py-2 rounded-lg bg-primary text-gold font-bold text-[11px] uppercase hover:opacity-90 transition-opacity disabled:opacity-50 inline-flex items-center justify-center gap-1.5 shrink-0"
                            >
                              <LogIn className="w-3.5 h-3.5" />
                              {connectingFirebase ? "Conectando..." : "Conectar Google"}
                            </button>
                          </div>
                        ) : (
                          <>
                            {firebaseImobsError && (
                              <div className="flex items-center gap-1.5 text-[11px] text-destructive bg-destructive/10 border border-destructive/30 rounded px-2.5 py-1.5">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>{firebaseImobsError}</span>
                              </div>
                            )}

                            {firebaseImobs.length >= 4 && (
                              <input
                                type="text"
                                value={imobSearch}
                                onChange={(e) => setImobSearch(e.target.value)}
                                placeholder="Filtrar imobiliárias por nome ou e-mail..."
                                className="w-full px-2.5 py-1.5 border border-border rounded text-xs bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-gold"
                              />
                            )}

                            {firebaseImobsLoading ? (
                              <p className="text-[11px] text-muted-foreground py-2 text-center">
                                Carregando imobiliárias do Firebase...
                              </p>
                            ) : firebaseImobs.length === 0 ? (
                              <p className="text-[11px] text-muted-foreground py-2 text-center">
                                Nenhuma imobiliária cadastrada no Firebase ainda. Preencha os dados acima e clique em{" "}
                                <strong>Salvar no Firebase</strong>.
                              </p>
                            ) : (
                              <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                                {firebaseImobs
                                  .filter((item) => {
                                    const term = imobSearch.trim().toLowerCase();
                                    if (!term) return true;
                                    return (
                                      item.nome.toLowerCase().includes(term) ||
                                      item.email.toLowerCase().includes(term) ||
                                      (item.contato || "").toLowerCase().includes(term)
                                    );
                                  })
                                  .map((item) => {
                                    const isEditing = editingImobId === item.id;
                                    const isConfirmingDelete = confirmDeleteImobId === item.id;
                                    return (
                                      <div
                                        key={item.id}
                                        className={`rounded-lg border p-2.5 flex flex-col gap-2 transition-colors ${
                                          isEditing
                                            ? "border-gold bg-gold/5"
                                            : "border-border bg-background/60"
                                        }`}
                                      >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                          {item.logo ? (
                                            <img
                                              src={item.logo}
                                              alt={item.nome}
                                              className="w-9 h-9 rounded object-contain bg-white border border-border p-0.5 shrink-0"
                                            />
                                          ) : (
                                            <div
                                              className="w-9 h-9 rounded flex items-center justify-center shrink-0 border border-border"
                                              style={{
                                                backgroundColor: item.usarCoresPersonalizadas
                                                  ? item.corPrimaria
                                                  : DEFAULT_PRIMARY_HEX,
                                                color: item.usarCoresPersonalizadas
                                                  ? item.corSecundaria
                                                  : DEFAULT_SECONDARY_HEX,
                                              }}
                                            >
                                              <Building2 className="w-4 h-4" />
                                            </div>
                                          )}
                                          <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5">
                                              <span className="text-xs font-bold text-primary truncate">
                                                {item.nome}
                                              </span>
                                              <span
                                                className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                                  item.status === "ativa"
                                                    ? "bg-emerald-500/15 text-emerald-700"
                                                    : "bg-muted text-muted-foreground"
                                                }`}
                                              >
                                                {item.status}
                                              </span>
                                            </div>
                                            <p className="text-[10px] text-muted-foreground truncate">
                                              {item.email}
                                              {item.contato ? ` · ${item.contato}` : ""}
                                            </p>
                                          </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => handleApplyFirebaseImob(item)}
                                            className="px-2.5 py-1 rounded bg-primary text-gold text-[10px] font-bold uppercase hover:opacity-90 inline-flex items-center gap-1"
                                          >
                                            <Check className="w-3 h-3" />
                                            Aplicar no Painel
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleEditFirebaseImob(item)}
                                            className="px-2.5 py-1 rounded border border-border bg-card text-primary hover:border-gold text-[10px] font-semibold inline-flex items-center gap-1"
                                          >
                                            <Pencil className="w-3 h-3" />
                                            Editar
                                          </button>
                                          {isConfirmingDelete ? (
                                            <div className="ml-auto flex items-center gap-1">
                                              <button
                                                type="button"
                                                onClick={() => void handleDeleteFirebaseImob(item)}
                                                className="px-2 py-1 rounded bg-destructive text-white text-[10px] font-bold"
                                              >
                                                Confirmar Exclusão
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setConfirmDeleteImobId(null)}
                                                className="px-2 py-1 rounded border border-border text-[10px] text-muted-foreground"
                                              >
                                                Cancelar
                                              </button>
                                            </div>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => setConfirmDeleteImobId(item.id)}
                                              className="ml-auto px-2 py-1 rounded text-[10px] font-semibold text-destructive hover:bg-destructive/10 inline-flex items-center gap-1"
                                            >
                                              <Trash2 className="w-3 h-3" />
                                              Excluir
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <h3 className="text-xs font-bold text-primary uppercase border-b border-gold/30 pb-2">
              Dados do Corretor & Empreendimento
              {isVisitor && <span className="ml-2 text-amber-500 text-[9px]">(SOMENTE VISUALIZAÇÃO)</span>}
            </h3>

            <div className="space-y-3">
              <AdminInput
                label="Nome do Empreendimento"
                value={data.empName}
                onChange={(v) => !isVisitor && updateField("empName", v)}
              />
              <AdminInput
                label="Nome do Corretor"
                value={data.brokerName}
                onChange={(v) => !isVisitor && updateField("brokerName", v)}
              />
              <AdminInput
                label="CRECI/SP"
                value={data.creci}
                onChange={(v) => !isVisitor && updateField("creci", formatCRECI(v))}
              />
              <AdminInput
                label="WhatsApp"
                value={data.whatsapp}
                onChange={(v) => !isVisitor && updateField("whatsapp", v)}
                placeholder="(00) 00000-0000"
              />
            </div>

            {!isVisitor && (
              <>
                <h3 className="text-xs font-bold text-primary uppercase border-b border-gold/30 pb-2 mt-6">
                  Gestão de Imagens (Upload)
                </h3>

                {/* Emp Image */}
                <DropZone
                  label="Foto do Empreendimento"
                  image={data.imgEmp}
                  onDrop={handleDrop("imgEmp")}
                  onFileSelect={(f) => handleImageUpload("imgEmp", f)}
                  onRemove={() => handleRemovePhoto("imgEmp")}
                  inputRef={empInputRef}
                />

                {/* Broker Image */}
                <DropZone
                  label="Foto do Corretor"
                  image={data.imgBroker}
                  onDrop={handleDrop("imgBroker")}
                  onFileSelect={(f) => handleImageUpload("imgBroker", f)}
                  onRemove={() => handleRemovePhoto("imgBroker")}
                  inputRef={brokerInputRef}
                />

                <div className="bg-muted rounded-lg p-3 text-xs text-muted-foreground">
                  <strong>Nota:</strong> As imagens são salvas localmente nesta sessão.
                </div>

                <div className="mt-6">
                  <TabelaVendasManager adminPassword={adminPass} />
                </div>



                {/* Reset */}
                {/* Change Admin Password */}
                <div className="border-2 border-gold/40 rounded-lg p-4 space-y-3 mt-6">
                  <div className="flex items-center justify-between">
                    <h4 className="text-primary font-bold text-xs uppercase flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-gold" />
                      Alterar Senha Administrativa
                    </h4>
                    <button
                      onClick={() => setShowChangePwd((v) => !v)}
                      className="text-[10px] text-primary underline hover:text-gold"
                    >
                      {showChangePwd ? "Fechar" : "Abrir"}
                    </button>
                  </div>
                  {showChangePwd && (
                    <div className="space-y-2">
                      <p className="text-[10px] text-muted-foreground">
                        Define uma nova senha master que substitui a senha administrativa atual em todo o sistema.
                      </p>
                      <div className="relative">
                        <input
                          type={showCur ? "text" : "password"}
                          value={curAdminPwd}
                          onChange={(e) => setCurAdminPwd(e.target.value)}
                          placeholder="Senha atual"
                          maxLength={50}
                          className="w-full px-3 py-2 pr-9 border border-border rounded text-sm focus:outline-none focus:ring-1 focus:ring-gold bg-card"
                        />
                        <button type="button" onClick={() => setShowCur(!showCur)} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground" tabIndex={-1}>
                          {showCur ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          type={showNew ? "text" : "password"}
                          value={newAdminPwd}
                          onChange={(e) => setNewAdminPwd(e.target.value)}
                          placeholder="Nova senha (mín. 6 caracteres)"
                          maxLength={50}
                          className="w-full px-3 py-2 pr-9 border border-border rounded text-sm focus:outline-none focus:ring-1 focus:ring-gold bg-card"
                        />
                        <button type="button" onClick={() => setShowNew(!showNew)} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground" tabIndex={-1}>
                          {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      <input
                        type={showNew ? "text" : "password"}
                        value={confirmAdminPwd}
                        onChange={(e) => setConfirmAdminPwd(e.target.value)}
                        placeholder="Confirmar nova senha"
                        maxLength={50}
                        className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-1 focus:ring-gold bg-card"
                      />
                      <button
                        onClick={handleChangeAdminPwd}
                        disabled={changingPwd || !curAdminPwd || !newAdminPwd}
                        className="w-full py-2 rounded bg-primary text-gold font-bold text-xs uppercase hover:opacity-90 disabled:opacity-50"
                      >
                        {changingPwd ? "Alterando..." : "Confirmar Alteração"}
                      </button>
                    </div>
                  )}
                </div>

                {/* CRM Webhooks */}
                <div className="border-2 border-gold/40 rounded-lg p-4 space-y-3 mt-6">
                  <div className="flex items-center justify-between">
                    <h4 className="text-primary font-bold text-xs uppercase flex items-center gap-2">
                      <Webhook className="w-4 h-4 text-gold" />
                      Integração CRM (Webhooks)
                    </h4>
                    <button
                      onClick={() => setShowCrm((v) => !v)}
                      className="text-[10px] text-primary underline hover:text-gold"
                    >
                      {showCrm ? "Fechar" : "Abrir"}
                    </button>
                  </div>
                  {showCrm && (
                    <div className="space-y-4">
                      <p className="text-[10px] text-muted-foreground">
                        Quando ativado, cada lead cadastrado/atualizado no CRM Elite é enviado automaticamente
                        para o(s) sistema(s) externo(s). Configurações ficam salvas neste dispositivo.
                      </p>
                      {(["cvcrm", "anapro", "custom"] as CrmProvider[]).map((p) => {
                        const c = crmCfg[p];
                        const meta = PROVIDER_META[p];
                        const result = crmTestResult[p];
                        return (
                          <div key={p} className="border border-border rounded-lg p-3 space-y-2 bg-card">
                            <div className="flex items-center justify-between gap-2">
                              <label className="flex items-center gap-2 text-xs font-bold text-primary cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={c.enabled}
                                  onChange={(e) => updateCrm(p, { enabled: e.target.checked })}
                                  className="accent-gold"
                                />
                                {meta.name}
                              </label>
                              {c.enabled && (
                                <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 border border-emerald-500/40">
                                  ATIVO
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-muted-foreground">{meta.hint}</p>
                            {p === "custom" && (
                              <input
                                type="text"
                                placeholder="Nome do CRM (opcional)"
                                value={c.label || ""}
                                onChange={(e) => updateCrm(p, { label: e.target.value })}
                                className="w-full px-2 py-1.5 border border-border rounded text-xs bg-background"
                              />
                            )}
                            <input
                              type="url"
                              placeholder="https://seu-crm.com/webhook/leads"
                              value={c.url}
                              onChange={(e) => updateCrm(p, { url: e.target.value })}
                              className="w-full px-2 py-1.5 border border-border rounded text-xs bg-background font-mono"
                            />
                            <input
                              type="text"
                              placeholder="Token / API Key (opcional — enviado como Bearer)"
                              value={c.token || ""}
                              onChange={(e) => updateCrm(p, { token: e.target.value })}
                              className="w-full px-2 py-1.5 border border-border rounded text-xs bg-background font-mono"
                            />
                            <div className="flex items-center justify-between gap-2">
                              <button
                                onClick={() => handleTestCrm(p)}
                                disabled={!c.url || crmTesting === p}
                                className="px-3 py-1.5 rounded bg-primary text-gold font-bold text-[10px] uppercase hover:opacity-90 disabled:opacity-40"
                              >
                                {crmTesting === p ? "Enviando..." : "Testar Webhook"}
                              </button>
                              {result && (
                                <span
                                  className={`text-[10px] flex items-center gap-1 font-semibold ${
                                    result.ok ? "text-emerald-600" : "text-destructive"
                                  }`}
                                >
                                  {result.ok ? (
                                    <CheckCircle2 className="w-3 h-3" />
                                  ) : (
                                    <AlertCircle className="w-3 h-3" />
                                  )}
                                  {result.msg}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Tabela de Juros Efetivos e Regras do MCMV */}
                <div className="border-2 border-gold/40 rounded-lg p-4 space-y-3 mt-6">
                  <div className="flex items-center justify-between">
                    <h4 className="text-primary font-bold text-xs uppercase flex items-center gap-2">
                      <Settings className="w-4 h-4 text-gold" />
                      Motor de Cálculo e Regras do MCMV
                    </h4>
                    <button
                      onClick={() => setShowMcmvConfig((v) => !v)}
                      className="text-[10px] text-primary underline hover:text-gold"
                    >
                      {showMcmvConfig ? "Fechar" : "Abrir"}
                    </button>
                  </div>
                  {showMcmvConfig && (
                    <div className="space-y-4">
                      <p className="text-[10px] text-muted-foreground leading-relaxed">
                        Ajuste os limites de renda familiar, as taxas de juros (nominais) mínimas/máximas ao ano, limite máximo do imóvel e subsídio para cada Faixa do MCMV. O motor de cálculo utilizará estes dados para simulações automáticas e proporcionais.
                      </p>
                      
                      <div className="space-y-4">
                        {mcmvRules.map((rule, idx) => (
                          <div key={idx} className="bg-card border border-border/60 rounded-lg p-3 space-y-3 shadow-inner">
                            <div className="flex items-center justify-between border-b border-border/40 pb-1.5">
                              <span className="text-xs font-black text-gold uppercase tracking-wide">
                                {rule.faixa}
                              </span>
                              <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-bold">
                                MCMV Regime
                              </span>
                            </div>
                            
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                              {/* Renda Familiar Limite */}
                              <div>
                                <label className="block text-[9px] font-bold text-muted-foreground uppercase mb-0.5">
                                  Renda Limite (R$)
                                </label>
                                <input
                                  type="number"
                                  step="0.01"
                                  value={rule.rendaMax}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value) || 0;
                                    const next = [...mcmvRules];
                                    next[idx].rendaMax = val;
                                    // Cascade next faixa's rendaMin
                                    if (idx < next.length - 1) {
                                      next[idx + 1].rendaMin = +(val + 0.01).toFixed(2);
                                    }
                                    setMcmvRules(next);
                                  }}
                                  className="w-full px-2 py-1 border border-border rounded text-xs bg-background font-mono text-white focus:outline-none focus:ring-1 focus:ring-gold"
                                />
                              </div>

                              {/* Taxa Nominal Mínima */}
                              <div>
                                <label className="block text-[9px] font-bold text-muted-foreground uppercase mb-0.5">
                                  Taxa Nominal Mín (% a.a.)
                                </label>
                                <input
                                  type="number"
                                  step="0.01"
                                  value={rule.taxaMin}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value) || 0;
                                    const next = [...mcmvRules];
                                    next[idx].taxaMin = val;
                                    setMcmvRules(next);
                                  }}
                                  className="w-full px-2 py-1 border border-border rounded text-xs bg-background font-mono text-white focus:outline-none focus:ring-1 focus:ring-gold"
                                />
                              </div>

                              {/* Taxa Nominal Máxima */}
                              <div>
                                <label className="block text-[9px] font-bold text-muted-foreground uppercase mb-0.5">
                                  Taxa Nominal Máx (% a.a.)
                                </label>
                                <input
                                  type="number"
                                  step="0.01"
                                  value={rule.taxaMax}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value) || 0;
                                    const next = [...mcmvRules];
                                    next[idx].taxaMax = val;
                                    setMcmvRules(next);
                                  }}
                                  className="w-full px-2 py-1 border border-border rounded text-xs bg-background font-mono text-white focus:outline-none focus:ring-1 focus:ring-gold"
                                />
                              </div>

                              {/* Limite do Imóvel */}
                              <div>
                                <label className="block text-[9px] font-bold text-muted-foreground uppercase mb-0.5">
                                  Teto do Imóvel (R$)
                                </label>
                                <input
                                  type="number"
                                  step="1000"
                                  value={rule.limiteImovelMax}
                                  onChange={(e) => {
                                    const val = parseInt(e.target.value) || 0;
                                    const next = [...mcmvRules];
                                    next[idx].limiteImovelMax = val;
                                    setMcmvRules(next);
                                  }}
                                  className="w-full px-2 py-1 border border-border rounded text-xs bg-background font-mono text-white focus:outline-none focus:ring-1 focus:ring-gold"
                                />
                              </div>

                              {/* Subsídio Máximo */}
                              <div className="col-span-2 sm:col-span-1">
                                <label className="block text-[9px] font-bold text-muted-foreground uppercase mb-0.5">
                                  Subsídio Máximo (R$)
                                </label>
                                <input
                                  type="number"
                                  step="1000"
                                  value={rule.subsidioMax}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value) || 0;
                                    const next = [...mcmvRules];
                                    next[idx].subsidioMax = val;
                                    setMcmvRules(next);
                                  }}
                                  className="w-full px-2 py-1 border border-border rounded text-xs bg-background font-mono text-white focus:outline-none focus:ring-1 focus:ring-gold"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            saveMcmvRules(mcmvRules);
                            alert("Parâmetros do motor de cálculo MCMV salvos com sucesso! As alterações já estão ativas nos simuladores.");
                          }}
                          className="flex-1 py-2 bg-primary text-gold font-bold text-xs uppercase rounded hover:opacity-90 transition-opacity"
                        >
                          Salvar Parâmetros
                        </button>
                        <button
                          onClick={() => {
                            if (confirm("Deseja restaurar as taxas e regras padrão do MCMV (conforme tabela legal original)?")) {
                              setMcmvRules(DEFAULT_MCMV_RULES);
                              saveMcmvRules(DEFAULT_MCMV_RULES);
                              alert("Parâmetros originais restaurados com sucesso!");
                            }
                          }}
                          className="px-3 py-2 bg-[#2d3139] text-slate-300 font-bold text-xs uppercase rounded hover:bg-[#3d434f] transition-colors border border-border"
                        >
                          Restaurar Padrão
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Customização de Imobiliárias / Multi-Tenant */}
                <div className="border-2 border-gold/40 rounded-lg p-4 space-y-3 mt-6">
                  <div className="flex items-center justify-between">
                    <h4 className="text-primary font-bold text-xs uppercase flex items-center gap-2">
                      <Users className="w-4 h-4 text-gold" />
                      Multi-Tenant / Customização de Imobiliárias
                    </h4>
                    <button
                      onClick={() => setShowTenantConfig((v) => !v)}
                      className="text-[10px] text-primary underline hover:text-gold"
                    >
                      {showTenantConfig ? "Fechar" : "Abrir"}
                    </button>
                  </div>
                  {showTenantConfig && (
                    <div className="space-y-4">
                      <p className="text-[10px] text-muted-foreground leading-relaxed">
                        Customize a ferramenta com as cores e a marca da Imobiliária parceira. O sistema aplicará dinamicamente as identidades visuais de forma isolada ao acessar o subdomínio correspondente ou selecionando um simulador de preview abaixo.
                      </p>

                      {/* Simulador de Subdomínio / Preview Ativo */}
                      <div className="bg-muted border border-border/60 rounded-lg p-3 space-y-2">
                        <label className="block text-[10px] font-bold text-primary uppercase">
                          Simulador de Subdomínio (Ambiente de Demonstração / Preview)
                        </label>
                        <select
                          value={activePreviewSlug}
                          onChange={(e) => {
                            const slug = e.target.value;
                            setActivePreviewSlug(slug);
                            if (slug) {
                              localStorage.setItem("tenant_preview_slug", slug);
                              const match = tenants.find(t => t.slug === slug);
                              applyTenantTheme(match || null);
                            } else {
                              localStorage.removeItem("tenant_preview_slug");
                              applyTenantTheme(null);
                            }
                            // Refresh layout colors instantly
                            alert(`Subdomínio simulado alterado para: ${slug ? slug + ".simuladorcorretorelite.com.br" : "Tema Padrão"}. Toda a interface se adaptará agora!`);
                          }}
                          className="w-full px-2 py-1.5 border border-border rounded text-xs bg-background text-white focus:outline-none focus:ring-1 focus:ring-gold"
                        >
                          <option value="">Sem subdomínio (Usar tema padrão do sistema)</option>
                          {tenants.map(t => (
                            <option key={t.slug} value={t.slug}>
                              {t.name} ({t.slug}.simuladorcorretorelite.com.br)
                            </option>
                          ))}
                        </select>
                        <p className="text-[9px] text-muted-foreground italic">
                          No servidor de produção, este layout carrega automaticamente de forma 100% transparente com base no subdomínio acessado (Wildcard Tenant routing).
                        </p>
                      </div>

                      {/* Lista de Imobiliárias (Tenants) Cadastradas */}
                      <div className="space-y-2">
                        <label className="block text-[10px] font-bold text-primary uppercase">
                          Imobiliárias Customizadas Ativas
                        </label>
                        <div className="max-h-40 overflow-y-auto space-y-1 bg-muted border border-border/40 rounded p-2">
                          {tenants.map(t => (
                            <div key={t.slug} className="flex items-center justify-between text-xs p-1.5 hover:bg-muted/30 rounded border-b border-border/10">
                              <div>
                                <span className="font-bold text-white">{t.name}</span>
                                <span className="text-[10px] text-muted-foreground block font-mono">
                                  {t.slug}.simuladorcorretorelite.com.br
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="w-4 h-4 rounded border border-white/20" style={{ backgroundColor: t.primaryColor }} title="Cor Primária" />
                                <span className="w-4 h-4 rounded border border-white/20" style={{ backgroundColor: t.secondaryColor }} title="Cor Secundária" />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Formulário para adicionar nova imobiliária */}
                      <div className="bg-muted border border-border/60 rounded-lg p-3 space-y-3">
                        <span className="text-[10px] font-black text-gold uppercase tracking-wide block">
                          Cadastrar Nova Imobiliária Parceira (Tenant)
                        </span>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[9px] font-bold text-muted-foreground uppercase mb-0.5">Nome Fantasia</label>
                            <input
                              type="text"
                              placeholder="Ex: Direcional Vendas"
                              value={newTenantName}
                              onChange={(e) => setNewTenantName(e.target.value)}
                              className="w-full px-2 py-1 border border-border rounded text-xs bg-background text-white focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] font-bold text-muted-foreground uppercase mb-0.5">Subdomínio (Slug)</label>
                            <input
                              type="text"
                              placeholder="Ex: direcional"
                              value={newTenantSlug}
                              onChange={(e) => setNewTenantSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ""))}
                              className="w-full px-2 py-1 border border-border rounded text-xs bg-background text-white font-mono focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[9px] font-bold text-muted-foreground uppercase mb-0.5">Cor Primária (Hex)</label>
                            <div className="flex gap-1.5 items-center">
                              <input
                                type="color"
                                value={newTenantPrimary}
                                onChange={(e) => setNewTenantPrimary(e.target.value)}
                                className="w-6 h-6 border-0 bg-transparent rounded cursor-pointer"
                              />
                              <input
                                type="text"
                                value={newTenantPrimary}
                                onChange={(e) => setNewTenantPrimary(e.target.value)}
                                className="w-full px-2 py-0.5 border border-border rounded text-[11px] bg-background text-white font-mono"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-[9px] font-bold text-muted-foreground uppercase mb-0.5">Cor Secundária (Hex)</label>
                            <div className="flex gap-1.5 items-center">
                              <input
                                type="color"
                                value={newTenantSecondary}
                                onChange={(e) => setNewTenantSecondary(e.target.value)}
                                className="w-6 h-6 border-0 bg-transparent rounded cursor-pointer"
                              />
                              <input
                                type="text"
                                value={newTenantSecondary}
                                onChange={(e) => setNewTenantSecondary(e.target.value)}
                                className="w-full px-2 py-0.5 border border-border rounded text-[11px] bg-background text-white font-mono"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[9px] font-bold text-muted-foreground uppercase mb-0.5">CRECI (opcional)</label>
                            <input
                              type="text"
                              placeholder="Ex: CRECI 12345-J"
                              value={newTenantCreci}
                              onChange={(e) => setNewTenantCreci(e.target.value)}
                              className="w-full px-2 py-1 border border-border rounded text-xs bg-background text-white focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[9px] font-bold text-muted-foreground uppercase mb-0.5">Telefone / Whats (opcional)</label>
                            <input
                              type="text"
                              placeholder="Ex: (11) 99999-8888"
                              value={newTenantPhone}
                              onChange={(e) => setNewTenantPhone(e.target.value)}
                              className="w-full px-2 py-1 border border-border rounded text-xs bg-background text-white focus:outline-none"
                            />
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            if (!newTenantName || !newTenantSlug) {
                              alert("Nome e subdomínio são obrigatórios.");
                              return;
                            }
                            const match = tenants.find(t => t.slug === newTenantSlug);
                            if (match && !confirm("Já existe uma imobiliária com este subdomínio. Deseja sobrescrever as cores e dados?")) {
                              return;
                            }
                            const added: TenantConfig = {
                              name: newTenantName,
                              slug: newTenantSlug,
                              primaryColor: newTenantPrimary,
                              secondaryColor: newTenantSecondary,
                              creci: newTenantCreci || undefined,
                              phone: newTenantPhone || undefined,
                            };
                            saveCustomTenant(added);
                            const updatedList = getStoredTenants();
                            setTenants(updatedList);
                            // Clear form
                            setNewTenantName("");
                            setNewTenantSlug("");
                            setNewTenantCreci("");
                            setNewTenantPhone("");
                            alert(`Imobiliária '${newTenantName}' cadastrada com sucesso! Ative-a no Simulador de Subdomínio para testar o visual.`);
                          }}
                          className="w-full py-1.5 bg-gold text-primary font-bold text-xs uppercase rounded hover:opacity-90"
                        >
                          Adicionar / Atualizar Imobiliária
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Reset */}
                <div className="border-2 border-destructive rounded-lg p-4 text-center space-y-3 mt-6">
                  <h4 className="text-destructive font-bold text-xs uppercase">
                    Apagar Sistema / Cadastrar Novo Usuário
                  </h4>
                  <p className="text-[10px] text-muted-foreground">
                    <b>
                      Use apenas para cadastrar novos usuários (Corretores, Imobiliárias). Uma nova senha MASTER deverá
                      ser solicitada. WhatsApp (11)94677-0625 - Email: contatoapps@simuladorcorretorelite.com.br
                    </b>
                  </p>
                  <button
                    onClick={handleReset}
                    className="w-full py-2.5 rounded-lg bg-destructive text-destructive-foreground font-bold text-xs uppercase hover:opacity-90 transition-opacity"
                  >
                    Resetar para Novo Usuário
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function AdminInput({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-[10px] font-bold text-primary uppercase mb-1">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={100}
        className="w-full px-3 py-2 border border-border rounded text-sm focus:outline-none focus:ring-1 focus:ring-gold bg-card"
      />
    </div>
  );
}

function DropZone({
  label,
  image,
  onDrop,
  onFileSelect,
  onRemove,
  inputRef,
}: {
  label: string;
  image: string | null;
  onDrop: (e: React.DragEvent) => void;
  onFileSelect: (f: File) => void;
  onRemove: () => void;
  inputRef: React.RefObject<HTMLInputElement>;
}) {
  return (
    <div className="space-y-2">
      <label className="block text-[10px] font-bold text-primary uppercase">{label}</label>
      <div
        className="border-2 border-dashed border-gold/40 rounded-lg p-4 text-center cursor-pointer hover:bg-gold/5 transition-colors"
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="w-5 h-5 mx-auto text-gold/50 mb-1" />
        <p className="text-xs text-muted-foreground">Clique ou arraste a foto</p>
        <input
          ref={inputRef as React.RefObject<HTMLInputElement>}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && onFileSelect(e.target.files[0])}
        />
      </div>
      {image && (
        <div className="relative inline-block">
          <img
            src={image}
            alt={label}
            className="w-20 h-20 object-cover rounded border border-border"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = "/logo-elite.jpg";
            }}
          />
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center text-xs"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}

function StatBox({ icon, label, value, subtitle }: { icon: React.ReactNode; label: string; value: number; subtitle?: string }) {
  return (
    <div className="rounded-md border border-border bg-background p-2.5">
      <div className="flex items-center gap-1.5 text-[10px] uppercase text-muted-foreground font-semibold">
        {icon}
        {label}
      </div>
      <div className="text-xl font-bold text-primary mt-1">{value.toLocaleString("pt-BR")}</div>
      {subtitle && <div className="text-[10px] text-muted-foreground">{subtitle}</div>}
    </div>
  );
}
