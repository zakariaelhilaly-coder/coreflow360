create table public.document (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projet,
  type text not null check (type in ('apqp','amdec','plan','msa','ppap','processus','spc','ecart')),
  libelle text not null,
  unique (id, projet_id)
);
create table public.version_document (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null,
  projet_id uuid not null,
  numero integer not null check (numero > 0),
  statut text not null default 'brouillon' check (statut in ('brouillon','verification','approuve','publie')),
  instantane jsonb,
  fichier text,
  foreign key (document_id, projet_id) references public.document (id, projet_id),
  unique (document_id, numero),
  unique (id, projet_id),
  check (fichier is null or (split_part(fichier,'/',1) = projet_id::text and split_part(fichier,'/',2) = id::text))
);
create table public.approbation (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.version_document,
  utilisateur_id uuid not null references public.utilisateur,
  etape text not null check (etape in ('verification','approbation')),
  decision text not null check (decision in ('accepte','refuse')),
  date_decision timestamptz not null default now(),
  signature jsonb not null
);
create table public.audit_log (
  id bigint generated always as identity primary key,
  utilisateur_id uuid references public.utilisateur,
  action text not null,
  objet text not null,
  avant jsonb,
  apres jsonb,
  date_evenement timestamptz not null default now(),
  motif text
);
create table public.non_conformite (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null,
  site_id uuid not null,
  poste_id uuid not null,
  risque_id uuid,
  description text not null,
  etat text not null,
  foreign key (projet_id, site_id) references public.projet (id, site_id),
  foreign key (poste_id, site_id) references public.poste (id, site_id),
  foreign key (risque_id, projet_id) references public.risque (id, projet_id)
);
create table public.piece_jointe (
  id uuid primary key default gen_random_uuid(),
  non_conformite_id uuid not null references public.non_conformite,
  media text not null check (media in ('photo','annotation','audio','document')),
  chemin_prive text not null
);
create table public.partage_document (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.version_document,
  destinataire_id uuid not null references public.utilisateur,
  droits text not null default 'lecture' check (droits = 'lecture'),
  expiration timestamptz not null,
  unique (version_id, destinataire_id)
);
create table public.operation_sync (
  uuid uuid primary key,
  auteur_id uuid not null references public.utilisateur,
  projet_id uuid not null references public.projet,
  empreinte_payload text not null check (empreinte_payload ~ '^[0-9a-f]{64}$'),
  date_locale timestamptz not null,
  date_reception timestamptz not null default now(),
  etat text not null check (etat in ('recu','accepte','refuse','conflit')),
  resultat_serveur jsonb,
  unique (uuid, projet_id)
);
create table public.conflit_sync (
  id uuid primary key default gen_random_uuid(),
  operation_sync_id uuid not null references public.operation_sync,
  motif text not null,
  contenu_recu jsonb not null,
  empreinte_recue text check (empreinte_recue ~ '^[0-9a-f]{64}$'),
  etat text not null default 'ouvert' check (etat in ('ouvert','resolu')),
  decision text,
  date_resolution timestamptz,
  check ((etat = 'resolu') = (decision is not null and date_resolution is not null)),
  unique (operation_sync_id, empreinte_recue)
);
create table public.appareil_push (
  id uuid primary key default gen_random_uuid(),
  utilisateur_id uuid not null references public.utilisateur,
  plateforme text not null check (plateforme in ('android','ios','web')),
  jeton_push text not null unique,
  date_enregistrement timestamptz not null default now(),
  dernier_vu timestamptz,
  statut text not null check (statut in ('actif','revoque'))
);
create table public.regle_routage_alerte (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.site,
  poste_id uuid,
  type_alerte text not null check (type_alerte in ('signal_spc','hors_specification','non_conformite','echeance_etalonnage')),
  niveau integer not null check (niveau > 0),
  role_cible text references public.role,
  utilisateur_id uuid references public.utilisateur,
  delai_accuse_min integer not null check (delai_accuse_min > 0),
  canaux text[] not null check (cardinality(canaux) > 0 and canaux <@ array['push','email','interne']),
  unique nulls not distinct (site_id, poste_id, type_alerte, niveau),
  foreign key (poste_id, site_id) references public.poste (id, site_id),
  check (num_nonnulls(role_cible, utilisateur_id) = 1)
);
create table public.notification (
  id uuid primary key default gen_random_uuid(),
  alerte_id uuid references public.alerte,
  utilisateur_id uuid not null references public.utilisateur,
  regle_id uuid references public.regle_routage_alerte,
  niveau_escalade integer not null check (niveau_escalade > 0),
  type text not null,
  message text not null,
  date_notification timestamptz not null default now(),
  etat text not null,
  date_accuse timestamptz,
  accuse_par_id uuid references public.utilisateur,
  unique (alerte_id, utilisateur_id, niveau_escalade),
  check ((date_accuse is null and accuse_par_id is null)
      or (date_accuse is not null and accuse_par_id is not null and accuse_par_id = utilisateur_id))
);
create table public.notification_envoi (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notification,
  appareil_id uuid references public.appareil_push,
  canal text not null check (canal in ('push','email','interne')),
  destinataire text not null,
  etat text not null,
  tentatives integer not null default 0 check (tentatives >= 0),
  date_envoi timestamptz,
  erreur text,
  cle_envoi text not null unique,
  check ((canal = 'push') = (appareil_id is not null))
);
create table public.outbox_evenement (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  objet_id uuid not null,
  cle_idempotence text not null unique,
  payload jsonb not null,
  etat text not null default 'a_traiter',
  date_creation timestamptz not null default now(),
  prochaine_tentative timestamptz not null default now()
);
create index outbox_echeance_idx on public.outbox_evenement (etat, prochaine_tentative);
create index notification_destinataire_idx on public.notification (utilisateur_id, date_notification);
create index notification_sans_accuse_idx on public.notification (date_notification) where date_accuse is null;
create index operation_sync_auteur_idx on public.operation_sync (auteur_id, date_reception);
create index conflit_sync_operation_idx on public.conflit_sync (operation_sync_id);
create index partage_document_destinataire_idx on public.partage_document (destinataire_id, expiration);

