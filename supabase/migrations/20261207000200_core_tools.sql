-- Les dépendances documentaires et de synchronisation sont raccordées dans le bloc suivant.
create table public.phase (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projet,
  numero integer not null check (numero between 1 and 5),
  libelle text not null,
  responsable_id uuid references public.utilisateur,
  debut date,
  echeance date,
  statut text not null,
  unique (projet_id, numero),
  unique (id, projet_id)
);

create table public.livrable (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null,
  phase_id uuid not null,
  libelle text not null,
  responsable_id uuid references public.utilisateur,
  echeance date,
  statut text not null,
  foreign key (phase_id, projet_id) references public.phase (id, projet_id)
);

create table public.jalon (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null,
  phase_id uuid not null,
  libelle text not null,
  responsable_id uuid references public.utilisateur,
  echeance date,
  statut text not null,
  decision text check (decision in ('go','reserve','stop')),
  checklist jsonb not null default '[]',
  signature jsonb,
  foreign key (phase_id, projet_id) references public.phase (id, projet_id),
  check (decision is null or signature is not null)
);

create table public.bibliotheque_amdec (
  id uuid primary key default gen_random_uuid(),
  entreprise_id uuid not null references public.entreprise,
  nom text not null,
  famille_processus text not null,
  statut text not null,
  unique (entreprise_id, nom, famille_processus),
  unique (id, entreprise_id)
);

create table public.entree_generique (
  id uuid primary key default gen_random_uuid(),
  bibliotheque_id uuid not null,
  entreprise_id uuid not null,
  type text not null check (type in ('mode','cause','effet','controle','action')),
  reference text not null,
  revision integer not null check (revision > 0),
  contenu jsonb not null,
  statut text not null check (statut in ('brouillon','publie')),
  unique (bibliotheque_id, reference, revision),
  unique (id, bibliotheque_id),
  unique (id, entreprise_id, type),
  foreign key (bibliotheque_id, entreprise_id) references public.bibliotheque_amdec (id, entreprise_id)
);

create table public.modele_amdec (
  id uuid primary key default gen_random_uuid(),
  bibliotheque_id uuid not null,
  entreprise_id uuid not null,
  reference text not null,
  type text not null check (type in ('DFMEA','PFMEA')),
  version integer not null check (version > 0),
  contenu jsonb not null,
  statut text not null check (statut in ('brouillon','publie')),
  unique (bibliotheque_id, reference, version),
  unique (id, bibliotheque_id),
  unique (id, entreprise_id, type),
  foreign key (bibliotheque_id, entreprise_id) references public.bibliotheque_amdec (id, entreprise_id)
);

create table public.modele_amdec_entree (
  modele_id uuid not null,
  entree_id uuid not null,
  bibliotheque_id uuid not null,
  ordre integer not null check (ordre > 0),
  role_chaine text not null,
  primary key (modele_id, entree_id),
  foreign key (modele_id, bibliotheque_id) references public.modele_amdec (id, bibliotheque_id),
  foreign key (entree_id, bibliotheque_id) references public.entree_generique (id, bibliotheque_id)
);

create table public.etude_amdec (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null,
  entreprise_id uuid not null,
  document_id uuid not null unique,
  type text not null check (type in ('DFMEA','PFMEA')),
  modele_amdec_id uuid,
  foreign key (projet_id, entreprise_id) references public.projet (id, entreprise_id),
  foreign key (modele_amdec_id, entreprise_id, type) references public.modele_amdec (id, entreprise_id, type)
);

create table public.structure_amdec (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null,
  projet_id uuid not null,
  parent_id uuid,
  operation_id uuid, element_4m text,
  libelle text not null,
  unique (id, version_id),
  foreign key (parent_id, version_id) references public.structure_amdec (id, version_id),
  foreign key (operation_id, projet_id) references public.operation (id, projet_id),
  check (parent_id is distinct from id)
);

create table public.fonction (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null,
  projet_id uuid not null,
  structure_id uuid not null,
  libelle text not null,
  exigence text not null,
  unique (id, version_id),
  foreign key (structure_id, version_id) references public.structure_amdec (id, version_id)
);

