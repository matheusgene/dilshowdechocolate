/* ============================================================
   admin.js — o painel do dono.
   Tudo que muda aqui aparece no site do cliente na hora.
   ============================================================ */
import {
  db, configurado, lerProdutos, lerLoja, salvarProduto, apagarProduto,
  salvarLoja, subirFoto, ouvirMudancas, estadoDaLoja, emReais, DIAS,
} from "./banco.js";

const $ = (id) => document.getElementById(id);
const estado = { produtos: [], loja: null, editando: null, fotoNova: null };

const VAZIA = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'%3E%3Crect width='1' height='1' fill='%23F5EADF'/%3E%3C/svg%3E";
const seguro = (t) => String(t ?? "").replace(/[&<>"']/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let relogioRecado;
function recado(texto, ruim = false) {
  const el = $("recado");
  el.textContent = texto;
  el.classList.toggle("ruim", ruim);
  el.classList.add("aparece");
  clearTimeout(relogioRecado);
  relogioRecado = setTimeout(() => el.classList.remove("aparece"), 2400);
}

function explica(err) {
  const m = String(err?.message || err || "");
  if (/row-level security|permission|not authorized|JWT/i.test(m))
    return "O banco recusou. Saia e entre de novo no painel.";
  if (/Failed to fetch|NetworkError/i.test(m)) return "Sem internet.";
  if (/Invalid login credentials/i.test(m))
    return "E-mail ou senha errados. Se ainda não tem senha, toque em “Criar minha senha”.";
  if (/already registered|already been registered|User already/i.test(m))
    return "Essa conta já existe. Toque em “Entrar” e use a senha que você criou.";
  if (/Signups not allowed|signup is disabled/i.test(m))
    return "O cadastro está fechado no Supabase. Me avise que eu abro.";
  if (/Password should be at least/i.test(m))
    return "A senha precisa ter pelo menos 6 letras ou números.";
  if (/Email not confirmed/i.test(m)) return "Confirme o e-mail no link que o Supabase mandou.";
  return m || "Deu erro.";
}

/* ============ ENTRAR / SAIR ============ */
async function verSeEstaLogado() {
  const { data } = await db.auth.getSession();
  const dentro = !!data?.session;
  $("tela-entrar").hidden = dentro;
  $("tela-painel").hidden = !dentro;
  return dentro;
}

// duas telas na mesma cara: entrar (padrão) e criar a senha da primeira vez
let modoCriar = false;

function pintarModo() {
  $("titulo-entrar").textContent = modoCriar ? "Criar minha senha" : "Painel do dono";
  $("dica-entrar").textContent = modoCriar
    ? "Escolha agora a senha que você vai usar pra entrar aqui. Mínimo 6 letras ou números."
    : "Só você entra aqui. O que mudar aparece no site na hora.";
  $("rotulo-senha").textContent = modoCriar ? "Senha que você quer usar" : "Sua senha";
  $("senha").setAttribute("autocomplete", modoCriar ? "new-password" : "current-password");
  $("btn-entrar").textContent = modoCriar ? "Criar minha senha e entrar" : "Entrar";
  $("pergunta-modo").textContent = modoCriar ? "Já tem senha?" : "É a primeira vez aqui?";
  $("trocar-modo").textContent = modoCriar ? "Entrar" : "Criar minha senha";
  $("erro-entrar").textContent = "";
}

$("trocar-modo").addEventListener("click", () => { modoCriar = !modoCriar; pintarModo(); });

$("form-entrar").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("btn-entrar");
  const email = $("email").value.trim();
  const senha = $("senha").value;

  if (modoCriar && senha.length < 6) {
    $("erro-entrar").textContent = "A senha precisa ter pelo menos 6 letras ou números.";
    return;
  }

  btn.disabled = true;
  btn.textContent = modoCriar ? "Criando…" : "Entrando…";
  $("erro-entrar").textContent = "";

  let erro = null;
  if (modoCriar) {
    const r = await db.auth.signUp({ email, password: senha });
    erro = r.error;
    // conta criada mas sem sessão (ex.: confirmação de e-mail ligada): tenta entrar
    if (!erro && !r.data?.session) {
      const r2 = await db.auth.signInWithPassword({ email, password: senha });
      erro = r2.error;
    }
  } else {
    const r = await db.auth.signInWithPassword({ email, password: senha });
    erro = r.error;
  }

  btn.disabled = false;
  pintarModo();
  if (erro) { $("erro-entrar").textContent = explica(erro); return; }
  $("senha").value = "";
  await ligarPainel();
});

