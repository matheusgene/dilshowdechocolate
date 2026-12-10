/* ============================================================================
   VITRINE 3D — primeira tela do site.
   Usa o que o index.html já tem: PRODUTOS (vem do banco), mudar(), loteDe(),
   dinheiro(), semAcento(), estadoLoja(). O botão "Colocar na sacola" usa
   data-add, o mesmo do cardápio, então cai na MESMA sacola.

   Doce novo na vitrine = uma linha em VITRINE + o recorte (fundo transparente)
   na pasta vitrine/. Doce que sair do cardápio some daqui sozinho.
   ============================================================================ */
(function(){
'use strict';

const VITRINE = [
  { chave:'trufa de chocolate', img:'tg', palavra:'CHOCOLATE',
    fundo:'#2a140b', luz:'#7a4428', palavraCor:'rgba(255,214,170,.09)', tinta:'#F6E9D7', destaque:'#E8C89B', no:'#241309',
    ing:{ gota:6, raspa:6, granulado:4 } },
  { chave:'trufa de prestigio', img:'tp', palavra:'COCO', clara:true,
    fundo:'#e6d6bd', luz:'#fffaf0', palavraCor:'rgba(59,36,24,.07)', tinta:'#3B2418', destaque:'#3B2418', no:'#F6E9D7',
    ing:{ coco:12, gota:3 } },
  { chave:'trufa de damasco', img:'bd', palavra:'DAMASCO',
    fundo:'#d9661f', luz:'#ffb15e', palavraCor:'rgba(255,255,255,.17)', tinta:'#fff', destaque:'#2a140b', no:'#FFE3C4',
    ing:{ damasco:4, branco:6 } },
  { chave:'trufa grande de nozes', img:'tgn', palavra:'NOZES',
    fundo:'#6b3a1c', luz:'#c48650', palavraCor:'rgba(255,230,200,.12)', tinta:'#FFF3E2', destaque:'#FFE2B8', no:'#3b1f0f',
    ing:{ noz:5, raspa:3, branco:3 } },
  { chave:'trufa grande de nozes com damasco', img:'tgd', palavra:'NOZ & DAMASCO',
    fundo:'#b97a22', luz:'#f5c96f', palavraCor:'rgba(255,255,255,.16)', tinta:'#2a140b', destaque:'#2a140b', no:'#FFE9BF',
    ing:{ noz:3, damasco:3, branco:4 } },
  { chave:'trufa tradicional', img:'tt', palavra:'DOURADA',
    fundo:'#120d09', luz:'#5e4520', palavraCor:'rgba(227,182,92,.10)', tinta:'#F6E9D7', destaque:'#E3B65C', no:'#120d09',
    ing:{ ouro:13, raspa:2 } },
  { chave:'brigadeiro tradicional', img:'br', palavra:'BRIGADEIRO',
    fundo:'#1f3d29', luz:'#4f8a5f', palavraCor:'rgba(220,255,225,.09)', tinta:'#F3F7EE', destaque:'#F3E4CE', no:'#1f3d29',
    ing:{ granulado:18, gota:2 } },
  { chave:'casadinho', img:'cs', palavra:'CASADINHO',
    fundo:'#c93a72', luz:'#ff95bd', palavraCor:'rgba(255,255,255,.15)', tinta:'#fff', destaque:'#2a140b', no:'#FFE0EC',
    ing:{ acucar:12, granulado:6, coco:3 } }
];

// tamanho base de cada ingrediente (em px, antes da profundidade)
const TAM = { coco:[26,18], granulado:[7,24], ouro:[22,20], gota:[20,20], branco:[18,18],
              raspa:[34,14], acucar:[9,9], noz:[64,64], damasco:[62,62] };

const el = document.getElementById('vitrine');
if (!el) return;
const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $v = s => el.querySelector(s);

let atual = 0, trocando = false, autoplay = null, pausadoAte = 0, visivel = true;

/* ---------- quais doces existem agora (o banco pode tirar ou pôr) ---------- */
function ativos(){
  return VITRINE.map(v => ({ v, p: PRODUTOS.find(p => semAcento(p.nome) === v.chave) }))
                .filter(x => x.p);
}

/* ---------- sorteio que sempre dá o mesmo resultado pro mesmo doce ---------- */
function sorte(semente){
  let s = 0; for (const c of semente) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/* ---------- ingredientes ---------- */
let particulas = [];   // { no, z, bx, by }
function montarIngredientes(v, explodir){
  const palco = $v('.v-palco');
  palco.querySelectorAll('.v-p').forEach(n => n.remove());
  particulas = [];

  const r = sorte(v.chave);
  const lista = [];
  for (const [tipo, n] of Object.entries(v.ing)) for (let i = 0; i < n; i++) lista.push(tipo);
  // embaralha pra não ficar tudo de um tipo do mesmo lado
  for (let i = lista.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [lista[i], lista[j]] = [lista[j], lista[i]]; }

  const caixa = $v('.v-doce-caixa').getBoundingClientRect();
  const raio = caixa.width / 2;
  const larg = el.clientWidth, alt = el.clientHeight;
  const total = lista.length;

  lista.forEach((tipo, i) => {
    // em volta do doce: ângulo espalhado + um pouco de bagunça
    const ang = (i / total) * Math.PI * 2 + r() * 0.5 - 0.25;
    const dist = raio * (1.05 + r() * 0.95);
    // profundidade: -1 (longe) .. 1 (perto da câmera)
    const z = r() < 0.18 ? 0.75 + r() * 0.3 : (r() < 0.35 ? -0.9 + r() * 0.4 : -0.3 + r() * 0.8);
    let bx = Math.cos(ang) * dist * (larg > alt ? 1.35 : 1);
    let by = Math.sin(ang) * dist * 0.85;
    // não deixa o que está perto da câmera cobrir o meio do doce
    if (z > 0.6 && Math.hypot(bx, by) < raio * 1.2){ bx *= 1.5; by *= 1.5; }
    // celular: o texto fica embaixo, então nada desce além da base do doce
    if (larg < 900 && by > raio * 0.85){ by = raio * (0.55 + r() * 0.3); bx = Math.sign(bx || 1) * Math.max(Math.abs(bx), raio * 1.15); }
    // computador: o texto fica à esquerda, então os ingredientes não passam de 46% da tela
    if (larg >= 900){
      const centro = caixa.left + caixa.width / 2 - el.getBoundingClientRect().left;
      const minimo = larg * 0.47 - centro;
      if (bx < minimo) bx = minimo + r() * raio * 0.3;
    }

    const escala = 0.75 + (z + 1) * 0.55;                 // longe = menor, perto = maior
    const [w, h] = TAM[tipo];
    const fator = tipo === 'noz' || tipo === 'damasco' ? Math.min(1.25, raio / 150) : Math.min(1.3, raio / 140);
    const desfoque = z > 0.6 ? 2.5 + (z - 0.6) * 6 : (z < -0.5 ? 1.6 : 0);

    const p = document.createElement('div');
    p.className = 'v-p';
    p.innerHTML = `<div class="v-pb"><span class="v-pi"></span></div>`;
    const pb = p.firstChild, pi = pb.firstChild;
    const W = w * escala * fator, H = h * escala * fator;
    pb.style.cssText = `left:${-W/2}px; top:${-H/2}px; width:${W}px; height:${H}px; z-index:${z > 0.6 ? 4 : 1};`
      + (desfoque ? `filter:blur(${desfoque.toFixed(1)}px);` : '') + (z < -0.5 ? 'opacity:.75;' : '');
    pi.style.cssText = `width:100%; height:100%; --r0:${Math.round(r()*360)}deg; --r1:${Math.round(r()*360)}deg;`
      + `--dur:${(4 + r()*4).toFixed(1)}s; --atraso:${(-r()*6).toFixed(1)}s;`;
    if (tipo === 'noz' || tipo === 'damasco') pi.innerHTML = `<img src="vitrine/${tipo}.webp" alt="" draggable="false">`;
    else pi.classList.add('ing-' + tipo);

    // o que está perto da câmera fica NA FRENTE do doce
    if (z > 0.6) p.style.zIndex = 4;
    palco.appendChild(p);
    particulas.push({ no: p, z, bx, by });

    if (explodir && !reduzir){
      pb.animate([
        { transform:`translate(${-bx}px, ${-by}px) scale(.15) rotate(-90deg)`, opacity:0 },
        { opacity:1, offset:.25 },
        { transform:'translate(0,0) scale(1) rotate(0deg)', opacity: z < -0.5 ? .75 : 1 }
      ], { duration: 900 + r() * 500, delay: 80 + r() * 160, easing:'cubic-bezier(.16,1,.3,1)', fill:'backwards' });
    }
  });
  posicionar();
}

/* ---------- 3D: mouse, dedo ou celular inclinado ---------- */
let alvoX = 0, alvoY = 0, mx = 0, my = 0, temInclinacao = false, ultimoMexer = 0;
function posicionar(){
  for (const q of particulas){
    const k = 10 + (q.z + 1) * 26;            // o que está perto anda mais = profundidade
    q.no.style.transform = `translate3d(${(q.bx + mx * k).toFixed(1)}px, ${(q.by + my * k).toFixed(1)}px, 0)`;
  }
  const caixa = $v('.v-doce-caixa');
  caixa.style.setProperty('--ry', (mx * 16).toFixed(2) + 'deg');
  caixa.style.setProperty('--rx', (-my * 12).toFixed(2) + 'deg');
  caixa.style.setProperty('--dx', (mx * 10).toFixed(1) + 'px');
  caixa.style.setProperty('--dy', (my * 8).toFixed(1) + 'px');
  el.querySelectorAll('.v-palavra').forEach(w => {
    w.style.setProperty('--px', (-mx * 22).toFixed(1) + 'px');
    w.style.setProperty('--py', (-my * 12).toFixed(1) + 'px');
  });
}
function quadro(t){
  if (visivel){
    // sem mouse nem inclinação: balanço suave sozinho, pra sempre parecer vivo
    if (!temInclinacao && performance.now() - ultimoMexer > 2500 && !reduzir){
      alvoX = Math.sin(t / 2300) * 0.45; alvoY = Math.cos(t / 3100) * 0.3;
    }
    mx += (alvoX - mx) * 0.07; my += (alvoY - my) * 0.07;
    posicionar();
  }
  requestAnimationFrame(quadro);
}
el.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  const b = el.getBoundingClientRect();
  alvoX = ((e.clientX - b.left) / b.width) * 2 - 1;
  alvoY = ((e.clientY - b.top) / b.height) * 2 - 1;
  ultimoMexer = performance.now();
});
window.addEventListener('deviceorientation', e => {
  if (e.gamma == null) return;
  temInclinacao = true;
  alvoX = Math.max(-1, Math.min(1, e.gamma / 25));
  alvoY = Math.max(-1, Math.min(1, (e.beta - 45) / 25));
}, { passive:true });

/* ---------- desenhar um doce ---------- */
function pintarCores(v){
  el.classList.toggle('clara', !!v.clara);
  el.style.setProperty('--v-fundo', v.fundo);
  el.style.setProperty('--v-luz', v.luz);
  el.style.setProperty('--v-palavra', v.palavraCor);
  el.style.setProperty('--v-tinta', v.tinta);
  el.style.setProperty('--v-suave', v.clara ? 'rgba(59,36,24,.72)' : 'color-mix(in srgb, ' + v.tinta + ' 75%, transparent)');
  el.style.setProperty('--v-destaque', v.destaque);
  el.style.setProperty('--v-no-destaque', v.no);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', v.fundo);
}

function pintarTexto(lista, animar){
  const { v, p } = lista[atual];
  const info = $v('.v-info');
  info.innerHTML = `
    <div class="v-num">${String(atual + 1).padStart(2,'0')} / ${String(lista.length).padStart(2,'0')} · feita à mão</div>
    <h2 class="v-nome">${p.nome}</h2>
    <p class="v-desc">${p.desc || ''}</p>
    <div class="v-compra">
      <span class="v-preco">${dinheiro(p.preco)}<small>/un</small></span>
      <button class="v-add" data-add="${p.id}" aria-label="Colocar ${p.nome} na sacola">
        Colocar na sacola <span class="n"></span>
      </button>
    </div>`;
  if (animar) [...info.children].forEach((c, i) => { c.classList.add('v-entra'); c.style.animationDelay = (i * 70) + 'ms'; });
  contar();

  $v('.v-minis').innerHTML = lista.map((x, i) =>
    `<button class="v-mini" data-vitrine="${i}" aria-label="${x.p.nome}" aria-current="${i === atual}">
       <img src="vitrine/${x.v.img}.webp" alt="" draggable="false"></button>`).join('');
}

function contar(){
  const b = $v('.v-add'); if (!b) return;
  const n = sacola.get(b.dataset.add) || 0;
  b.classList.toggle('tem', n > 0);
  b.querySelector('.n').textContent = n;
}

function ir(novo, direcao){
  const lista = ativos();
  if (!lista.length) return;
  novo = (novo + lista.length) % lista.length;
  if (trocando || (novo === atual && direcao)) return;
  trocando = true;
  const antes = atual; atual = novo;
  const { v } = lista[atual];
  const dir = direcao || (novo > antes ? 1 : -1);

  // 1) fundo novo abre em círculo
  const onda = $v('.v-onda');
  onda.style.setProperty('--o-fundo', v.fundo);
  onda.style.setProperty('--o-luz', v.luz);
  onda.classList.remove('abre'); void onda.offsetWidth; onda.classList.add('abre');

  // 2) doce velho sai girando, o novo entra do outro lado
  const caixa = $v('.v-doce-caixa');
  const velho = caixa.querySelector('.v-doce');
  const novoImg = new Image();
  novoImg.className = 'v-doce'; novoImg.alt = lista[atual].p.nome; novoImg.draggable = false;
  novoImg.src = `vitrine/${v.img}.webp`;
  velho.animate([{ transform:'none', opacity:1 },
                 { transform:`translateX(${-dir*60}%) rotate(${-dir*35}deg) scale(.55)`, opacity:0 }],
                { duration: reduzir ? 1 : 520, easing:'cubic-bezier(.6,0,.8,.4)', fill:'forwards' })
       .onfinish = () => velho.remove();
  caixa.appendChild(novoImg);
  novoImg.animate([{ transform:`translateX(${dir*60}%) rotate(${dir*35}deg) scale(.55)`, opacity:0 },
                   { transform:'none', opacity:1 }],
                  { duration: reduzir ? 1 : 900, delay: reduzir ? 0 : 260, easing:'cubic-bezier(.16,1,.3,1)', fill:'backwards' });

  // 3) palavra gigante: a velha sobe e some, a nova sobe de baixo
  const palavras = $v('.v-palavras');
  const pv = palavras.querySelector('.v-palavra');
  const pn = document.createElement('div'); pn.className = 'v-palavra'; pn.textContent = v.palavra;
  pn.style.color = v.palavraCor;
  if (pv){
    pv.animate([{ opacity:1, translate:'0 0' }, { opacity:0, translate:'0 -30%' }], { duration: reduzir ? 1 : 450, fill:'forwards' })
      .onfinish = () => pv.remove();
  }
  palavras.appendChild(pn);
  pn.animate([{ opacity:0, translate:'0 35%' }, { opacity:1, translate:'0 0' }],
             { duration: reduzir ? 1 : 800, delay: reduzir ? 0 : 200, easing:'cubic-bezier(.16,1,.3,1)', fill:'backwards' });

  setTimeout(() => {
    pintarCores(v);
    pintarTexto(lista, true);
    montarIngredientes(v, true);
  }, reduzir ? 0 : 260);
  setTimeout(() => { trocando = false; }, reduzir ? 50 : 900);
  if (direcao !== undefined) try { tocar('toc'); } catch(e){}
}

/* ---------- comandos ---------- */
el.addEventListener('click', e => {
  const m = e.target.closest('[data-vitrine]');
  if (m){ pausar(); ir(Number(m.dataset.vitrine), Number(m.dataset.vitrine) > atual ? 1 : -1); return; }
  if (e.target.closest('.v-seta.ant')){ pausar(); ir(atual - 1, -1); return; }
  if (e.target.closest('.v-seta.prox')){ pausar(); ir(atual + 1, 1); return; }
  if (e.target.closest('.v-add')){ pausar(); setTimeout(contar, 0); }
});

// deslizar com o dedo (ou arrastar com o mouse)
let x0 = null, y0 = 0;
el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; x0 = e.clientX; y0 = e.clientY; });
el.addEventListener('pointerup', e => {
  if (x0 === null) return;
  const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3){ pausar(); ir(atual + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); }
});
el.addEventListener('pointercancel', () => { x0 = null; });
document.addEventListener('keydown', e => {
  if (!visivel || document.getElementById('folha')?.classList.contains('aberta')) return;
  if (e.key === 'ArrowRight'){ pausar(); ir(atual + 1, 1); }
  if (e.key === 'ArrowLeft'){ pausar(); ir(atual - 1, -1); }
});