create table public.mode_defaillance (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null,
  projet_id uuid not null,
  entreprise_id uuid not null,
  fonction_id uuid not null,
  description text not null,
  unique (id, version_id),
  foreign key (fonction_id, version_id) references public.fonction (id, version_id),
  foreign key (projet_id, entreprise_id) references public.projet (id, entreprise_id),
  entree_source_id uuid,
  type_source text generated always as ('mode') stored,
  foreign key (entree_source_id, entreprise_id, type_source) references public.entree_generique (id, entreprise_id, type)
);

create table public.effet (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null,
  projet_id uuid not null,
  entreprise_id uuid not null,
  fonction_id uuid not null,
  description text not null,
  unique (id, version_id),
  foreign key (fonction_id, version_id) references public.fonction (id, version_id),
  foreign key (projet_id, entreprise_id) references public.projet (id, entreprise_id),
  entree_source_id uuid,
  type_source text generated always as ('effet') stored,
  foreign key (entree_source_id, entreprise_id, type_source) references public.entree_generique (id, entreprise_id, type)
);

create table public.cause (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null,
  projet_id uuid not null,
  entreprise_id uuid not null,
  fonction_id uuid not null,
  description text not null,
  unique (id, version_id),
  foreign key (fonction_id, version_id) references public.fonction (id, version_id),
  foreign key (projet_id, entreprise_id) references public.projet (id, entreprise_id),
  entree_source_id uuid,
  type_source text generated always as ('cause') stored,
  foreign key (entree_source_id, entreprise_id, type_source) references public.entree_generique (id, entreprise_id, type)
);

create table public.risque (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null,
  projet_id uuid not null,
  entreprise_id uuid not null,
  mode_id uuid not null,
  effet_id uuid not null,
  cause_id uuid not null,
  s smallint not null check (s between 1 and 10),
  o smallint not null check (o between 1 and 10),
  d smallint not null check (d between 1 and 10),
  ap text not null check (ap in ('H','M','L')),
  grille_version_id uuid not null,
  unique (id, projet_id),
  unique (id, entreprise_id),
  foreign key (projet_id, entreprise_id) references public.projet (id, entreprise_id),
  foreign key (grille_version_id, entreprise_id) references public.grille_cotation (id, entreprise_id),
  foreign key (mode_id, version_id) references public.mode_defaillance (id, version_id),
  foreign key (effet_id, version_id) references public.effet (id, version_id),
  foreign key (cause_id, version_id) references public.cause (id, version_id)
);

create table public.risque_caracteristique (
  risque_id uuid not null,
  revision_caracteristique_id uuid not null,
  projet_id uuid not null,
  primary key (risque_id, revision_caracteristique_id),
  foreign key (risque_id, projet_id) references public.risque (id, projet_id),
  foreign key (revision_caracteristique_id, projet_id) references public.revision_caracteristique (id, projet_id)
);

create table public.controle_amdec (
  id uuid primary key default gen_random_uuid(),
  risque_id uuid not null,
  projet_id uuid not null,
  entreprise_id uuid not null,
  type text not null check (type in ('prevention','detection')),
  description text not null,
  unique (id, projet_id),
  foreign key (risque_id, projet_id) references public.risque (id, projet_id),
  foreign key (risque_id, entreprise_id) references public.risque (id, entreprise_id),
  entree_source_id uuid,
  type_source text generated always as ('controle') stored,
  foreign key (entree_source_id, entreprise_id, type_source) references public.entree_generique (id, entreprise_id, type)
);

create table public.action_amdec (
  id uuid primary key default gen_random_uuid(),
  risque_id uuid not null,
  projet_id uuid not null,
  entreprise_id uuid not null,
  responsable_id uuid references public.utilisateur,
  echeance date,
  preuve text,
  etat text not null,
  recotation jsonb,
  foreign key (risque_id, projet_id) references public.risque (id, projet_id),
  foreign key (risque_id, entreprise_id) references public.risque (id, entreprise_id),
  entree_source_id uuid,
  type_source text generated always as ('action') stored,
  foreign key (entree_source_id, entreprise_id, type_source) references public.entree_generique (id, entreprise_id, type)
);

create table public.plan_surveillance (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projet,
  document_id uuid not null unique,
  type text not null check (type in ('prototype','pre_lancement','production','safe_launch')),
  criteres_sortie text,
  check (type <> 'safe_launch' or criteres_sortie is not null)
);