/* ============ ESQUECI A SENHA ============ */
// manda um link pro e-mail; o link volta pra cá e abre a tela "Escolha a nova senha"
$("esqueci").addEventListener("click", async () => {
  const email = $("email").value.trim();
  const erro = $("erro-entrar");
  if (!email) { erro.textContent = "Escreva seu e-mail primeiro."; return; }
  const btn = $("esqueci");
  btn.disabled = true;
  btn.textContent = "Mandando…";
  const { error } = await db.auth.resetPasswordForEmail(email, {
    redirectTo: location.origin + "/admin",
  });
  btn.disabled = false;
  btn.textContent = "Esqueci minha senha";
  if (error) {
    erro.textContent = /rate limit|seconds/i.test(error.message)
      ? "Já mandamos há pouco. Espere uns minutos e olhe o e-mail (e o spam)."
      : explica(error);
    return;
  }
  erro.style.color = "var(--verde, #2e7d32)";
  erro.textContent = "Pronto! Abra seu e-mail (olhe o spam também) e toque no link pra criar a senha nova.";
  setTimeout(() => { erro.style.color = ""; }, 15000);
});

function mostrarNovaSenha() {
  $("tela-entrar").hidden = true;
  $("tela-painel").hidden = true;
  $("tela-nova-senha").hidden = false;
  setTimeout(() => $("nova-senha").focus(), 100);
}

$("form-nova-senha").addEventListener("submit", async (e) => {
  e.preventDefault();
  const s1 = $("nova-senha").value, s2 = $("nova-senha-2").value;
  const erro = $("erro-nova-senha");
  if (s1.length < 6) { erro.textContent = "A senha precisa ter pelo menos 6 letras ou números."; return; }
  if (s1 !== s2) { erro.textContent = "As duas senhas não estão iguais."; return; }
  const btn = $("btn-nova-senha");
  btn.disabled = true; btn.textContent = "Salvando…"; erro.textContent = "";
  const { error } = await db.auth.updateUser({ password: s1 });
  btn.disabled = false; btn.textContent = "Salvar nova senha";
  if (error) {
    erro.textContent = /different from the old|same/i.test(error.message)
      ? "Essa é a senha antiga. Escolha uma diferente."
      : /session|JWT|expired/i.test(error.message)
        ? "O link venceu. Volte e toque em “Esqueci minha senha” de novo."
        : explica(error);
    return;
  }
  $("nova-senha").value = $("nova-senha-2").value = "";
  history.replaceState(null, "", location.pathname);
  $("tela-nova-senha").hidden = true;
  recado("Senha nova salva! ✅");
  await ligarPainel();
});

$("sair").addEventListener("click", async () => {
  await db.auth.signOut();
  location.reload();
});

/* ============ ABAS ============ */
document.querySelectorAll(".abas button").forEach((b) => {
  b.addEventListener("click", () => {
    document.querySelectorAll(".abas button").forEach((o) => o.classList.toggle("ativa", o === b));
    $("aba-produtos").hidden = b.dataset.aba !== "produtos";
    $("aba-loja").hidden = b.dataset.aba !== "loja";
  });
});

/* ============ CARREGAR ============ */
async function carregar() {
  const [produtos, loja] = await Promise.all([lerProdutos({ incluirEscondidos: true }), lerLoja()]);
  estado.produtos = produtos;
  estado.loja = loja || {};
  desenharProdutos();
  desenharLoja();
}

/* ============ PRODUTOS ============ */
function desenharProdutos() {
  const lista = $("lista-produtos");
  if (!estado.produtos.length) {
    lista.innerHTML = `<div class="vazio">Nenhuma trufa ainda.<br>
      Toque em <b>+ Nova trufa</b> lá em cima.</div>`;
    return;
  }
  lista.innerHTML = estado.produtos.map((p, i) => `
    <div class="prod ${p.ativo ? "" : "oculto"}">
      <div class="setas">
        <button class="mini" data-sobe="${p.id}" ${i === 0 ? "disabled" : ""} title="Subir">▲</button>
        <button class="mini" data-desce="${p.id}" ${i === estado.produtos.length - 1 ? "disabled" : ""} title="Descer">▼</button>
      </div>
      <img src="${p.foto ? seguro(p.foto) : VAZIA}" alt="">
      <div class="prod-txt">
        <b>${seguro(p.nome)}</b>
        <small>${emReais(p.preco)} · ${p.categoria === "tradicionais" ? "Tradicionais" : "Trufas"}</small>
      </div>
      ${p.ativo ? "" : '<span class="etiqueta">escondida</span>'}
      <button class="mini" data-ver="${p.id}" title="${p.ativo ? "Esconder do site" : "Mostrar no site"}">${p.ativo ? "👁" : "🚫"}</button>
      <button class="mini" data-editar="${p.id}" title="Editar">✏️</button>
    </div>`).join("");
}