// troca sozinho a cada 6 s; para 15 s depois que a pessoa mexe
function pausar(){ pausadoAte = performance.now() + 15000; }
function ligarAutoplay(){
  if (reduzir) return;
  autoplay = setInterval(() => {
    if (!visivel || document.hidden || trocando || performance.now() < pausadoAte) return;
    if (document.getElementById('folha')?.classList.contains('aberta')) return;
    ir(atual + 1);
  }, 6000);
}
new IntersectionObserver(([e]) => { visivel = e.isIntersecting; }, { threshold:.25 }).observe(el);

/* ---------- status aberto/fechado no topo ---------- */
function pintarStatus(){
  try {
    const e = estadoLoja();
    const s = $v('.v-status');
    s.className = 'v-status ' + (e.aberto ? 'aberto' : 'fechado');
    s.innerHTML = `<i aria-hidden="true"></i><span>${e.texto}</span>`;
  } catch(e){}
}

/* ---------- a sacola mudou em qualquer lugar do site → atualiza o número ---------- */
const seloOriginal = window.atualizarSelo;
if (typeof seloOriginal === 'function'){
  window.atualizarSelo = function(b){ seloOriginal(b); contar(); };
}

/* ---------- o banco mudou preço/nome → redesenha sem animar ---------- */
let assinatura = '';
setInterval(() => {
  const lista = ativos();
  const nova = JSON.stringify(lista.map(x => [x.p.id, x.p.nome, x.p.preco, x.p.desc]));
  if (nova !== assinatura && !trocando){
    assinatura = nova;
    if (atual >= lista.length) atual = 0;
    if (lista.length) pintarTexto(lista, false);
  }
  pintarStatus();
}, 2000);