create table public.instrument (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.site,
  code text not null,
  type text not null,
  resolution numeric check (resolution > 0),
  msa_applicable boolean not null default true,
  etalonnage_applicable boolean not null default true,
  unique (id, site_id),
  unique (site_id, code)
);

create table public.etalonnage (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.instrument,
  date_effet timestamptz not null,
  echeance timestamptz not null,
  certificat text not null,
  decision text not null check (decision in ('accepte','refuse')),
  unique (id, instrument_id),
  check (date_effet < echeance)
);

create table public.ligne_controle (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null,
  projet_id uuid not null,
  site_id uuid not null,
  revision_caracteristique_id uuid not null,
  operation_id uuid not null,
  poste_id uuid not null,
  instrument_id uuid not null,
  frequence text not null,
  echantillon integer not null check (echantillon > 0),
  methode text not null,
  reaction text not null,
  unique (id, projet_id),
  foreign key (projet_id, site_id) references public.projet (id, site_id),
  foreign key (revision_caracteristique_id, projet_id) references public.revision_caracteristique (id, projet_id),
  foreign key (operation_id, projet_id) references public.operation (id, projet_id),
  foreign key (poste_id, site_id) references public.poste (id, site_id),
  foreign key (instrument_id, site_id) references public.instrument (id, site_id)
);

create table public.source_controle (
  controle_amdec_id uuid not null,
  ligne_id uuid not null,
  projet_id uuid not null,
  primary key (controle_amdec_id, ligne_id),
  foreign key (controle_amdec_id, projet_id) references public.controle_amdec (id, projet_id),
  foreign key (ligne_id, projet_id) references public.ligne_controle (id, projet_id)
);

create table public.etude_msa (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null,
  site_id uuid not null,
  projet_id uuid not null,
  revision_caracteristique_id uuid not null,
  version_id uuid not null,
  methode text not null check (methode in ('anova','moyenne_etendue','kappa','biais','linearite','stabilite')),
  pourcentage_rr numeric check (pourcentage_rr >= 0),
  ndc integer check (ndc >= 0),
  kappa numeric check (kappa between -1 and 1),
  accord numeric check (accord between 0 and 100),
  decision text not null check (decision in ('en_attente','accepte','conditionnel','refuse')),
  restrictions text,
  date_effet timestamptz not null,
  echeance timestamptz,
  unique (id, instrument_id, revision_caracteristique_id),
  foreign key (projet_id, site_id) references public.projet (id, site_id),
  foreign key (instrument_id, site_id) references public.instrument (id, site_id),
  foreign key (revision_caracteristique_id, projet_id) references public.revision_caracteristique (id, projet_id),
  check (echeance is null or date_effet < echeance),
  check (decision <> 'conditionnel' or restrictions is not null)
);

create table public.mesure_msa (
  id uuid primary key default gen_random_uuid(),
  msa_id uuid not null references public.etude_msa,
  piece text not null,
  operateur_id uuid not null references public.utilisateur,
  repetition integer not null check (repetition > 0),
  valeur numeric,
  resultat text,
  reference text,
  unique (msa_id, piece, operateur_id, repetition),
  check (num_nonnulls(valeur, resultat) = 1)
);

create table public.suivi_spc (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null,
  site_id uuid not null,
  caracteristique_id uuid not null,
  operation_id uuid not null,
  poste_id uuid not null,
  unique (caracteristique_id, operation_id, poste_id),
  unique (id, projet_id),
  foreign key (projet_id, site_id) references public.projet (id, site_id),
  foreign key (caracteristique_id, projet_id) references public.caracteristique (id, projet_id),
  foreign key (operation_id, projet_id) references public.operation (id, projet_id),
  foreign key (poste_id, site_id) references public.poste (id, site_id)
);

create table public.configuration_spc (
  id uuid primary key default gen_random_uuid(),
  suivi_id uuid not null,
  projet_id uuid not null,
  revision_caracteristique_id uuid not null,
  type_carte text not null check (type_carte in ('Xbar-R','Xbar-S','I-MR','p','np','c','u')),
  limites jsonb not null,
  regles jsonb not null,
  effectif integer not null check (effectif > 0),
  version_moteur text not null,
  reference_statistique text not null,
  date_effet timestamptz not null,
  statut text not null check (statut in ('brouillon','active')),
  unique (suivi_id, date_effet),
  unique (id, projet_id),
  foreign key (suivi_id, projet_id) references public.suivi_spc (id, projet_id),
  foreign key (revision_caracteristique_id, projet_id) references public.revision_caracteristique (id, projet_id)
);

