# Dilshowdechocolate

- **Site do cliente:** https://matheusgene.github.io/dilshowdechocolate/
- **Painel do dono:** https://matheusgene.github.io/dilshowdechocolate/admin.html
- **Banco (Supabase):** projeto `dilshowdechocolate`, ref `atoxtdcyzmltdznyjzeu`

Site da loja + painel do dono. Sem programa pra instalar: são arquivos soltos que
o GitHub publica e um banco de dados no Supabase que guarda tudo.

## Os arquivos

| arquivo | o que é |
|---|---|
| `index.html` | o site que o **cliente** vê |
| `admin.html` | o **painel** — só entra com e-mail e senha |
| `config.js` | onde ficam a URL e a chave do Supabase (**os 2 valores que você preenche**) |
| `banco.js` | conversa com o banco (não precisa mexer) |
| `loja.js` / `admin.js` | o que faz cada tela funcionar |
| `estilo.css` | as cores e o desenho |
| `banco.sql` | o que colar no Supabase **uma vez só**, pra criar o banco |
| `fotos/` | as fotos que já vieram com o site |

## Como funciona

```
   você no admin.html  ─────►  Supabase (banco)  ─────►  cliente no index.html
   muda preço / foto            guarda pra sempre        a tela dele muda sozinha
```

O cliente **não precisa recarregar a página**: o Supabase avisa o site na hora.

## O que o painel deixa mudar

- foto, nome, descrição e preço de cada trufa
- esconder uma trufa (👁) sem apagar, ou apagar de vez
- a ordem em que elas aparecem (setas ▲▼)
- horário de abrir e fechar de cada dia da semana
- "abrir" ou "fechar" na força, sem esperar o horário
- nome da loja, frase da capa, WhatsApp e um recado no topo

## Segurança

A chave que fica no `config.js` é a **publishable**: com ela só dá pra **ler**.
Para mudar qualquer coisa é preciso entrar no `admin.html` com e-mail e senha.
Quem tem a chave não consegue mexer no seu cardápio — isso é garantido pelas
*policies* de RLS que o `banco.sql` criou.

## Se algo der errado

| sintoma | causa quase sempre |
|---|---|
| "Falta ligar o banco de dados" | `config.js` está sem a URL/chave |
| cardápio vazio no site | o `banco.sql` não foi rodado, ou a policy de leitura não existe |
| "O banco recusou" no painel | a sessão caiu — sair e entrar de novo |
| a foto não sobe | o *bucket* `fotos` não existe (roda o `banco.sql` de novo) |
| mudei e o cliente não viu | o Realtime não está ligado na tabela (parte 3 do `banco.sql`) |