let tempoResize;
window.addEventListener('resize', () => {
  clearTimeout(tempoResize);
  tempoResize = setTimeout(() => { const l = ativos(); if (l.length) montarIngredientes(l[atual].v, false); }, 200);
});

/* ---------- começar ---------- */
function comecar(){
  const lista = ativos();
  if (!lista.length){ el.hidden = true; return; }
  const { v } = lista[0];
  pintarCores(v);
  $v('.v-doce-caixa').insertAdjacentHTML('beforeend',
    `<img class="v-doce" src="vitrine/${v.img}.webp" alt="${lista[0].p.nome}" draggable="false" fetchpriority="high">`);
  const pv = document.createElement('div'); pv.className = 'v-palavra'; pv.textContent = v.palavra;
  $v('.v-palavras').appendChild(pv);
  pintarTexto(lista, true);
  pintarStatus();
  assinatura = JSON.stringify(lista.map(x => [x.p.id, x.p.nome, x.p.preco, x.p.desc]));
  // espera o doce ter tamanho pra espalhar os ingredientes em volta dele
  requestAnimationFrame(() => montarIngredientes(v, true));
  requestAnimationFrame(quadro);
  ligarAutoplay();
  // carrega as outras fotos já, pra troca não piscar
  lista.slice(1).forEach(x => { const i = new Image(); i.src = `vitrine/${x.v.img}.webp`; });
  ['noz','damasco'].forEach(n => { const i = new Image(); i.src = `vitrine/${n}.webp`; });
}
comecar();
})();
