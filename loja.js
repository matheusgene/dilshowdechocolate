/* ============================================================
   loja.js — o site que o cliente vê.
   Lê do Supabase e se redesenha sozinho quando o admin muda algo.
   ============================================================ */
import {
  db, configurado, lerProdutos, lerLoja, ouvirMudancas,
  estadoDaLoja, emReais, agoraNaLoja, DIAS,
} from "./banco.js";

const $ = (id) => document.getElementById(id);
const CHAVE_CARRINHO = "dil_carrinho";
const CHAVE_CACHE = "dil_cache";

const estado = {
  produtos: [],
  loja: null,
  carrinho: leCarrinho(),   // { idDoProduto: quantidade }
};

/* ---------------- guardar no aparelho ---------------- */
function leCarrinho() {
  try { return JSON.parse(localStorage.getItem(CHAVE_CARRINHO)) || {}; }
  catch { return {}; }
}
function gravaCarrinho() {
  try { localStorage.setItem(CHAVE_CARRINHO, JSON.stringify(estado.carrinho)); } catch {}
}
function leCache() {
  try { return JSON.parse(localStorage.getItem(CHAVE_CACHE)); } catch { return null; }
}
function gravaCache() {
  try {
    localStorage.setItem(CHAVE_CACHE,
      JSON.stringify({ produtos: estado.produtos, loja: estado.loja }));
  } catch {}
}

/* ---------------- recadinho na tela ---------------- */
let relogioRecado;
function recado(texto, ruim = false) {
  const el = $("recado");
  el.textContent = texto;
  el.classList.toggle("ruim", ruim);
  el.classList.add("aparece");
  clearTimeout(relogioRecado);
  relogioRecado = setTimeout(() => el.classList.remove("aparece"), 2200);
}

/* ---------------- buscar os dados ---------------- */
async function carregar() {
  const [produtos, loja] = await Promise.all([lerProdutos(), lerLoja()]);
  estado.produtos = produtos;
  estado.loja = loja;
  gravaCache();
  desenhar();
}