alter table public.etude_amdec add foreign key (document_id, projet_id) references public.document (id, projet_id);
alter table public.plan_surveillance add foreign key (document_id, projet_id) references public.document (id, projet_id);
alter table public.dossier_ppap add foreign key (document_id, projet_id) references public.document (id, projet_id);
alter table public.structure_amdec add foreign key (version_id, projet_id) references public.version_document (id, projet_id);
create index structure_amdec_version_idx on public.structure_amdec (version_id);
alter table public.fonction add foreign key (version_id, projet_id) references public.version_document (id, projet_id);
create index fonction_version_idx on public.fonction (version_id);
alter table public.mode_defaillance add foreign key (version_id, projet_id) references public.version_document (id, projet_id);
create index mode_defaillance_version_idx on public.mode_defaillance (version_id);
alter table public.effet add foreign key (version_id, projet_id) references public.version_document (id, projet_id);
create index effet_version_idx on public.effet (version_id);
alter table public.cause add foreign key (version_id, projet_id) references public.version_document (id, projet_id);
create index cause_version_idx on public.cause (version_id);
alter table public.risque add foreign key (version_id, projet_id) references public.version_document (id, projet_id);
create index risque_version_idx on public.risque (version_id);
alter table public.ligne_controle add foreign key (version_id, projet_id) references public.version_document (id, projet_id);
create index ligne_controle_version_idx on public.ligne_controle (version_id);
alter table public.etude_msa add foreign key (version_id, projet_id) references public.version_document (id, projet_id);
create index etude_msa_version_idx on public.etude_msa (version_id);
alter table public.element_ppap add foreign key (version_id, projet_id) references public.version_document (id, projet_id);
create index element_ppap_version_idx on public.element_ppap (version_id);
alter table public.preuve_ppap add foreign key (version_document_id, projet_id) references public.version_document (id, projet_id);
alter table public.sous_groupe add foreign key (operation_sync_id, projet_id) references public.operation_sync (uuid, projet_id);

-- Les API d’écriture sont réservées au serveur, jusqu'à définition et recette des RPC.
-- Aucun privilège implicite Supabase ne doit donner accès à une table de la mission.
do $$
declare nom text;
begin
  foreach nom in array array[
    'entreprise','site','utilisateur','membre_entreprise','role','permission','role_permission','heritage_role',
    'produit','modele','grille_cotation','projet','affectation','caracteristique','revision_caracteristique',
    'processus','operation','flux_operation','poste','ordre_fabrication','phase','livrable','jalon','bibliotheque_amdec',
    'entree_generique','modele_amdec','modele_amdec_entree','etude_amdec','structure_amdec','fonction','mode_defaillance',
    'effet','cause','risque','risque_caracteristique','controle_amdec','action_amdec','plan_surveillance','instrument',
    'etalonnage','ligne_controle','source_controle','etude_msa','mesure_msa','suivi_spc','configuration_spc','sous_groupe',
    'qualification_sous_groupe','mesure_spc','alerte','reaction','dossier_ppap','element_ppap','preuve_ppap','document',
    'version_document','approbation','audit_log','non_conformite','piece_jointe','partage_document','operation_sync',
    'conflit_sync','appareil_push','regle_routage_alerte','notification','notification_envoi','outbox_evenement'
  ] loop
    execute format('alter table public.%I enable row level security', nom);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role', nom);
    execute format('grant select, insert, update, delete on table public.%I to service_role', nom);
  end loop;
end $$;
revoke update, delete on public.audit_log from service_role;
grant usage on sequence public.audit_log_id_seq to service_role;
revoke all on sequence public.audit_log_id_seq, public.permission_id_seq from public, anon, authenticated;

create function coreflow_private.membre_actif(entreprise uuid, acteur uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membre_entreprise m join public.utilisateur u on u.id = m.utilisateur_id
    where m.entreprise_id = entreprise and m.utilisateur_id = acteur
      and m.statut = 'actif' and u.statut = 'actif'
  );
$$;

create function coreflow_private.autorise_acteur(acteur uuid, entreprise uuid, site uuid, projet uuid, domaine text, droit text)
returns boolean language sql stable security definer set search_path = '' as $$
  with recursive roles(id) as (
    select a.role_id from public.affectation a
    where a.utilisateur_id = acteur and a.entreprise_id = entreprise
      and (site is null or a.site_id = site)
      and (a.projet_id is null or a.projet_id = projet)
      -- Une affectation externe de lecture doit identifier le projet partagé.
      and (a.role_id not in ('auditeur','consultant') or a.projet_id = projet
           or (a.role_id = 'consultant' and domaine = 'modeles'))
    union
    select h.enfant_id from public.heritage_role h join roles r on r.id = h.parent_id
  )
  select coreflow_private.membre_actif(entreprise, acteur) and exists (
    select 1 from roles r join public.role_permission rp on rp.role_id = r.id
      join public.permission p on p.id = rp.permission_id
    where p.module = domaine and (p.action = droit or (droit = 'R' and p.action = 'G'))
  );
$$;

