-- ---------- Bandeau d'information sur les boutiques clients (Casino, L'Escale) ----------
create table if not exists infos_boutique (
  boutique text primary key,          -- 'casino' ou 'escale'
  message text not null default '',
  type text not null default 'info',  -- 'info', 'ouvert' ou 'ferme'
  actif boolean not null default false,
  jusqu_au date,                      -- facultatif : le bandeau disparaît après cette date
  updated_at timestamptz not null default now()
);
alter table infos_boutique enable row level security;
drop policy if exists "accès interne complet" on infos_boutique;
create policy "accès interne complet" on infos_boutique for all using (true) with check (true);
