create schema coreflow_private;
revoke all on schema coreflow_private from public, anon, authenticated;

create table public.entreprise (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  coordonnees jsonb not null default '{}'
);
create table public.site (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprise,
  code text not null,
  nom text not null,
  unique (entreprise_id, code),
  unique (id, entreprise_id)
);
create table public.utilisateur (
  id uuid primary key references auth.users,
  nom text not null,
  email text not null,
  statut text not null default 'actif' check (statut in ('actif', 'suspendu'))
);
create table public.membre_entreprise (
  id uuid primary key default gen_random_uuid(),
  utilisateur_id uuid not null references public.utilisateur,
  entreprise_id uuid not null references public.entreprise,
  type_membre text not null check (type_membre in ('interne','consultant','externe')),
  statut text not null check (statut in ('invite','actif','suspendu')),
  invite_par uuid references public.utilisateur,
  date_invitation timestamptz not null default now(),
  date_activation timestamptz,
  unique (utilisateur_id, entreprise_id)
);
create index membre_entreprise_entreprise_idx on public.membre_entreprise (entreprise_id);
create table public.role (
  id text primary key,
  libelle text not null unique
);
create table public.permission (
  id bigint generated always as identity primary key,
  module text not null,
  action text not null check (action in ('R','C','U','V','G')),
  unique (module, action)
);
create table public.role_permission (
  role_id text references public.role,
  permission_id bigint references public.permission,
  primary key (role_id, permission_id)
);
create table public.heritage_role (
  parent_id text references public.role,
  enfant_id text references public.role,
  primary key (parent_id, enfant_id),
  check (parent_id <> enfant_id)
);
create table public.produit (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprise,
  reference text not null,
  designation text not null,
  unique (entreprise_id, reference),
  unique (id, entreprise_id)
);
create table public.modele (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprise,
  client text not null,
  type text not null,
  version integer not null check (version > 0),
  contenu jsonb not null,
  unique (entreprise_id, client, type, version),
  unique (id, entreprise_id)
);
create table public.grille_cotation (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprise,
  client text not null,
  type text not null,
  version integer not null check (version > 0),
  contenu jsonb not null,
  unique (entreprise_id, client, type, version),
  unique (id, entreprise_id)
);
create table public.projet (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprise,
  site_id uuid not null,
  produit_id uuid not null,
  client text not null,
  statut text not null,
  modele_id uuid,
  foreign key (site_id, entreprise_id) references public.site (id, entreprise_id),
  foreign key (produit_id, entreprise_id) references public.produit (id, entreprise_id),
  foreign key (modele_id, entreprise_id) references public.modele (id, entreprise_id),
  unique (id, site_id),
  unique (id, entreprise_id)
);
create index projet_site_idx on public.projet (site_id);
create table public.affectation (
  id uuid primary key default gen_random_uuid(),
  utilisateur_id uuid not null,
  entreprise_id uuid not null,
  site_id uuid not null,
  projet_id uuid,
  role_id text not null references public.role,
  foreign key (utilisateur_id, entreprise_id) references public.membre_entreprise (utilisateur_id, entreprise_id),
  foreign key (site_id, entreprise_id) references public.site (id, entreprise_id),
  foreign key (projet_id, site_id) references public.projet (id, site_id),
  unique nulls not distinct (utilisateur_id, site_id, projet_id, role_id)
);
create index affectation_site_projet_idx on public.affectation (site_id, projet_id);
create table public.caracteristique (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projet,
  reference text not null,
  unique (projet_id, reference),
  unique (id, projet_id)
);
create table public.revision_caracteristique (
  id uuid primary key default gen_random_uuid(),
  caracteristique_id uuid not null,
  projet_id uuid not null,
  numero integer not null check (numero > 0),
  designation text not null,
  categorie text check (categorie in ('CC','SC','KC')),
  symbole_client text,
  nominal numeric,
  lsl numeric,
  usl numeric,
  unite text,
  type text not null check (type in ('variable','attribut')),
  critere_attribut text,
  statut text not null check (statut in ('brouillon','approuve','publie')),
  foreign key (caracteristique_id, projet_id) references public.caracteristique (id, projet_id),
  unique (caracteristique_id, numero),
  unique (id, projet_id),
  check (lsl is null or usl is null or lsl < usl),
  check (type <> 'attribut' or critere_attribut is not null)
);
create table public.processus (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projet,
  libelle text not null,
  unique (id, projet_id)
);
create table public.operation (
  id uuid primary key default gen_random_uuid(),
  processus_id uuid not null,
  projet_id uuid not null,
  ordre integer not null check (ordre > 0),
  libelle text not null,
  type_symbole text not null check (type_symbole in ('operation','controle','transport','stockage','decision','debut_fin')),
  foreign key (processus_id, projet_id) references public.processus (id, projet_id),
  unique (processus_id, ordre),
  unique (id, processus_id),
  unique (id, projet_id)
);
create table public.flux_operation (
  id uuid primary key default gen_random_uuid(),
  processus_id uuid not null,
  projet_id uuid not null,
  operation_source_id uuid not null,
  operation_cible_id uuid not null,
  type_flux text not null check (type_flux in ('sequence','decision','boucle','retouche','parallele','rebut')),
  condition text,
  ordre integer not null check (ordre > 0),
  foreign key (processus_id, projet_id) references public.processus (id, projet_id),
  foreign key (operation_source_id, processus_id) references public.operation (id, processus_id),
  foreign key (operation_cible_id, processus_id) references public.operation (id, processus_id),
  unique (operation_source_id, ordre)
);
create table public.poste (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.site,
  code text not null,
  qr text not null,
  statut text not null,
  unique (site_id, code),
  unique (site_id, qr),
  unique (id, site_id)
);
create table public.ordre_fabrication (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projet,
  code text not null,
  lot text not null,
  statut text not null,
  unique (projet_id, code),
  unique (id, projet_id)
);