create function coreflow_private.membre_courant_actif(entreprise uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coreflow_private.membre_actif(entreprise);
$$;

create function coreflow_private.autorise(entreprise uuid, site uuid, projet uuid, domaine text, droit text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coreflow_private.autorise_acteur(auth.uid(), entreprise, site, projet, domaine, droit);
$$;

create function coreflow_private.lit_projet(projet uuid, domaine text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projet p where p.id = projet
    and coreflow_private.autorise(p.entreprise_id, p.site_id, p.id, domaine, 'R'));
$$;
create function coreflow_private.lit_site(site uuid, domaine text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.site s where s.id = site
    and coreflow_private.autorise(s.entreprise_id, s.id, null, domaine, 'R'));
$$;
create function coreflow_private.lit_version(version uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.version_document v join public.document d on d.id = v.document_id
      join public.projet p on p.id = d.projet_id
    where v.id = version and (
      (coreflow_private.lit_projet(p.id, d.type)
        and (d.type <> 'plan' or v.statut = 'publie'
          or coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'plan','U')
          or coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'apqp','V'))) or
      (v.statut in ('approuve','publie') and coreflow_private.membre_actif(p.entreprise_id)
        and exists (select 1 from public.partage_document pd where pd.version_id = v.id
          and pd.destinataire_id = auth.uid() and pd.expiration > now()))
    )
  );
$$;

revoke execute on all functions in schema coreflow_private from public, anon, authenticated;
grant usage on schema coreflow_private to authenticated, service_role;
grant execute on function coreflow_private.membre_courant_actif(uuid),
  coreflow_private.autorise(uuid, uuid, uuid, text, text),
  coreflow_private.lit_projet(uuid, text), coreflow_private.lit_site(uuid, text),
  coreflow_private.lit_version(uuid) to authenticated;

do $$
declare ligne record;
begin
  for ligne in select * from (values
    ('entreprise', 'coreflow_private.membre_courant_actif(id)'),
    ('site', 'coreflow_private.lit_site(id, ''comptes'') or exists (select 1 from public.affectation a where a.site_id = site.id and a.utilisateur_id = auth.uid())'),
    ('utilisateur', 'id = auth.uid() or exists (select 1 from public.membre_entreprise m where m.utilisateur_id = utilisateur.id and coreflow_private.autorise(m.entreprise_id, null, null, ''comptes'', ''G''))'),
    ('membre_entreprise', 'utilisateur_id = auth.uid() or coreflow_private.autorise(entreprise_id, null, null, ''comptes'', ''G'')'),
    ('affectation', 'coreflow_private.membre_courant_actif(entreprise_id) and (utilisateur_id = auth.uid() or coreflow_private.autorise(entreprise_id, site_id, projet_id, ''comptes'', ''G''))'),
    ('role', 'auth.uid() is not null'), ('permission', 'auth.uid() is not null'),
    ('role_permission', 'auth.uid() is not null'), ('heritage_role', 'auth.uid() is not null'),
    ('produit', 'exists (select 1 from public.projet p where p.produit_id = produit.id and coreflow_private.lit_projet(p.id, ''apqp''))'),
    ('modele', 'coreflow_private.autorise(entreprise_id, null, null, ''modeles'', ''R'')'),
    ('grille_cotation', 'coreflow_private.autorise(entreprise_id, null, null, ''modeles'', ''R'')'),
    ('projet', 'coreflow_private.lit_projet(id, ''apqp'') or coreflow_private.lit_projet(id, ''plan'') or coreflow_private.lit_projet(id, ''spc'')'),
    ('caracteristique', 'coreflow_private.lit_projet(projet_id, ''apqp'') or coreflow_private.lit_projet(projet_id, ''plan'')'),
    ('revision_caracteristique', 'coreflow_private.lit_projet(projet_id, ''apqp'') or coreflow_private.lit_projet(projet_id, ''plan'')'),
    ('poste', 'coreflow_private.lit_site(site_id, ''plan'') or coreflow_private.lit_site(site_id, ''processus'')'),
    ('ordre_fabrication', 'coreflow_private.lit_projet(projet_id, ''spc'')'),
    ('instrument', 'coreflow_private.lit_site(site_id, ''msa'')'),
    ('etalonnage', 'exists (select 1 from public.instrument i where i.id = etalonnage.instrument_id)'),
    ('bibliotheque_amdec', 'coreflow_private.autorise(entreprise_id, null, null, ''modeles'', ''R'')'),
    ('entree_generique', 'coreflow_private.autorise(entreprise_id, null, null, ''modeles'', ''R'')'),
    ('modele_amdec', 'coreflow_private.autorise(entreprise_id, null, null, ''modeles'', ''R'')'),
    ('modele_amdec_entree', 'exists (select 1 from public.modele_amdec m where m.id = modele_amdec_entree.modele_id)'),
    ('mesure_msa', 'exists (select 1 from public.etude_msa m where m.id = mesure_msa.msa_id)'),
    ('ligne_controle', 'coreflow_private.lit_projet(projet_id, ''plan'') and coreflow_private.lit_version(version_id)'),
    ('source_controle', 'coreflow_private.lit_projet(projet_id, ''plan'') and coreflow_private.lit_projet(projet_id, ''amdec'')'),
    ('qualification_sous_groupe', 'exists (select 1 from public.sous_groupe g where g.id = qualification_sous_groupe.groupe_id)'),
    ('mesure_spc', 'exists (select 1 from public.sous_groupe g where g.id = mesure_spc.groupe_id)'),
    ('reaction', 'exists (select 1 from public.alerte a where a.id = reaction.alerte_id and coreflow_private.lit_projet(a.projet_id, ''reaction''))'),
    ('document', 'coreflow_private.lit_projet(projet_id, type) or exists (select 1 from public.version_document v where v.document_id = document.id)'),
    ('version_document', 'coreflow_private.lit_version(id)'),
    ('approbation', 'coreflow_private.lit_version(version_id)'),
    ('partage_document', 'destinataire_id = auth.uid() and expiration > now() and coreflow_private.lit_version(version_id)'),
    ('piece_jointe', 'exists (select 1 from public.non_conformite n where n.id = piece_jointe.non_conformite_id)'),
    ('regle_routage_alerte', 'coreflow_private.lit_site(site_id, ''routage'')'),
    ('notification', 'utilisateur_id = auth.uid() and alerte_id is not null and exists (select 1 from public.alerte a where a.id = notification.alerte_id)'),
    ('operation_sync', 'auteur_id = auth.uid() and coreflow_private.lit_projet(projet_id, ''spc'')'),
    ('conflit_sync', 'exists (select 1 from public.operation_sync o where o.uuid = conflit_sync.operation_sync_id)')
  ) as c(nom, expression)
  loop
    execute format('grant select on public.%I to authenticated', ligne.nom);
    execute format('create policy lecture on public.%I for select to authenticated using (%s)', ligne.nom, ligne.expression);
  end loop;

  for ligne in select * from (values
    ('phase','apqp'), ('livrable','apqp'), ('jalon','apqp'),
    ('processus','processus'), ('operation','processus'), ('flux_operation','processus'),
    ('etude_amdec','amdec'), ('structure_amdec','amdec'), ('fonction','amdec'),
    ('mode_defaillance','amdec'), ('effet','amdec'), ('cause','amdec'), ('risque','amdec'),
    ('risque_caracteristique','amdec'), ('controle_amdec','amdec'), ('action_amdec','amdec'),
    ('plan_surveillance','plan'), ('etude_msa','msa'),
    ('suivi_spc','spc'), ('configuration_spc','spc'), ('sous_groupe','spc'), ('alerte','spc'),
    ('dossier_ppap','ppap'), ('element_ppap','ppap'), ('preuve_ppap','ppap'), ('non_conformite','ecart')
  ) as c(nom, domaine)
  loop
    execute format('grant select on public.%I to authenticated', ligne.nom);
    execute format('create policy lecture on public.%I for select to authenticated using (coreflow_private.lit_projet(projet_id, %L))', ligne.nom, ligne.domaine);
  end loop;