$("lista-produtos").addEventListener("click", async (e) => {
  const alvo = (attr) => e.target.closest(`[data-${attr}]`)?.dataset[attr];
  const id = alvo("editar"); if (id) return abrirFicha(acha(id));
  const ver = alvo("ver"); if (ver) return alternarVisivel(ver);
  const sobe = alvo("sobe"); if (sobe) return trocarLugar(sobe, -1);
  const desce = alvo("desce"); if (desce) return trocarLugar(desce, +1);
});

const acha = (id) => estado.produtos.find((p) => p.id === id);

async function alternarVisivel(id) {
  const p = acha(id); if (!p) return;
  try {
    await salvarProduto({ ...p, ativo: !p.ativo });
    p.ativo = !p.ativo; desenharProdutos();
    recado(p.ativo ? "Aparecendo no site" : "Escondida do site");
  } catch (err) { recado(explica(err), true); }
}

async function trocarLugar(id, direcao) {
  const i = estado.produtos.findIndex((p) => p.id === id);
  const j = i + direcao;
  if (i < 0 || j < 0 || j >= estado.produtos.length) return;
  const a = estado.produtos[i], b = estado.produtos[j];
  // se as ordens vierem iguais (tudo 0), reescreve a fila inteira
  const precisaRenumerar = new Set(estado.produtos.map((p) => p.ordem)).size < estado.produtos.length;
  if (precisaRenumerar) estado.produtos.forEach((p, k) => (p.ordem = (k + 1) * 10));
  const troca = a.ordem; a.ordem = b.ordem; b.ordem = troca;
  estado.produtos[i] = b; estado.produtos[j] = a;
  desenharProdutos();
  try {
    const mexidos = precisaRenumerar ? estado.produtos : [a, b];
    for (const p of mexidos) await salvarProduto(p);
  } catch (err) { recado(explica(err), true); await carregar(); }
}

/* ============ FICHA DO PRODUTO ============ */
function abrirFicha(p) {
  estado.editando = p ? { ...p } : {
    nome: "", descricao: "", preco: "", foto: "", ativo: true, categoria: "grandes",
    ordem: Math.max(0, ...estado.produtos.map((x) => x.ordem || 0)) + 10,
  };
  estado.fotoNova = null;
  $("ficha-titulo").textContent = p ? "Editar trufa" : "Nova trufa";
  $("ficha-foto").src = estado.editando.foto || VAZIA;
  $("ficha-foto-txt").textContent = "Do celular ou do computador.";
  $("ficha-nome").value = estado.editando.nome;
  $("ficha-descricao").value = estado.editando.descricao;
  $("ficha-preco").value = p ? Number(p.preco).toFixed(2) : "";
  $("ficha-categoria").value = estado.editando.categoria || "grandes";
  $("ficha-erro").textContent = "";
  $("ficha-apagar").hidden = !p;
  $("ficha-apagar").textContent = "Apagar";
  $("ficha-apagar").classList.remove("zap");
  $("ficha").classList.add("aberta");
  document.body.style.overflow = "hidden";
  if (!p) $("ficha-nome").focus();
}

function fecharFicha() {
  $("ficha").classList.remove("aberta");
  document.body.style.overflow = "";
  estado.editando = null; estado.fotoNova = null;
}