/* ---------------- desenhar ---------------- */
const seguro = (t) => String(t ?? "").replace(/[&<>"']/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const fotoDe = (p) => p.foto && p.foto.trim()
  ? seguro(p.foto)
  : "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'%3E%3Crect width='1' height='1' fill='%23F5EADF'/%3E%3C/svg%3E";

function desenhar() {
  const loja = estado.loja || {};
  const nome = loja.nome || "Dilshowdechocolate";
  const frase = loja.frase || "Trufas artesanais feitas à mão, uma a uma.";

  document.title = `${nome} — trufas artesanais`;
  $("marca").firstChild.textContent = nome;
  $("frase").textContent = "trufas artesanais";
  $("capa-nome").textContent = nome;
  $("capa-frase").textContent = frase;
  $("rodape-nome").textContent = nome;

  // aberto / fechado
  const st = estadoDaLoja(estado.loja);
  const pill = $("status");
  pill.textContent = st.texto;
  pill.className = "pill " + (st.aberta ? "aberta" : "fechada");

  // avisos
  const avisos = [];
  if (!st.aberta) {
    avisos.push(`<div class="aviso fechada-faixa">🕐 <div><b>A loja está fechada agora.</b><br>
      ${st.texto.startsWith("Fechado · ") ? "Ela " + seguro(st.texto.slice(10)) + ". " : ""}Você pode montar o pedido
      e mandar mesmo assim — respondo assim que abrir.</div></div>`);
  }
  if (loja.aviso && loja.aviso.trim()) {
    avisos.push(`<div class="aviso">📣 <div>${seguro(loja.aviso)}</div></div>`);
  }
  $("avisos").innerHTML = avisos.join("");

  // cardápio
  const grade = $("grade");
  if (!estado.produtos.length) {
    grade.innerHTML = `<div class="vazio" style="grid-column:1/-1">
      Nenhuma trufa no cardápio ainda.</div>`;
  } else {
    grade.innerHTML = estado.produtos.map((p) => {
      const q = estado.carrinho[p.id] || 0;
      const controle = q > 0
        ? `<div class="qtd-no-card">
             <button data-menos="${p.id}" aria-label="Tirar um">−</button>
             <span>${q}</span>
             <button data-mais="${p.id}" aria-label="Colocar mais um">+</button>
           </div>`
        : `<button class="add" data-mais="${p.id}" aria-label="Adicionar ${seguro(p.nome)}">+</button>`;
      return `<article class="card">
        <div class="card-foto"><img src="${fotoDe(p)}" alt="${seguro(p.nome)}" loading="lazy"></div>
        <div class="card-corpo">
          <h3>${seguro(p.nome)}</h3>
          <p>${seguro(p.descricao)}</p>
          <div class="card-pe"><span class="preco">${emReais(p.preco)}</span>${controle}</div>
        </div>
      </article>`;
    }).join("");
  }
  $("contagem").textContent = estado.produtos.length
    ? `${estado.produtos.length} ${estado.produtos.length === 1 ? "sabor" : "sabores"}` : "";

  desenharHorarios();
  desenharZapRodape();
  desenharCarrinho();
}

function desenharHorarios() {
  const h = Array.isArray(estado.loja?.horarios) ? estado.loja.horarios : [];
  if (!h.length) { $("horarios").innerHTML = ""; return; }
  const hoje = agoraNaLoja().dia;
  $("horarios").innerHTML = h.map((d, i) => `
    <div class="${i === hoje ? "hoje" : ""}">
      <span>${DIAS[i]}</span>
      <span>${d?.aberto ? `${d.abre} às ${d.fecha}` : "fechado"}</span>
    </div>`).join("");
}

function desenharZapRodape() {
  const n = soNumeros(estado.loja?.whatsapp);
  $("rodape-zap").innerHTML = n
    ? `<div style="margin-top:8px">WhatsApp <b>${formataZap(n)}</b></div>` : "";
}

/* ---------------- carrinho ---------------- */
const acha = (id) => estado.produtos.find((p) => p.id === id);

function mexer(id, delta) {
  const q = (estado.carrinho[id] || 0) + delta;
  if (q <= 0) delete estado.carrinho[id];
  else estado.carrinho[id] = Math.min(q, 999);
  gravaCarrinho();
  desenhar();
}

function limpaCarrinhoDoQueSumiu() {
  let mudou = false;
  for (const id of Object.keys(estado.carrinho)) {
    if (!acha(id)) { delete estado.carrinho[id]; mudou = true; }
  }
  if (mudou) gravaCarrinho();
  return mudou;
}

function contas() {
  let itens = 0, total = 0;
  const linhas = [];
  for (const [id, q] of Object.entries(estado.carrinho)) {
    const p = acha(id);
    if (!p) continue;
    itens += q;
    total += Number(p.preco) * q;
    linhas.push({ p, q, soma: Number(p.preco) * q });
  }
  return { itens, total, linhas };
}

function desenharCarrinho() {
  const { itens, total, linhas } = contas();
  $("barra-total").textContent = emReais(total);
  $("barra-itens").textContent = `${itens} ${itens === 1 ? "item" : "itens"}`;
  $("barra").classList.toggle("aparece", itens > 0);
  $("total").textContent = emReais(total);

  $("gaveta-lista").innerHTML = linhas.length
    ? linhas.map(({ p, q, soma }) => `
        <div class="item">
          <img src="${fotoDe(p)}" alt="">
          <div class="item-nome"><b>${seguro(p.nome)}</b><small>${emReais(p.preco)} cada</small></div>
          <div class="qtd-no-card">
            <button data-menos="${p.id}" aria-label="Tirar um">−</button>
            <span>${q}</span>
            <button data-mais="${p.id}" aria-label="Colocar mais um">+</button>
          </div>
          <b style="min-width:78px; text-align:right">${emReais(soma)}</b>
        </div>`).join("")
    : `<div class="vazio">Seu pedido está vazio.<br>Toque no <b>+</b> nas trufas que você quer.</div>`;

  const st = estadoDaLoja(estado.loja);
  const botao = $("pedir");
  botao.disabled = itens === 0;
  botao.textContent = itens === 0
    ? "Escolha as trufas primeiro"
    : (st.aberta ? "Fazer pedido no WhatsApp" : "Encomendar mesmo assim");
}

/* ---------------- WhatsApp ---------------- */
const soNumeros = (t) => String(t || "").replace(/\D/g, "");

function formataZap(n) {
  const s = n.startsWith("55") ? n.slice(2) : n;
  return s.length >= 10 ? `(${s.slice(0, 2)}) ${s.slice(2, -4)}-${s.slice(-4)}` : n;
}

function numeroPronto() {
  let n = soNumeros(estado.loja?.whatsapp);
  if (!n) return "";
  if (n.length <= 11) n = "55" + n;   // DDD + número, sem o código do país
  return n;
}

function mandarPedido() {
  const { itens, total, linhas } = contas();
  if (!itens) return;

  const n = numeroPronto();
  if (!n) { recado("O dono ainda não cadastrou o WhatsApp.", true); return; }

  const st = estadoDaLoja(estado.loja);
  const texto = [
    `*Pedido — ${estado.loja?.nome || "Dilshowdechocolate"}*`,
    "",
    ...linhas.map(({ p, q, soma }) => `${q}x ${p.nome} — ${emReais(soma)}`),
    "",
    `*Total: ${emReais(total)}*`,
    "",
    st.aberta ? "" : "(vi que a loja está fechada agora, é uma encomenda)",
    "Meu nome: ",
    "Entrega ou retirada: ",
  ].filter((l) => l !== "").join("\n");

  window.open(`https://wa.me/${n}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
}

/* ---------------- gaveta ---------------- */
function abrirGaveta(abrir) {
  $("gaveta").classList.toggle("aberta", abrir);
  $("veu").classList.toggle("aberto", abrir);
  document.body.style.overflow = abrir ? "hidden" : "";
}

/* ---------------- cliques ---------------- */
document.addEventListener("click", (e) => {
  const mais = e.target.closest("[data-mais]");
  if (mais) return mexer(mais.dataset.mais, +1);
  const menos = e.target.closest("[data-menos]");
  if (menos) return mexer(menos.dataset.menos, -1);
});
$("ver-carrinho").onclick = () => abrirGaveta(true);
$("fechar-gaveta").onclick = () => abrirGaveta(false);
$("veu").onclick = () => abrirGaveta(false);
$("pedir").onclick = mandarPedido;
$("limpar").onclick = () => {
  estado.carrinho = {}; gravaCarrinho(); desenhar(); abrirGaveta(false);
  recado("Pedido limpo");
};
document.addEventListener("keydown", (e) => { if (e.key === "Escape") abrirGaveta(false); });

/* ---------------- ligar tudo ---------------- */
(async function comecar() {
  if (!configurado) {
    $("grade").innerHTML = `<div class="aviso" style="grid-column:1/-1">⚠️
      <div><b>Falta ligar o banco de dados.</b><br>
      Abra o arquivo <code>config.js</code> e cole a URL e a chave do Supabase.</div></div>`;
    return;
  }

  // mostra o que já estava salvo no aparelho enquanto a internet responde
  const cache = leCache();
  if (cache?.produtos?.length) {
    estado.produtos = cache.produtos;
    estado.loja = cache.loja;
    desenhar();
  }

  try {
    await carregar();
    limpaCarrinhoDoQueSumiu() && desenhar();
  } catch (err) {
    console.error(err);
    if (!estado.produtos.length) {
      $("grade").innerHTML = `<div class="aviso fechada-faixa" style="grid-column:1/-1">⚠️
        <div><b>Não consegui carregar o cardápio.</b><br>Confira sua internet e recarregue.</div></div>`;
    } else {
      recado("Sem internet — mostrando o cardápio salvo", true);
    }
  }

  // muda no admin, muda aqui na hora
  ouvirMudancas(async () => {
    try {
      await carregar();
      limpaCarrinhoDoQueSumiu() && desenhar();
    } catch (e) { console.warn("não consegui atualizar agora", e); }
  });

  // o relógio anda: reavalia aberto/fechado a cada minuto
  setInterval(() => {
    const st = estadoDaLoja(estado.loja);
    if ($("status").textContent !== st.texto) desenhar();
  }, 60000);
})();