end $$;

-- Les références composites imposent le périmètre. Ce garde impose aussi le type documentaire.
create function coreflow_private.verifier_document() returns trigger
language plpgsql set search_path = '' as $$
declare type_attendu text := tg_argv[0];
declare type_reel text;
begin
  if to_jsonb(new) ? 'version_id' then
    select d.type into type_reel from public.version_document v join public.document d on d.id = v.document_id
    where v.id = (to_jsonb(new)->>'version_id')::uuid;
  else
    select d.type into type_reel from public.document d where d.id = (to_jsonb(new)->>'document_id')::uuid;
  end if;
  if type_reel is distinct from type_attendu then
    raise exception 'Type documentaire incompatible' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger verifier_document before insert or update on public.etude_amdec
for each row execute function coreflow_private.verifier_document('amdec');
create trigger verifier_document before insert or update on public.structure_amdec
for each row execute function coreflow_private.verifier_document('amdec');
create trigger verifier_document before insert or update on public.fonction
for each row execute function coreflow_private.verifier_document('amdec');
create trigger verifier_document before insert or update on public.mode_defaillance
for each row execute function coreflow_private.verifier_document('amdec');
create trigger verifier_document before insert or update on public.effet
for each row execute function coreflow_private.verifier_document('amdec');
create trigger verifier_document before insert or update on public.cause
for each row execute function coreflow_private.verifier_document('amdec');
create trigger verifier_document before insert or update on public.risque
for each row execute function coreflow_private.verifier_document('amdec');
create trigger verifier_document before insert or update on public.plan_surveillance
for each row execute function coreflow_private.verifier_document('plan');
create trigger verifier_document before insert or update on public.ligne_controle
for each row execute function coreflow_private.verifier_document('plan');
create trigger verifier_document before insert or update on public.etude_msa
for each row execute function coreflow_private.verifier_document('msa');
create trigger verifier_document before insert or update on public.dossier_ppap
for each row execute function coreflow_private.verifier_document('ppap');
create trigger verifier_document before insert or update on public.element_ppap
for each row execute function coreflow_private.verifier_document('ppap');

create function coreflow_private.figer_ligne() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_nargs = 0 or to_jsonb(old)->>'statut' = any(tg_argv) then
    raise exception 'Ligne historique immuable (%). Créer une nouvelle révision.', tg_table_name using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

create trigger figer_ligne before update or delete on public.revision_caracteristique
for each row execute function coreflow_private.figer_ligne('approuve', 'publie');
create trigger figer_ligne before update or delete on public.entree_generique
for each row execute function coreflow_private.figer_ligne('publie');
create trigger figer_ligne before update or delete on public.modele_amdec
for each row execute function coreflow_private.figer_ligne('publie');
create trigger figer_ligne before update or delete on public.configuration_spc
for each row execute function coreflow_private.figer_ligne('active');
create trigger figer_ligne before update or delete on public.etalonnage
for each row execute function coreflow_private.figer_ligne();
create trigger figer_ligne before update or delete on public.mesure_spc
for each row execute function coreflow_private.figer_ligne();
create trigger figer_ligne before update or delete on public.sous_groupe
for each row execute function coreflow_private.figer_ligne();
create trigger figer_ligne before update or delete on public.qualification_sous_groupe
for each row execute function coreflow_private.figer_ligne();
create trigger figer_ligne before update or delete on public.audit_log
for each row execute function coreflow_private.figer_ligne();
create trigger figer_ligne before update or delete on public.approbation
for each row execute function coreflow_private.figer_ligne();
create trigger figer_ligne before update or delete on public.document
for each row execute function coreflow_private.figer_ligne();
create trigger figer_ligne before update or delete on public.grille_cotation
for each row execute function coreflow_private.figer_ligne();
create trigger figer_ligne before update or delete on public.modele
for each row execute function coreflow_private.figer_ligne();