$("novo").addEventListener("click", () => abrirFicha(null));
$("ficha-fechar").addEventListener("click", fecharFicha);
$("ficha").addEventListener("click", (e) => { if (e.target === $("ficha")) fecharFicha(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") fecharFicha(); });

$("ficha-trocar-foto").addEventListener("click", () => $("ficha-arquivo").click());
$("ficha-arquivo").addEventListener("change", (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  if (!f.type.startsWith("image/")) { recado("Isso não é uma imagem.", true); return; }
  estado.fotoNova = f;
  $("ficha-foto").src = URL.createObjectURL(f);
  $("ficha-foto-txt").textContent = "Foto nova escolhida — toque em Salvar.";
  e.target.value = "";
});

$("ficha-salvar").addEventListener("click", async () => {
  const nome = $("ficha-nome").value.trim();
  const preco = Number(String($("ficha-preco").value).replace(",", "."));
  if (!nome) { $("ficha-erro").textContent = "Falta o nome."; return; }
  if (!Number.isFinite(preco) || preco < 0) { $("ficha-erro").textContent = "Preço inválido."; return; }

  const btn = $("ficha-salvar");
  btn.disabled = true; $("ficha-erro").textContent = "";
  try {
    let foto = estado.editando.foto;
    if (estado.fotoNova) {
      btn.textContent = "Enviando a foto…";
      foto = await subirFoto(estado.fotoNova);
    }
    btn.textContent = "Salvando…";
    await salvarProduto({
      ...estado.editando, nome, preco, foto,
      descricao: $("ficha-descricao").value.trim(),
      categoria: $("ficha-categoria").value,
    });
    await carregar();
    fecharFicha();
    recado("Salvo — já está no ar");
  } catch (err) {
    $("ficha-erro").textContent = explica(err);
  } finally {
    btn.disabled = false; btn.textContent = "Salvar";
  }
});

// apagar em dois toques, sem janelinha do navegador
$("ficha-apagar").addEventListener("click", async function () {
  if (!this.dataset.certeza) {
    this.dataset.certeza = "1";
    this.textContent = "Apagar mesmo?";
    this.style.borderColor = "var(--vermelho)";
    this.style.color = "var(--vermelho)";
    setTimeout(() => {
      delete this.dataset.certeza;
      this.textContent = "Apagar"; this.style.borderColor = ""; this.style.color = "";
    }, 4000);
    return;
  }
  try {
    await apagarProduto(estado.editando.id);
    await carregar(); fecharFicha(); recado("Apagada do site");
  } catch (err) { $("ficha-erro").textContent = explica(err); }
});

/* ============ LOJA E HORÁRIO ============ */
// enquanto ele estiver digitando nos campos de texto, uma atualizacao vinda
// do banco NAO pode apagar o que ele escreveu.
let digitando = false;
["loja-nome", "loja-frase", "loja-zap", "loja-insta", "loja-aviso",
 "loja-minimo", "loja-frete-base", "loja-frete-km", "loja-frete-min"].forEach((id) =>
  $(id).addEventListener("input", () => { digitando = true; }));

function desenharLoja() {
  const l = estado.loja || {};
  document.querySelectorAll('input[name=modo]').forEach((r) => (r.checked = r.value === (l.modo || "auto")));
  if (!digitando) {
    $("loja-nome").value = l.nome || "";
    $("loja-frase").value = l.frase || "";
    $("loja-zap").value = l.whatsapp || "";
    $("loja-insta").value = l.instagram || "";
    $("loja-aviso").value = l.aviso || "";
    $("loja-minimo").value = l.pedido_minimo ?? "";
    $("loja-frete-base").value = l.frete_base ?? "";
    $("loja-frete-km").value = l.frete_por_km ?? "";
    $("loja-frete-min").value = l.frete_minimo ?? "";
  }

  const h = Array.isArray(l.horarios) ? l.horarios : [];
  $("dias").innerHTML = DIAS.map((nome, i) => {
    const d = h[i] || { aberto: false, abre: "09:00", fecha: "18:00" };
    return `<div class="dia">
      <b>${nome}</b>
      <label class="chave"><input type="checkbox" data-dia="${i}" ${d.aberto ? "checked" : ""}><i></i></label>
      ${d.aberto
        ? `<input type="time" data-abre="${i}" value="${d.abre}">
           <span style="flex:none;color:var(--cacau-40)">às</span>
           <input type="time" data-fecha="${i}" value="${d.fecha}">`
        : `<span class="fechadinho">fechado</span>`}
    </div>`;
  }).join("");

  mostrarEstadoAgora();
}

document.querySelectorAll('input[name=modo]').forEach((r) => {
  r.addEventListener("change", async () => {
    try {
      await salvarLoja({ modo: r.value });
      estado.loja.modo = r.value;
      desenharLoja();
      recado(r.value === "fechada" ? "Site avisando: fechado"
           : r.value === "aberta" ? "Site avisando: aberto"
           : "No automático pelo horário");
    } catch (err) { recado(explica(err), true); }
  });
});

$("dias").addEventListener("change", async (e) => {
  const el = e.target;
  const h = (Array.isArray(estado.loja.horarios) ? estado.loja.horarios : [])
    .map((d) => ({ ...d }));
  while (h.length < 7) h.push({ aberto: false, abre: "09:00", fecha: "18:00" });

  if (el.dataset.dia !== undefined) h[+el.dataset.dia].aberto = el.checked;
  else if (el.dataset.abre !== undefined) h[+el.dataset.abre].abre = el.value;
  else if (el.dataset.fecha !== undefined) h[+el.dataset.fecha].fecha = el.value;
  else return;

  estado.loja.horarios = h;
  if (el.dataset.dia !== undefined) desenharLoja();   // abriu/fechou o dia: muda a linha
  else mostrarEstadoAgora();
  try { await salvarLoja({ horarios: h }); recado("Horário salvo"); }
  catch (err) { recado(explica(err), true); }
});

function mostrarEstadoAgora() {
  const st = estadoDaLoja(estado.loja);
  $("estado-agora").textContent = `Agora o site mostra: ${st.texto}`;
}

$("salvar-loja").addEventListener("click", async () => {
  const btn = $("salvar-loja");
  btn.disabled = true; btn.textContent = "Salvando…";
  const campos = {
    nome: $("loja-nome").value.trim() || "Dilshowdechocolates",
    frase: $("loja-frase").value.trim(),
    whatsapp: $("loja-zap").value.trim(),
    instagram: $("loja-insta").value.trim().replace(/^@/, ""),
    aviso: $("loja-aviso").value.trim(),
  };
  try {
    await salvarLoja(campos);
    Object.assign(estado.loja, campos);
    digitando = false;
    recado("Salvo — já está no ar");
  } catch (err) { recado(explica(err), true); }
  btn.disabled = false; btn.textContent = "Salvar";
});

$("salvar-entrega").addEventListener("click", async () => {
  const btn = $("salvar-entrega");
  const num = (id, padrao) => {
    const v = Number(String($(id).value).replace(",", "."));
    return Number.isFinite(v) && v >= 0 ? v : padrao;
  };
  btn.disabled = true; btn.textContent = "Salvando…";
  const campos = {
    pedido_minimo: num("loja-minimo", 25),
    frete_base:    num("loja-frete-base", 7.9),
    frete_por_km:  num("loja-frete-km", 1.9),
    frete_minimo:  num("loja-frete-min", 9.9),
  };
  try {
    await salvarLoja(campos);
    Object.assign(estado.loja, campos);
    digitando = false;
    recado("Salvo — já está no ar");
  } catch (err) { recado(explica(err), true); }
  btn.disabled = false; btn.textContent = "Salvar";
});

/* ============ LIGAR ============ */
async function ligarPainel() {
  $("tela-entrar").hidden = true;
  $("tela-painel").hidden = false;
  try { await carregar(); }
  catch (err) { recado(explica(err), true); }

  // se você abrir o painel no celular e no PC, os dois ficam iguais
  ouvirMudancas(async (o) => {
    if ($("ficha").classList.contains("aberta")) return;  // não atrapalha quem está editando
    try { await carregar(); } catch {}
  });

  setInterval(mostrarEstadoAgora, 30000);
}

(async function comecar() {
  if (!configurado) {
    document.body.innerHTML = `<div class="entrar"><div class="bloco">
      <h3>Falta ligar o banco de dados</h3>
      <p class="dica">Abra o arquivo <b>config.js</b> e cole a URL e a chave do Supabase.</p>
    </div></div>`;
    return;
  }
  const dentro = await verSeEstaLogado();
  if (window.VEIO_TROCAR_SENHA && dentro) { mostrarNovaSenha(); return; }
  if (window.ERRO_DO_LINK) {
    $("erro-entrar").textContent = "Esse link de senha venceu ou já foi usado. Toque em “Esqueci minha senha” de novo.";
    history.replaceState(null, "", location.pathname);
  }
  if (dentro) await ligarPainel();
})();
