# Dilshow de Chocolates — site da loja de trufas

Leia isto antes de mexer. O dono (Matheus) não é programador: fale em português simples,
faça as coisas por ele e mostre o resultado.

## Onde está no ar
- **Site que ele divulga:** https://dilshowdechocolates.netlify.app  (cliente)
- **Painel do dono:** https://dilshowdechocolates.netlify.app/admin  (o `_redirects` tira o .html)
- Este repositório TAMBÉM é publicado pelo GitHub Pages
  (https://matheusgene.github.io/dilshowdechocolate/), mas o link oficial é o do Netlify.
- O site antigo (versão que veio antes desta) está guardado na branch `site-antigo`.

### Como publicar uma mudança
O Netlify está LIGADO a este repositório (desde 10/12/2026): é só fazer `git push` na `main`
e o site no ar se atualiza sozinho em ~1 minuto. Não precisa build (site estático, raiz do repo).
Depois do push, conferir abrindo https://dilshowdechocolates.netlify.app (Ctrl+F5).
`CLAUDE.md`, `README.md` e `banco.sql` ficam escondidos do público pelo `_redirects`.

## Os arquivos
| arquivo | o que é |
|---|---|
| `index.html` | o site inteiro do cliente (HTML único de ~320 KB, fotos e logo em base64 lá dentro) |
| `admin.html` / `admin.js` | o painel: entra com e-mail e senha, muda preço, foto, nome, horário |
| `config.js` | URL do Supabase + chave **publishable** (pode ficar à vista: só lê) |
| `banco.js` | conversa com o Supabase |
| `estilo.css` | visual do painel |
| `banco.sql` | o banco como foi criado no começo (as travas de segurança vieram depois, ver abaixo) |
| `*.mp4` + `*-capa.webp` | os filminhos dos doces e o 1º quadro de cada um |
| `og.jpg` | a imagem que aparece quando o link é mandado no WhatsApp (1200x630) |
| `icone.png` | ícone da aba |
| `tp-capa.webp` | sem uso hoje (o prestígio voltou a usar a foto) |

## A loja
- 8 doces: trufa R$4,00 · damasco R$3,50 · nozes R$6,00 · tradicional R$2,80 ·
  brigadeiro e casadinho R$2,50 … combos de 1/50/100, pedido mínimo R$25.
- Pedido sai pelo WhatsApp **(71) 98712-7443**; Instagram @dilshowdechocolate.
- Entrega 14h–20h, cozinha no Engenho Velho de Brotas, tabela de 33 bairros de Salvador com km.
- **Frete é ESTIMATIVA** (R$7,90 + R$1,90/km, mínimo R$9,90). `CONFIG.apiFrete = null`:
  Uber Direct de verdade precisaria de backend. A tela avisa o cliente.

## Banco (Supabase)
- Projeto ref `atoxtdcyzmltdznyjzeu`, tabelas `produtos` e `loja`, bucket `fotos`.
- Ficou pausado de out/2026 até 10/12/2026 (plano grátis pausa por falta de uso; foi religado
  com "Resume project"). Se voltar a dar "DNS não existe", é pausa de novo.
  O site continua funcionando com o **plano B** (o `const PRODUTOS` dentro do `index.html`:
  aparece na hora e vale se o banco não responder — o site nunca abre vazio).
  Pausado, o **/admin não funciona** até clicar em **Resume project** no dashboard do Supabase.
- Tempo real: websocket do supabase-js + uma conferida a cada 20 s e ao voltar pra aba.
  `baixarDoBanco` compara uma assinatura JSON e só redesenha se algo mudou.

### Segurança (três trancas — não desfazer)
1. Cadastro de usuário **fechado** no Supabase.
2. Trigger `trg_so_o_dono_se_cadastra` (BEFORE INSERT em `auth.users`): só aceita o e-mail do dono.
3. Policies de produtos, loja e storage.objects presas a `public.eh_o_dono()`
   (`auth.jwt() ->> 'email'`).

⚠️ **O 204 engana:** quando a RLS bloqueia UPDATE/DELETE, o Supabase responde 204 como se
tivesse dado certo, mas não mexe em nada. Sempre conferir relendo os dados depois.
Nunca digitar a senha dele nem criar conta por ele.

## Vitrine 3D (primeira tela)
- `vitrine.css` + `vitrine.js` + pasta `vitrine/` (recortes sem fundo, 640x640 webp).
  Um doce por tela, cor própria, palavra gigante atrás, ingredientes em 3 profundidades
  (parallax com mouse / celular inclinado / balanço sozinho), troca a cada 6 s, desliza com o dedo.
- Mapa `VITRINE` no `vitrine.js`, chaveado pelo nome sem acento (igual ao `FILMES`).
  Doce novo = recorte em `vitrine/<img>.webp` + uma linha no mapa. Doce fora do banco some sozinho.
- O botão usa `data-add` (o mesmo do cardápio) → cai na mesma sacola.
- Recortes feitos com `rembg` (modelo isnet; o damasco precisou do `birefnet-general`).
  `noz.webp` e `damasco.webp` são ingredientes tirados das próprias fotos.

## App (PWA) e sons
- Barra de baixo estilo Instagram (pílula branca, só ícones, bolha cinza que desliza: `moverBolha()`).
  5 botões: Cardápio, Benefícios, Entrega, **App**, Sacola. Aberto pelo ícone instalado, o botão App some
  (classe `instalado` no `<html>`).
- Botão App abre a folha `#folha-app` com o passo a passo iPhone/Android (desenhinho de cada tela, igual
  à sala da mentoria). No Android com Chrome aparece "Instalar agora" (`beforeinstallprompt`).
  Dentro do Instagram/TikTok avisa pra abrir no navegador.
- `manifest.webmanifest` + `app/` (ícones feitos do emblema da logo) + `sw.js` (página sempre da internet,
  fotos do cache; NÃO toca no Supabase).
- **Notificações (futuro):** o `sw.js` já trata `push` e `notificationclick` ({titulo, texto, link}).
  Falta: chaves VAPID, pedir permissão no app, guardar a inscrição (tabela no Supabase) e uma função
  que envia (Edge Function do Supabase). No iPhone só funciona com o app instalado (iOS 16.4+).
- **Abertura (splash):** `abertura.mp4` (vídeo da logo gerado no Dola/Seedance 2.0, recortado sem a marca
  "Dola AI", H.264 540x916, ~200 KB). `#splash` logo depois do `<body>`, com script próprio: 1x por visita
  (sessionStorage `dilshow_abertura`), pula sozinha com economia de dados / reduzir movimento / vídeo que não
  começa em 1,8 s / erro; máx. 7 s; botão "Pular". No computador, uma cópia borrada preenche as laterais.
  Pra testar sem ela: `?sem-abertura`.
  O vídeo do Seedance começa com 2 quadros da logo inteira (a imagem de referência): foram cortados.
  Tem SOM (trilha do próprio Seedance): tenta tocar com som; se o navegador bloquear (antes do 1º toque),
  toca mudo e mostra "🔊 Toque para ouvir" (um toque em qualquer lugar liga). "Pular" abaixa o som suave.
  Trocou o arquivo? Suba o `?v=` no `src` (são 2 vídeos: o principal e o fundo borrado).
- Sons: `tocar()` sintetiza na hora (WebAudio, eco leve, vibração curtinha no Android):
  `pop` (sacola), `tique` (abas/botões), `toc` (tirar), `swoosh` (troca na vitrine), `abre`/`fecha`
  (folhas), `pronto` (pedido). O silencioso do iPhone corta tudo — é normal.
  Destravar: o motor (`criarAudio`) é montado no load; `liberarSom` roda em TODO pointerdown/pointerup/
  touchend/click/keydown até o estado ser `running` (no celular só o dedo SUBINDO vale como gesto; o iPhone
  desliga o som ao sair do site). Som pedido com o motor desligado toca assim que religar (até 0,9 s).

## Filminhos dos doces
- Mapa `FILMES` no `index.html`, chaveado pelo **nome do doce sem acento** (o id vem do banco).
  Doce novo ganha filme pondo o arquivo na pasta e uma linha no mapa.
- Regra dele: se o 1º quadro do vídeo é **só o doce**, o vídeo VIRA a foto (`capa` = 1º quadro).
  Se o 1º quadro já tem a mão (prestígio), `capa: null` → fica a foto e o filme entra por cima.
- O vai-e-volta está no próprio ARQUIVO (playbackRate negativo não funciona no Chrome):
  `[0:v]crop=1080:1080:X:0,scale=480:480,fps=24,split[a][b];[b]reverse,trim=start_frame=1:end_frame=95,setpts=PTS-STARTPTS[br];[a][br]concat=n=2:v=1`
  480x480, CRF 27, sem áudio. Cortes: chocolate x=400, prestígio x=390, brigadeiro x=410, casadinho x=360.
- Ao sair do doce: `currentTime = 0` (senão o vídeo parado mostra o último quadro, não a foto).
- Em 2g/3g/saveData o vídeo só baixa quando o mouse entra no card ou no 1º toque.

## Armadilhas
- Testar vídeo/transição em **aba escondida** não funciona (o Chrome congela): parece bug e não é.
- Screenshot não desenha imagem com `loading="lazy"`: conferir com `img.naturalWidth`.
- Netlify: projeto novo nasce **privado** (Visitor access > Public) e com o selo
  "Powered by Netlify" tapando o botão Sacola (desligar o badge).