create function coreflow_private.figer_contenu_version() returns trigger
language plpgsql set search_path = '' as $$
declare ligne jsonb;
declare version uuid;
declare versions uuid[] := '{}';
declare etat text;
begin
  -- Contrôler l'ancien ET le nouveau parent pour empêcher un déplacement hors d'une version figée.
  for ligne in select val from (values
    (case when tg_op <> 'INSERT' then to_jsonb(old) end),
    (case when tg_op <> 'DELETE' then to_jsonb(new) end)
  ) x(val) where val is not null
  loop
    version := null;
    if tg_argv[0] = 'version_id' then
      version := (ligne->>'version_id')::uuid;
    elsif tg_argv[0] = 'risque_id' then
      select r.version_id into version from public.risque r where r.id = (ligne->>'risque_id')::uuid;
    elsif tg_argv[0] = 'ligne_id' then
      select l.version_id into version from public.ligne_controle l where l.id = (ligne->>'ligne_id')::uuid;
    elsif tg_argv[0] = 'msa_id' then
      select m.version_id into version from public.etude_msa m where m.id = (ligne->>'msa_id')::uuid;
    elsif tg_argv[0] = 'element_id' then
      select e.version_id into version from public.element_ppap e where e.id = (ligne->>'element_id')::uuid;
    end if;
    if version is not null then versions := array_append(versions, version); end if;
  end loop;

  for etat in select v.statut from public.version_document v where v.id = any(versions) order by v.id for update
  loop
    if etat in ('verification','approuve','publie') then
      raise exception 'Contenu d’une version soumise ou approuvée immuable' using errcode = '23514';
    end if;
  end loop;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

create trigger figer_contenu_version before insert or update or delete on public.structure_amdec
for each row execute function coreflow_private.figer_contenu_version('version_id');
create trigger figer_contenu_version before insert or update or delete on public.fonction
for each row execute function coreflow_private.figer_contenu_version('version_id');
create trigger figer_contenu_version before insert or update or delete on public.mode_defaillance
for each row execute function coreflow_private.figer_contenu_version('version_id');
create trigger figer_contenu_version before insert or update or delete on public.effet
for each row execute function coreflow_private.figer_contenu_version('version_id');
create trigger figer_contenu_version before insert or update or delete on public.cause
for each row execute function coreflow_private.figer_contenu_version('version_id');
create trigger figer_contenu_version before insert or update or delete on public.risque
for each row execute function coreflow_private.figer_contenu_version('version_id');
create trigger figer_contenu_version before insert or update or delete on public.risque_caracteristique
for each row execute function coreflow_private.figer_contenu_version('risque_id');
create trigger figer_contenu_version before insert or update or delete on public.controle_amdec
for each row execute function coreflow_private.figer_contenu_version('risque_id');
create trigger figer_contenu_version before insert or update or delete on public.action_amdec
for each row execute function coreflow_private.figer_contenu_version('risque_id');
create trigger figer_contenu_version before insert or update or delete on public.ligne_controle
for each row execute function coreflow_private.figer_contenu_version('version_id');
create trigger figer_contenu_version before insert or update or delete on public.source_controle
for each row execute function coreflow_private.figer_contenu_version('ligne_id');
create trigger figer_contenu_version before insert or update or delete on public.etude_msa
for each row execute function coreflow_private.figer_contenu_version('version_id');
create trigger figer_contenu_version before insert or update or delete on public.mesure_msa
for each row execute function coreflow_private.figer_contenu_version('msa_id');
create trigger figer_contenu_version before insert or update or delete on public.element_ppap
for each row execute function coreflow_private.figer_contenu_version('version_id');
create trigger figer_contenu_version before insert or update or delete on public.preuve_ppap
for each row execute function coreflow_private.figer_contenu_version('element_id');

create function coreflow_private.verifier_version() returns trigger
language plpgsql set search_path = '' as $$
declare domaine text;
begin
  if tg_op = 'INSERT' then
    if new.statut <> 'brouillon' then
      raise exception 'Une version commence en brouillon' using errcode = '23514';
    end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if old.statut in ('approuve','publie') then
      raise exception 'Version approuvée immuable' using errcode = '23514';
    end if;
    return old;
  end if;
  if (new.id,new.document_id,new.projet_id,new.numero) is distinct from
     (old.id,old.document_id,old.projet_id,old.numero) then
    raise exception 'Identité de version immuable' using errcode = '23514';
  end if;
  if old.statut in ('approuve','publie') then
    if old.statut = 'approuve' and new.statut = 'publie'
       and (to_jsonb(old) - 'statut') = (to_jsonb(new) - 'statut') then
      return new;
    end if;
    raise exception 'Version approuvée immuable' using errcode = '23514';
  end if;
  if new.statut = 'publie' then
    raise exception 'L’approbation précède la publication' using errcode = '23514';
  end if;
  if old.statut = 'verification' and new.statut = 'brouillon' then
    raise exception 'Ouvrir une nouvelle version pour reprendre une version soumise' using errcode = '23514';
  end if;
  if old.statut = 'verification' and (to_jsonb(old) - 'statut') <> (to_jsonb(new) - 'statut') then
    raise exception 'Le contenu soumis ne peut pas être modifié' using errcode = '23514';
  end if;
  if new.statut = 'approuve' then
    if old.statut <> 'verification' or not exists (
      select 1 from public.approbation v join public.approbation a on a.version_id = v.version_id
      where v.version_id = new.id and v.etape = 'verification' and a.etape = 'approbation'
        and v.decision = 'accepte' and a.decision = 'accepte' and v.utilisateur_id <> a.utilisateur_id
        and a.date_decision >= v.date_decision
    ) or exists (select 1 from public.approbation where version_id = new.id and decision = 'refuse') then
      raise exception 'Vérification et approbation signées nécessaires' using errcode = '23514';
    end if;
    select d.type into domaine from public.document d where d.id = new.document_id;
    if domaine = 'ppap' and (select count(*) from public.element_ppap where version_id = new.id) <> 18 then
      raise exception 'Le dossier PPAP doit couvrir les 18 catégories' using errcode = '23514';
    end if;
    if domaine = 'plan' and (not exists (select 1 from public.ligne_controle where version_id = new.id)
       or exists (
         select 1 from public.ligne_controle l join public.instrument i on i.id = l.instrument_id
         where l.version_id = new.id and (
           not exists (select 1 from public.source_controle s where s.ligne_id = l.id)
           or (i.msa_applicable and not exists (
             select 1 from public.etude_msa m join public.version_document mv on mv.id = m.version_id
             where m.instrument_id = i.id and m.revision_caracteristique_id = l.revision_caracteristique_id
               and mv.statut in ('approuve','publie') and m.decision in ('accepte','conditionnel')
               and m.date_effet <= now() and (m.echeance is null or m.echeance > now())
               and not exists (
                 select 1 from public.etude_msa recente join public.version_document vr on vr.id = recente.version_id
                 where recente.instrument_id = m.instrument_id and recente.revision_caracteristique_id = m.revision_caracteristique_id
                   and recente.methode = m.methode and vr.statut in ('approuve','publie')
                   and recente.date_effet > m.date_effet and recente.date_effet <= now())))
           or (i.etalonnage_applicable and not exists (
             select 1 from public.etalonnage e where e.instrument_id = i.id and e.decision = 'accepte'
               and e.date_effet <= now() and e.echeance > now()
               and not exists (select 1 from public.etalonnage recent where recent.instrument_id = i.id
                 and recent.date_effet > e.date_effet and recent.date_effet <= now())))
         )
       )) then
      raise exception 'Plan incomplet ou moyen non qualifié' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger verifier_version before insert or update or delete on public.version_document
