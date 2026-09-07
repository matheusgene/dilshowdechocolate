-- ============================================================
--  Dilshowdechocolate — banco de dados (Supabase / Postgres)
--  COMO USAR: Supabase > SQL Editor > New query > cole TUDO
--  isto aqui > botão RUN. Pode rodar de novo sem quebrar nada.
-- ============================================================

-- ---------- 1. TABELAS ----------

create table if not exists public.produtos (
  id         uuid primary key default gen_random_uuid(),
  nome       text    not null default 'Nova trufa',
  descricao  text    not null default '',
  preco      numeric(10,2) not null default 0,
  foto       text    not null default '',
  ordem      integer not null default 0,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);

create table if not exists public.loja (
  id             integer primary key default 1,
  nome           text not null default 'Dilshowdechocolate',
  frase          text not null default 'Trufas artesanais feitas à mão',
  whatsapp       text not null default '',
  aviso          text not null default '',
  modo           text not null default 'auto',   -- auto | aberta | fechada
  horarios       jsonb not null default '[
    {"aberto": false, "abre": "09:00", "fecha": "18:00"},
    {"aberto": true,  "abre": "09:00", "fecha": "18:00"},
    {"aberto": true,  "abre": "09:00", "fecha": "18:00"},
    {"aberto": true,  "abre": "09:00", "fecha": "18:00"},
    {"aberto": true,  "abre": "09:00", "fecha": "18:00"},
    {"aberto": true,  "abre": "09:00", "fecha": "18:00"},
    {"aberto": true,  "abre": "09:00", "fecha": "14:00"}
  ]'::jsonb,
  atualizado_em  timestamptz not null default now(),
  constraint loja_e_unica check (id = 1)
);

-- ---------- 2. QUEM PODE LER E QUEM PODE MEXER ----------
-- Visitante (chave publishable): SÓ LÊ.
-- Você, depois de entrar com e-mail e senha: mexe em tudo.

alter table public.produtos enable row level security;
alter table public.loja     enable row level security;

drop policy if exists "qualquer um le produtos" on public.produtos;
create policy "qualquer um le produtos"
  on public.produtos for select to anon, authenticated using (true);

drop policy if exists "so o dono mexe em produtos" on public.produtos;
create policy "so o dono mexe em produtos"
  on public.produtos for all to authenticated using (true) with check (true);

drop policy if exists "qualquer um le a loja" on public.loja;
create policy "qualquer um le a loja"
  on public.loja for select to anon, authenticated using (true);

drop policy if exists "so o dono mexe na loja" on public.loja;
create policy "so o dono mexe na loja"
  on public.loja for all to authenticated using (true) with check (true);

-- ---------- 3. TEMPO REAL ----------
-- faz o site do cliente receber a mudança sem apertar F5

do $$
begin
  begin
    alter publication supabase_realtime add table public.produtos;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.loja;
  exception when duplicate_object then null;
  end;
end $$;

alter table public.produtos replica identity full;
alter table public.loja     replica identity full;

-- ---------- 4. PASTA DAS FOTOS ----------

insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', true)
on conflict (id) do update set public = true;

drop policy if exists "foto e publica" on storage.objects;
create policy "foto e publica"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'fotos');

drop policy if exists "so o dono envia foto" on storage.objects;
create policy "so o dono envia foto"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos');

drop policy if exists "so o dono troca foto" on storage.objects;
create policy "so o dono troca foto"
  on storage.objects for update to authenticated
  using (bucket_id = 'fotos') with check (bucket_id = 'fotos');

drop policy if exists "so o dono apaga foto" on storage.objects;
create policy "so o dono apaga foto"
  on storage.objects for delete to authenticated
  using (bucket_id = 'fotos');

-- ---------- 5. CONTEÚDO INICIAL ----------

insert into public.loja (id) values (1) on conflict (id) do nothing;

insert into public.produtos (nome, descricao, preco, foto, ordem)
select * from (values
  ('Trufa de Laranja',    'Chocolate branco com recheio cremoso de laranja e casca cristalizada por cima.', 8.00,  'fotos/laranja.jpg',     10),
  ('Trufa de Damasco',    'Chocolate branco com damasco em calda — docinha na medida certa.',                8.00,  'fotos/damasco.jpg',     20),
  ('Trufa de Nozes',      'Chocolate meio amargo, recheio de nozes e fios de chocolate branco.',             9.00,  'fotos/nozes.jpg',       30),
  ('Trufa Ao Leite',      'A clássica: ganache de chocolate ao leite, casquinha crocante.',                  7.00,  'fotos/ao-leite.jpg',    40),
  ('Trufa Meio Amargo',   'Para quem gosta de chocolate de verdade: 60% cacau, pouco açúcar.',               8.00,  'fotos/meio-amargo.jpg', 50),
  ('Trufa Gold',          'Ao leite com fios de ouro comestível. A da festa.',                              12.00,  'fotos/gold.jpg',        60),
  ('Trufa de Caramelo',   'Caramelo salgado com crocante dourado em cima.',                                 10.00, 'fotos/caramelo.jpg',    70),
  ('Trufa Duo',           'Ao leite com listras de chocolate branco.',                                       8.00,  'fotos/duo.jpg',         80),
  ('Brigadeiro Gourmet',  'Brigadeiro de panela coberto de granulado belga crocante.',                       6.00,  'fotos/brigadeiro.jpg',  90),
  ('Caixa Sortida',       'Caixa com 12 unidades sortidas — você escolhe os sabores no WhatsApp.',          85.00,  'fotos/sortida.jpg',    100)
) as novo
where not exists (select 1 from public.produtos);

-- ---------- PRONTO ----------
select 'Banco criado. Produtos: ' || count(*)::text from public.produtos;
