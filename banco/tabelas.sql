-- O schema neon_auth é criado pelo Neon ao ativar o login. O site acessa com o usuário
-- arquiba_site, que só lê e escreve no schema public.
create table public.torcedor (
  usuario_id uuid primary key references neon_auth."user"(id) on delete cascade,
  time_id text not null check (time_id ~ '^[0-9]{1,8}$'),
  atualizado_em timestamptz not null default now()
);

-- Rede da torcida: perfis, notas, comentários, listas e avisos
alter table public.torcedor alter column time_id drop not null, add column nome text unique check (nome ~ '^[a-z0-9_.]{3,20}$'), add column bio text not null default '' check (length(bio) <= 160), add column ligas text[] not null default '{}', add column moderador boolean not null default false, add column criado_em timestamptz not null default now();
create table public.partida (id text primary key, liga text not null, competicao text not null, data timestamptz not null, situacao text not null, casa_id text, casa_nome text not null, casa_escudo text, casa_gols smallint, fora_id text, fora_nome text not null, fora_escudo text, fora_gols smallint, aviso_inicio timestamptz, aviso_fim timestamptz, atualizada_em timestamptz not null default now());
create table public.escalado (partida_id text references public.partida on delete cascade, jogador_id text, time_id text, nome text not null, numero text not null default '', titular boolean not null, primary key (partida_id, jogador_id));
create table public.torcida (usuario_id uuid references public.torcedor on delete cascade, partida_id text references public.partida on delete cascade, lado text not null check (lado in ('casa','neutro','fora')), primary key (partida_id, usuario_id));
create table public.vou_ver (usuario_id uuid references public.torcedor on delete cascade, partida_id text references public.partida on delete cascade, criado_em timestamptz not null default now(), primary key (partida_id, usuario_id));
create table public.nota (usuario_id uuid references public.torcedor on delete cascade, partida_id text references public.partida on delete cascade, valor smallint not null check (valor between 1 and 10), criada_em timestamptz not null default now(), primary key (partida_id, usuario_id));
create index on public.nota (usuario_id, criada_em desc);
create index on public.nota (criada_em desc);
create table public.nota_jogador (usuario_id uuid references public.torcedor on delete cascade, partida_id text, jogador_id text, valor smallint not null check (valor between 1 and 10), primary key (partida_id, jogador_id, usuario_id), foreign key (partida_id, jogador_id) references public.escalado on delete cascade);
create index on public.nota_jogador (usuario_id);
create table public.craque (usuario_id uuid references public.torcedor on delete cascade, partida_id text, jogador_id text not null, primary key (partida_id, usuario_id), foreign key (partida_id, jogador_id) references public.escalado on delete cascade);
create table public.favorita (usuario_id uuid references public.torcedor on delete cascade, partida_id text references public.partida on delete cascade, criada_em timestamptz not null default now(), primary key (usuario_id, partida_id));
create table public.comentario (id bigint generated always as identity primary key, usuario_id uuid not null references public.torcedor on delete cascade, partida_id text not null references public.partida on delete cascade, texto text not null check (length(texto) between 1 and 280), minuto text, placar text, oculto boolean not null default false, criado_em timestamptz not null default now());
create index on public.comentario (partida_id, id desc);
create index on public.comentario (usuario_id, criado_em desc);
create table public.curtida (usuario_id uuid references public.torcedor on delete cascade, comentario_id bigint references public.comentario on delete cascade, primary key (comentario_id, usuario_id));
create table public.seguidor (usuario_id uuid references public.torcedor on delete cascade, seguido_id uuid references public.torcedor on delete cascade, primary key (usuario_id, seguido_id), check (usuario_id <> seguido_id));
create index on public.seguidor (seguido_id);
create table public.bloqueio (usuario_id uuid references public.torcedor on delete cascade, bloqueado_id uuid references public.torcedor on delete cascade, primary key (usuario_id, bloqueado_id), check (usuario_id <> bloqueado_id));
create index on public.bloqueio (bloqueado_id);
create table public.denuncia (id bigint generated always as identity primary key, usuario_id uuid not null references public.torcedor on delete cascade, comentario_id bigint references public.comentario on delete cascade, denunciado_id uuid references public.torcedor on delete cascade, motivo text not null check (length(motivo) <= 40), resolvida boolean not null default false, criada_em timestamptz not null default now(), unique (usuario_id, comentario_id), unique (usuario_id, denunciado_id), check (num_nonnulls(comentario_id, denunciado_id) = 1));
create table public.lista (id bigint generated always as identity primary key, usuario_id uuid not null references public.torcedor on delete cascade, nome text not null check (length(nome) between 1 and 40), criada_em timestamptz not null default now());
create table public.lista_partida (lista_id bigint references public.lista on delete cascade, partida_id text references public.partida on delete cascade, criada_em timestamptz not null default now(), primary key (lista_id, partida_id));
create table public.inscricao (endpoint text primary key, usuario_id uuid not null references public.torcedor on delete cascade, p256dh text not null, auth text not null);
create table public.controle (chave text primary key, quando timestamptz not null);
insert into public.controle values ('avisos', '2000-01-01');
grant select, insert, update, delete on all tables in schema public to arquiba_site;