for each row execute function coreflow_private.verifier_version();

create function coreflow_private.verifier_approbation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare etat text;
declare contexte record;
begin
  select v.statut, d.type, p.id, p.site_id, p.entreprise_id
    into contexte
  from public.version_document v join public.document d on d.id = v.document_id
    join public.projet p on p.id = d.projet_id
  where v.id = new.version_id for update of v;
  etat := contexte.statut;
  if etat is distinct from 'verification' then
    raise exception 'Une décision exige une version soumise' using errcode = '23514';
  end if;
  if not coreflow_private.autorise_acteur(new.utilisateur_id, contexte.entreprise_id,
    contexte.site_id, contexte.id, contexte.type, 'V') then
    raise exception 'Décideur non habilité pour le document' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger verifier_approbation before insert on public.approbation
for each row execute function coreflow_private.verifier_approbation();

create function coreflow_private.verifier_source_controle() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.controle_amdec c join public.risque r on r.id = c.risque_id
      join public.version_document v on v.id = r.version_id
      join public.etude_amdec a on a.document_id = v.document_id
    where c.id = new.controle_amdec_id and a.type = 'PFMEA' and v.statut in ('approuve','publie')
  ) then
    raise exception 'La source du contrôle doit être une PFMEA approuvée' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger verifier_source_controle before insert or update on public.source_controle
for each row execute function coreflow_private.verifier_source_controle();

create function coreflow_private.verifier_preuve_ppap() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.version_document
    where id = new.version_document_id and statut in ('approuve','publie')) then
    raise exception 'La preuve PPAP doit viser une version approuvée' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger verifier_preuve_ppap before insert or update on public.preuve_ppap
for each row execute function coreflow_private.verifier_preuve_ppap();

create function coreflow_private.verifier_configuration_spc() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.suivi_spc s join public.revision_caracteristique r on r.caracteristique_id = s.caracteristique_id
    where s.id = new.suivi_id and r.id = new.revision_caracteristique_id
      and (new.statut <> 'active' or r.statut in ('approuve','publie'))
  ) then
    raise exception 'Révision incompatible avec le suivi SPC' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger verifier_configuration_spc before insert or update on public.configuration_spc
for each row execute function coreflow_private.verifier_configuration_spc();

create function coreflow_private.verifier_sous_groupe() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.configuration_spc c join public.suivi_spc s on s.id = c.suivi_id
      join public.ligne_controle l on l.id = new.ligne_id
      join public.version_document v on v.id = l.version_id
    where c.id = new.configuration_id and c.statut = 'active' and c.date_effet <= new.date_mesure
      and l.revision_caracteristique_id = c.revision_caracteristique_id
      and l.poste_id = s.poste_id and l.operation_id = s.operation_id and v.statut = 'publie'
      and not exists (select 1 from public.configuration_spc suivante where suivante.suivi_id = c.suivi_id
        and suivante.statut = 'active' and suivante.date_effet > c.date_effet and suivante.date_effet <= new.date_mesure)
  ) then
    raise exception 'Contexte historique SPC incohérent' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger verifier_sous_groupe before insert on public.sous_groupe
for each row execute function coreflow_private.verifier_sous_groupe();

create function coreflow_private.verifier_qualification() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.sous_groupe g join public.ligne_controle l on l.id = g.ligne_id
    join public.instrument i on i.id = l.instrument_id
    left join public.etalonnage e on e.id = new.etalonnage_id
    left join public.etude_msa m on m.id = new.msa_id
    left join public.version_document mv on mv.id = m.version_id
    where g.id = new.groupe_id and i.id = new.instrument_id
      and ((not i.etalonnage_applicable and new.etalonnage_id is null and nullif(btrim(new.justification),'') is not null)
           or (e.decision = 'accepte' and e.date_effet <= g.date_mesure and g.date_mesure < e.echeance
             and not exists (select 1 from public.etalonnage recent where recent.instrument_id = i.id
               and recent.date_effet > e.date_effet and recent.date_effet <= g.date_mesure)))
      and ((not i.msa_applicable and new.msa_id is null and nullif(btrim(new.justification),'') is not null)
           or (m.instrument_id = i.id and m.revision_caracteristique_id = l.revision_caracteristique_id
             and mv.statut in ('approuve','publie') and m.date_effet <= g.date_mesure
             and (m.echeance is null or g.date_mesure < m.echeance)
             and not exists (
               select 1 from public.etude_msa recente join public.version_document vr on vr.id = recente.version_id
               where recente.instrument_id = m.instrument_id and recente.revision_caracteristique_id = m.revision_caracteristique_id
                 and recente.methode = m.methode and vr.statut in ('approuve','publie')
                 and recente.date_effet > m.date_effet and recente.date_effet <= g.date_mesure)
             and (m.decision = 'accepte' or (m.decision = 'conditionnel' and new.decision = 'conditionnel'))))
  ) then
    raise exception 'Qualification MSA ou étalonnage non valable à la date de mesure' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger verifier_qualification before insert on public.qualification_sous_groupe
