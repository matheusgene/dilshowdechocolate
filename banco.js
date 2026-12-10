/* ============================================================
   banco.js — conversa com o Supabase.
   Usado pelo site do cliente (index.html) e pelo painel (admin.html).
   ============================================================ */
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const C = window.CONFIG || {};
export const configurado =
  typeof C.url === "string" && C.url.startsWith("http") &&
  typeof C.chave === "string" && C.chave.length > 20;

export const db = configurado
  ? createClient(C.url.replace(/\/+$/, ""), C.chave, {
      auth: { persistSession: true, autoRefreshToken: true },
      realtime: { params: { eventsPerSecond: 5 } },
    })
  : null;

export const FUSO = C.fuso || "America/Sao_Paulo";

/* ---------- dinheiro ---------- */
export const emReais = (n) =>
  (Number(n) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/* ---------- ler ---------- */
export async function lerProdutos({ incluirEscondidos = false } = {}) {
  let q = db.from("produtos").select("*").order("ordem").order("criado_em");
  if (!incluirEscondidos) q = q.eq("ativo", true);
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

export async function lerLoja() {
  const { data, error } = await db.from("loja").select("*").eq("id", 1).maybeSingle();
  if (error) throw error;
  return data || null;
}

/* ---------- escrever (só funciona logado) ---------- */
export async function salvarProduto(p) {
  const linha = {
    nome: p.nome, descricao: p.descricao, preco: p.preco,
    foto: p.foto, ordem: p.ordem, ativo: p.ativo,
    categoria: p.categoria || "grandes",
  };
  const q = p.id
    ? db.from("produtos").update(linha).eq("id", p.id).select().single()
    : db.from("produtos").insert(linha).select().single();
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

export async function apagarProduto(id) {
  const { error } = await db.from("produtos").delete().eq("id", id);
  if (error) throw error;
}

export async function salvarLoja(campos) {
  const { error } = await db
    .from("loja")
    .update({ ...campos, atualizado_em: new Date().toISOString() })
    .eq("id", 1);
  if (error) throw error;
}

/* ---------- foto ---------- */
// Encolhe no navegador antes de subir: foto de celular de 4 MB vira ~120 KB.
export function encolherFoto(arquivo, lado = 1000, qualidade = 0.85) {
  return new Promise((ok, falhou) => {
    const img = new Image();
    img.onload = () => {
      const esc = Math.min(1, lado / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * esc);
      c.height = Math.round(img.height * esc);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, c.width, c.height);   // PNG transparente não vira preto
      ctx.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => (b ? ok(b) : falhou(new Error("não consegui converter a foto"))),
               "image/jpeg", qualidade);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => falhou(new Error("arquivo não é uma imagem"));
    img.src = URL.createObjectURL(arquivo);
  });
}

export async function subirFoto(arquivo) {
  const blob = await encolherFoto(arquivo);
  const nome = `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await db.storage
    .from("fotos")
    .upload(nome, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw error;
  return db.storage.from("fotos").getPublicUrl(nome).data.publicUrl;
}

/* ---------- tempo real ----------
   Avisa quando produtos OU a loja mudarem. Duas redes:
   1) websocket do Supabase (instantâneo)
   2) uma conferida a cada 25 s e ao voltar pra aba (se o websocket cair) */
export function ouvirMudancas(aoMudar) {
  const canal = db
    .channel("loja-ao-vivo")
    .on("postgres_changes", { event: "*", schema: "public", table: "produtos" }, () => aoMudar("produtos"))
    .on("postgres_changes", { event: "*", schema: "public", table: "loja" }, () => aoMudar("loja"))
    .subscribe();

  const relogio = setInterval(() => aoMudar("relogio"), 25000);
  const aoVoltar = () => { if (!document.hidden) aoMudar("voltou"); };
  document.addEventListener("visibilitychange", aoVoltar);
  window.addEventListener("online", aoVoltar);

  return () => {
    clearInterval(relogio);
    document.removeEventListener("visibilitychange", aoVoltar);
    window.removeEventListener("online", aoVoltar);
    db.removeChannel(canal);
  };
}

/* ---------- aberta ou fechada ---------- */
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export function agoraNaLoja() {
  // que horas são NA LOJA, não no celular do cliente
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: FUSO, weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false,
  });
  const p = Object.fromEntries(f.formatToParts(new Date()).map((x) => [x.type, x.value]));
  const semana = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { dia: semana[p.weekday] ?? new Date().getDay(),
           minutos: Number(p.hour) * 60 + Number(p.minute) };
}

const emMin = (hhmm) => {
  const [h, m] = String(hhmm || "00:00").split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

export function estadoDaLoja(loja) {
  if (!loja) return { aberta: false, texto: "carregando…" };
  if (loja.modo === "aberta")  return { aberta: true,  texto: "Aberto agora" };
  if (loja.modo === "fechada") return { aberta: false, texto: "Fechado no momento" };

  const h = Array.isArray(loja.horarios) ? loja.horarios : [];
  const { dia, minutos } = agoraNaLoja();
  const hoje = h[dia];

  if (hoje?.aberto && minutos >= emMin(hoje.abre) && minutos < emMin(hoje.fecha))
    return { aberta: true, texto: `Aberto até ${hoje.fecha}` };

  // procura a próxima abertura (hoje mais tarde, ou nos próximos 7 dias)
  if (hoje?.aberto && minutos < emMin(hoje.abre))
    return { aberta: false, texto: `Fechado · abre hoje às ${hoje.abre}` };

  for (let i = 1; i <= 7; i++) {
    const d = h[(dia + i) % 7];
    if (d?.aberto)
      return { aberta: false,
               texto: i === 1 ? `Fechado · abre amanhã às ${d.abre}`
                              : `Fechado · abre ${DIAS[(dia + i) % 7]} às ${d.abre}` };
  }
  return { aberta: false, texto: "Fechado" };
}

export { DIAS };
