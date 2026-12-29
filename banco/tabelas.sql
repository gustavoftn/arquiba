-- O schema neon_auth é criado pelo Neon ao ativar o login. O site acessa com o usuário
-- arquiba_site, que só lê e escreve no schema public.
create table public.torcedor (
  usuario_id uuid primary key references neon_auth."user"(id) on delete cascade,
  time_id text not null check (time_id ~ '^[0-9]{1,8}$'),
  atualizado_em timestamptz not null default now()
);