for each row execute function coreflow_private.verifier_qualification();

create function coreflow_private.exiger_qualification() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.qualification_sous_groupe where groupe_id = new.id)
     or not exists (select 1 from public.operation_sync where uuid = new.operation_sync_id and etat = 'accepte') then
    raise exception 'Qualification historique et synchronisation acceptée requises' using errcode = '23514';
  end if;
  return new;
end $$;
create constraint trigger exiger_qualification after insert on public.sous_groupe
deferrable initially deferred for each row execute function coreflow_private.exiger_qualification();

create function coreflow_private.creer_outbox_alerte() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into public.outbox_evenement (type, objet_id, cle_idempotence, payload)
  values ('alerte_confirmee', new.id, 'alerte:' || new.id, jsonb_build_object('alerte_id',new.id));
  return new;
end $$;
create trigger creer_outbox_alerte after insert on public.alerte
for each row execute function coreflow_private.creer_outbox_alerte();

-- Les tentatives sont sérialisées par l'UUID. Le payload est empreinté par le serveur.
create function coreflow_private.recevoir_operation(
  identifiant uuid, auteur uuid, projet uuid, date_client timestamptz, empreinte text, contenu jsonb
) returns text language plpgsql set search_path = '' as $$
declare operation public.operation_sync%rowtype;
begin
  insert into public.operation_sync (uuid,auteur_id,projet_id,empreinte_payload,date_locale,etat)
  values (identifiant,auteur,projet,empreinte,date_client,'recu') on conflict (uuid) do nothing;
  if found then return 'recu'; end if;
  select * into strict operation from public.operation_sync where uuid = identifiant for update;
  if (operation.auteur_id, operation.projet_id) <> (auteur, projet) then
    raise exception 'Contexte de synchronisation incohérent' using errcode = '42501';
  end if;
  if operation.empreinte_payload = empreinte then return operation.etat; end if;
  insert into public.conflit_sync (operation_sync_id,motif,contenu_recu,empreinte_recue)
  values (identifiant,'empreinte_differente',contenu,empreinte)
  on conflict (operation_sync_id, empreinte_recue) do nothing;
  return 'conflit';
end $$;

create function coreflow_private.journaliser() returns trigger
language plpgsql security definer set search_path = '' as $$
declare avant jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
declare apres jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
begin
  insert into public.audit_log (utilisateur_id, action, objet, avant, apres, motif)
    values ((select id from public.utilisateur where id = auth.uid()), tg_op, tg_table_name,
      avant - array['jeton_push','contenu_recu'], apres - array['jeton_push','contenu_recu'],
      coalesce(apres->>'motif', apres->>'justification'));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

do $$
declare nom text;
begin
  for nom in select tablename from pg_catalog.pg_tables
    where schemaname = 'public' and tablename = any(array[
      'entreprise','site','utilisateur','membre_entreprise','role','permission','role_permission','heritage_role',
      'produit','modele','grille_cotation','projet','affectation','caracteristique','revision_caracteristique',
      'processus','operation','flux_operation','poste','ordre_fabrication','phase','livrable','jalon','bibliotheque_amdec',
      'entree_generique','modele_amdec','modele_amdec_entree','etude_amdec','structure_amdec','fonction','mode_defaillance',
      'effet','cause','risque','risque_caracteristique','controle_amdec','action_amdec','plan_surveillance','instrument',
      'etalonnage','ligne_controle','source_controle','etude_msa','mesure_msa','suivi_spc','configuration_spc','sous_groupe',
      'qualification_sous_groupe','mesure_spc','alerte','reaction','dossier_ppap','element_ppap','preuve_ppap','document',
      'version_document','approbation','non_conformite','piece_jointe','partage_document','operation_sync','conflit_sync',
      'appareil_push','regle_routage_alerte','notification','notification_envoi','outbox_evenement'
    ])
  loop
    execute format('create trigger journaliser after insert or update or delete on public.%I for each row execute function coreflow_private.journaliser()', nom);
  end loop;
end $$;

revoke execute on all functions in schema coreflow_private from public, anon;
revoke execute on function coreflow_private.recevoir_operation(uuid,uuid,uuid,timestamptz,text,jsonb) from authenticated;
grant execute on function coreflow_private.recevoir_operation(uuid,uuid,uuid,timestamptz,text,jsonb) to service_role;

-- Les clés d’objet sont inscrites dans les lignes métier. Le serveur gère les téléversements.
create function coreflow_private.verifier_chemin_stockage() returns trigger
language plpgsql set search_path = '' as $$
declare perimetre uuid;
declare chemin text;
declare categorie text;
begin
  if tg_table_name = 'piece_jointe' then
    select projet_id into perimetre
      from public.non_conformite where id = new.non_conformite_id for share;
    categorie := 'pieces';
    chemin := new.chemin_prive;
  else
    select site_id into perimetre
      from public.instrument where id = new.instrument_id for share;
    categorie := 'certificats';
    chemin := new.certificat;
  end if;

  if perimetre is null
     or split_part(chemin, '/', 1) <> categorie
     or split_part(chemin, '/', 2) <> perimetre::text
     or split_part(chemin, '/', 3) <> new.id::text
     or chemin !~ '^[^/]+/[^/]+/[^/]+/[A-Za-z0-9][A-Za-z0-9._-]*$' then
    raise exception 'Chemin Storage incompatible avec le périmètre métier' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger verifier_chemin_stockage before insert or update on public.piece_jointe