create table public.sous_groupe (
  id uuid primary key default gen_random_uuid(),
  configuration_id uuid not null,
  projet_id uuid not null,
  ligne_id uuid not null,
  of_id uuid not null,
  date_mesure timestamptz not null,
  effectif_inspecte integer not null check (effectif_inspecte > 0),
  compteurs_attributs jsonb,
  operation_sync_id uuid not null,
  unique (id, projet_id),
  foreign key (configuration_id, projet_id) references public.configuration_spc (id, projet_id),
  foreign key (ligne_id, projet_id) references public.ligne_controle (id, projet_id),
  foreign key (of_id, projet_id) references public.ordre_fabrication (id, projet_id)
);

create table public.qualification_sous_groupe (
  groupe_id uuid primary key references public.sous_groupe,
  instrument_id uuid not null references public.instrument,
  etalonnage_id uuid,
  msa_id uuid references public.etude_msa,
  date_verification timestamptz not null default now(),
  decision text not null check (decision in ('accepte','conditionnel')),
  justification text,
  version_cache text,
  foreign key (etalonnage_id, instrument_id) references public.etalonnage (id, instrument_id),
  check (decision <> 'conditionnel' or justification is not null)
);

create table public.mesure_spc (
  id uuid primary key default gen_random_uuid(),
  groupe_id uuid not null references public.sous_groupe,
  utilisateur_id uuid not null references public.utilisateur,
  valeur numeric not null,
  date_mesure timestamptz not null,
  numero integer not null check (numero > 0),
  correction_de uuid,
  motif text,
  unique (id, groupe_id, numero),
  foreign key (correction_de, groupe_id, numero) references public.mesure_spc (id, groupe_id, numero),
  check ((correction_de is null and motif is null) or (correction_de is not null and correction_de <> id and nullif(btrim(motif), '') is not null))
);

create table public.alerte (
  id uuid primary key default gen_random_uuid(),
  groupe_id uuid not null,
  projet_id uuid not null,
  regle text not null,
  date_detection_locale timestamptz not null,
  date_confirmation timestamptz not null default now(),
  etat text not null,
  unique (groupe_id, regle),
  foreign key (groupe_id, projet_id) references public.sous_groupe (id, projet_id)
);

create table public.reaction (
  id uuid primary key default gen_random_uuid(),
  alerte_id uuid not null references public.alerte,
  auteur_id uuid not null references public.utilisateur,
  action text not null,
  date_reaction timestamptz not null,
  responsable_validation_id uuid references public.utilisateur,
  decision text,
  motif text,
  check ((responsable_validation_id is null) = (decision is null))
);

create table public.dossier_ppap (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projet,
  document_id uuid not null unique,
  niveau smallint not null check (niveau between 1 and 5),
  statut text not null
);

create table public.element_ppap (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null,
  projet_id uuid not null,
  numero smallint not null check (numero between 1 and 18),
  applicabilite boolean not null,
  statut text not null,
  unique (version_id, numero),
  unique (id, projet_id)
);

create table public.preuve_ppap (
  element_id uuid not null,
  version_document_id uuid not null,
  projet_id uuid not null,
  primary key (element_id, version_document_id),
  foreign key (element_id, projet_id) references public.element_ppap (id, projet_id)
);

create unique index mesure_spc_originale_idx on public.mesure_spc (groupe_id, numero) where correction_de is null;
create unique index mesure_spc_correction_idx on public.mesure_spc (correction_de) where correction_de is not null;
create index sous_groupe_configuration_idx on public.sous_groupe (configuration_id, date_mesure);
create unique index sous_groupe_sync_idx on public.sous_groupe (operation_sync_id);
create unique index etalonnage_date_idx on public.etalonnage (instrument_id, date_effet);
create index etude_msa_qualification_idx on public.etude_msa
  (instrument_id, revision_caracteristique_id, methode, date_effet);
create index reaction_alerte_idx on public.reaction (alerte_id);