insert into public.role (id, libelle) values
  ('admin','Administrateur client'), ('chef','Chef de projet'), ('qualite','Ingénieur qualité'),
  ('methodes','Méthodes'), ('operateur','Opérateur / contrôleur'), ('atelier','Responsable atelier'),
  ('auditeur','Auditeur / client'), ('consultant','Consultant');
insert into public.heritage_role values ('qualite','operateur'), ('atelier','operateur');

-- R* et G* conservent un contrôle de périmètre dans le bloc de sécurité.
with matrice(module, admin, chef, qualite, methodes, operateur, atelier, auditeur, consultant) as (
  values
    ('apqp', '', 'RCUV', 'R', 'R', '', 'R', 'R', 'R'),
    ('amdec', '', 'R', 'RCUV', 'RCU', '', 'R', 'R', 'R'),
    ('plan', '', 'R', 'RCUV', 'RCU', 'R', 'R', 'R', 'R'),
    ('msa', '', 'R', 'RCUV', 'R', '', 'R', 'R', 'R'),
    ('spc', '', 'R', 'RCU', 'R', 'RC', 'RC', 'R', 'R'),
    ('reaction', '', 'R', 'RCU', 'R', 'RC', 'RCUV', '', 'R'),
    ('ecart', '', 'R', 'RCU', 'R', 'RC', 'RCUV', '', 'R'),
    ('ppap', '', 'R', 'RCUV', 'R', '', '', 'R', 'R'),
    ('processus', '', 'R', 'R', 'RCU', '', 'R', 'R', 'R'),
    ('comptes', 'G', '', '', '', '', '', '', ''),
    ('modeles', 'G', 'R', 'R', 'R', '', '', '', 'G'),
    ('routage', 'G', 'R', 'R', '', '', 'R', '', '')
), droits as (
  select m.module, d.role_id, unnest(string_to_array(d.actions, null)) as action
  from matrice m
  cross join lateral (values ('admin',m.admin), ('chef',m.chef), ('qualite',m.qualite),
    ('methodes',m.methodes), ('operateur',m.operateur), ('atelier',m.atelier),
    ('auditeur',m.auditeur), ('consultant',m.consultant)) d(role_id, actions)
  where d.actions <> ''
), permissions as (
  insert into public.permission (module, action)
  select distinct module, action from droits returning id, module, action
)
insert into public.role_permission
select d.role_id, p.id from droits d join permissions p using (module, action);

create function coreflow_private.verifier_affectation() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.membre_entreprise m join public.utilisateur u on u.id = m.utilisateur_id
    where m.utilisateur_id = new.utilisateur_id and m.entreprise_id = new.entreprise_id
      and m.statut = 'actif' and u.statut = 'actif' for share of m, u;
  if not found then
    raise exception 'Une affectation exige une appartenance active' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger verifier_affectation before insert or update on public.affectation
for each row execute function coreflow_private.verifier_affectation();

create function coreflow_private.verifier_heritage() returns trigger
language plpgsql set search_path = '' as $$
begin
  lock table public.heritage_role in share row exclusive mode;
  if exists (
    with recursive liens(id) as (
      select new.enfant_id
      union
      select h.enfant_id from public.heritage_role h join liens l on l.id = h.parent_id
      where (tg_op <> 'UPDATE' or (h.parent_id, h.enfant_id) <> (old.parent_id, old.enfant_id))
    ) select 1 from liens where id = new.parent_id
  ) then
    raise exception 'Cycle dans l’héritage des rôles' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger verifier_heritage before insert or update on public.heritage_role
for each row execute function coreflow_private.verifier_heritage();

-- Tester le sous-graphe des flux ordinaires. Les arcs boucle/retouche sont explicites.
create function coreflow_private.verifier_flux() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.processus where id = new.processus_id for update;
  if new.type_flux not in ('boucle','retouche') and exists (
    with recursive chemin(id) as (
      select new.operation_cible_id
      union
      select f.operation_cible_id from public.flux_operation f join chemin c on c.id = f.operation_source_id
      where f.processus_id = new.processus_id and f.id <> new.id and f.type_flux not in ('boucle','retouche')
    ) select 1 from chemin where id = new.operation_source_id
  ) then
    raise exception 'Cycle sans arc boucle ou retouche' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger verifier_flux before insert or update on public.flux_operation
for each row execute function coreflow_private.verifier_flux();