for each row execute function coreflow_private.verifier_chemin_stockage();
create trigger verifier_chemin_stockage before insert on public.etalonnage
for each row execute function coreflow_private.verifier_chemin_stockage();
revoke execute on function coreflow_private.verifier_chemin_stockage() from public, anon, authenticated;

insert into storage.buckets (id, name, public) values ('coreflow-prive','coreflow-prive',false);
create policy coreflow_lecture_privee on storage.objects for select to authenticated
using (
  bucket_id = 'coreflow-prive' and (
    exists (select 1 from public.version_document v where v.fichier = storage.objects.name)
    or exists (
      select 1 from public.piece_jointe p join public.non_conformite n on n.id = p.non_conformite_id
      where p.chemin_prive = storage.objects.name and split_part(p.chemin_prive, '/', 2) = n.projet_id::text
    )
    or exists (
      select 1 from public.etalonnage e join public.instrument i on i.id = e.instrument_id
      where e.certificat = storage.objects.name and split_part(e.certificat, '/', 2) = i.site_id::text
    )
  )
);

-- Les liens structurants d'un document et les références de suivi restent stables.
create trigger figer_ligne before update or delete on public.etude_amdec
for each row execute function coreflow_private.figer_ligne();
create trigger figer_ligne before update or delete on public.plan_surveillance
for each row execute function coreflow_private.figer_ligne();
create trigger figer_ligne before update or delete on public.suivi_spc
for each row execute function coreflow_private.figer_ligne();

create function coreflow_private.proteger_historique_operationnel() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'L’historique opérationnel est conservé' using errcode = '23514';
  end if;
  if (to_jsonb(old) - tg_argv) is distinct from (to_jsonb(new) - tg_argv)
     or (tg_table_name = 'reaction' and to_jsonb(old)->>'decision' is not null)
     or (tg_table_name = 'operation_sync' and to_jsonb(old)->>'etat' = 'accepte') then
    raise exception 'L’historique opérationnel ne peut pas être réécrit' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger proteger_historique before update or delete on public.dossier_ppap
for each row execute function coreflow_private.proteger_historique_operationnel('statut');
create trigger proteger_historique before update or delete on public.reaction
for each row execute function coreflow_private.proteger_historique_operationnel('responsable_validation_id','decision','motif');
create trigger proteger_historique before update or delete on public.operation_sync
for each row execute function coreflow_private.proteger_historique_operationnel('etat','resultat_serveur');

create function coreflow_private.figer_modele_entree() returns trigger
language plpgsql set search_path = '' as $$
declare modeles uuid[];
begin
  modeles := case tg_op
    when 'INSERT' then array[new.modele_id]
    when 'DELETE' then array[old.modele_id]
    else array[old.modele_id,new.modele_id]
  end;
  perform 1 from public.modele_amdec where id = any(modeles) order by id for update;
  if exists (select 1 from public.modele_amdec where id = any(modeles) and statut = 'publie') then
    raise exception 'Composition du modèle publié immuable' using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger figer_modele_entree before insert or update or delete on public.modele_amdec_entree
for each row execute function coreflow_private.figer_modele_entree();

create function coreflow_private.verifier_version_modele() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.statut = 'publie' and exists (
    select 1 from public.modele_amdec_entree me join public.entree_generique e on e.id = me.entree_id
    where me.modele_id = new.id and e.statut <> 'publie'
  ) then
    raise exception 'Un modèle publié exige des entrées publiées' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger verifier_version_modele before insert or update on public.modele_amdec
for each row execute function coreflow_private.verifier_version_modele();

create function coreflow_private.verifier_envoi() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.appareil_id is not null and not exists (
    select 1 from public.appareil_push a join public.notification n on n.utilisateur_id = a.utilisateur_id
    where a.id = new.appareil_id and n.id = new.notification_id and a.statut = 'actif'
  ) then
    raise exception 'Appareil inactif ou hors destinataire' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger verifier_envoi before insert or update on public.notification_envoi
for each row execute function coreflow_private.verifier_envoi();

-- Indexer aussi l'autre sens des relations lorsque ni la PK ni un index ne le couvrent.
do $$
declare cle record;
begin
  for cle in
    select c.oid, r.relname, c.conrelid, c.conkey,
      (select string_agg(format('%I', a.attname), ', ' order by k.ordre)
       from unnest(c.conkey) with ordinality k(attnum, ordre)
       join pg_catalog.pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum) as colonnes
    from pg_catalog.pg_constraint c
    join pg_catalog.pg_class r on r.oid = c.conrelid
    join pg_catalog.pg_namespace n on n.oid = r.relnamespace
    where c.contype = 'f' and n.nspname = 'public'
      and exists (select 1 from pg_catalog.pg_trigger t where t.tgrelid = r.oid and t.tgname in ('journaliser','figer_ligne'))
    order by r.relname, c.conname
  loop
    if not exists (
      select 1 from pg_catalog.pg_index i where i.indrelid = cle.conrelid and i.indisvalid and i.indpred is null
        and cle.conkey = array(select x from unnest(i.indkey) with ordinality a(x,ordre)
          where a.ordre <= cardinality(cle.conkey) order by a.ordre)
    ) then
      execute format('create index %I on public.%I (%s)',
        cle.relname || '_fk_' || left(md5(cle.colonnes), 10), cle.relname, cle.colonnes);
    end if;
  end loop;
end $$;

revoke execute on function coreflow_private.figer_modele_entree(),
  coreflow_private.verifier_version_modele(), coreflow_private.verifier_envoi(),
  coreflow_private.proteger_historique_operationnel() from public, anon, authenticated;
