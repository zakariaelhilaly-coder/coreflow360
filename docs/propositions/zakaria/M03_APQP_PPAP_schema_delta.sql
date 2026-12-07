-- PROPOSITION UNIQUEMENT — NE PAS APPLIQUER AVANT REVUE DE ZAKARIA.
-- À transformer en migration versionnée uniquement après validation du contrat.
-- Dépend des tables et fonctions des migrations 00100–00500.

begin;

-- Cible des FK composites : une version appartient à un document unique dans un projet.
alter table public.version_document
  add constraint version_document_id_document_projet_uk
    unique (id, document_id, projet_id);

-- Données de pilotage projet absentes du schéma actuel.
alter table public.projet
  add column responsable_id uuid references public.utilisateur,
  add column debut_prevu date,
  add column echeance date,
  add column debut_reel date,
  add column fin_reelle date,
  add constraint projet_dates_reelles_ck
    check (debut_reel is null or fin_reelle is null or debut_reel <= fin_reelle),
  add constraint projet_dates_prevues_ck
    check (debut_prevu is null or echeance is null or debut_prevu <= echeance);

alter table public.phase
  add column debut_reel date,
  add column fin_reelle date,
  add constraint phase_dates_reelles_ck
    check (debut_reel is null or fin_reelle is null or debut_reel <= fin_reelle);

alter table public.livrable
  add column date_reelle date;

-- La décision du jalon reste non publiée avant l'étape finale du workflow.
alter table public.jalon
  add column date_reelle date,
  add column commentaire text,
  add column reserves text[] not null default '{}',
  add column decision_proposee text,
  add column document_id uuid,
  add column version_id uuid,
  add constraint jalon_document_uk unique (document_id),
  add constraint jalon_decision_proposee_ck
    check (decision_proposee is null or decision_proposee in ('go','reserve','stop')),
  add constraint jalon_document_projet_fk
    foreign key (document_id, projet_id)
    references public.document (id, projet_id),
  add constraint jalon_version_document_projet_fk
    foreign key (version_id, document_id, projet_id)
    references public.version_document (id, document_id, projet_id);

-- Chaque révision de caractéristique peut passer par le workflow de document commun.
alter table public.caracteristique
  add column document_id uuid,
  add constraint caracteristique_document_identity_uk unique (id, document_id, projet_id),
  add constraint caracteristique_document_projet_fk
    foreign key (document_id, projet_id)
    references public.document (id, projet_id);

alter table public.revision_caracteristique
  add column document_id uuid,
  add column version_id uuid,
  add constraint revision_caracteristique_document_fk
    foreign key (caracteristique_id, document_id, projet_id)
    references public.caracteristique (id, document_id, projet_id),
  add constraint revision_caracteristique_version_document_fk
    foreign key (version_id, document_id, projet_id)
    references public.version_document (id, document_id, projet_id);

-- Une version PPAP identifie sans ambiguïté ses 18 éléments et le snapshot soumis.
alter table public.dossier_ppap
  add column version_id uuid,
  add column decision_client text,
  add column date_decision_client timestamptz,
  add column commentaire_client text,
  add constraint dossier_ppap_document_projet_fk
    foreign key (document_id, projet_id)
    references public.document (id, projet_id),
  add constraint dossier_ppap_version_projet_fk
    foreign key (version_id, document_id, projet_id)
    references public.version_document (id, document_id, projet_id),
  add constraint dossier_ppap_decision_client_ck
    check (decision_client is null or decision_client in ('accepte','refuse','conditionnel')),
  add constraint dossier_ppap_date_decision_client_ck
    check ((decision_client is null) = (date_decision_client is null));

alter table public.element_ppap
  add column exigence_client text,
  add column motif_non_applicable text,
  add constraint element_ppap_version_projet_fk
    foreign key (version_id, projet_id)
    references public.version_document (id, projet_id),
  add constraint element_ppap_non_applicable_motif_ck
    check (applicabilite or nullif(btrim(motif_non_applicable), '') is not null) not valid;

alter table public.preuve_ppap
  add constraint preuve_ppap_version_projet_fk
    foreign key (version_document_id, projet_id)
    references public.version_document (id, projet_id);

create index projet_responsable_idx on public.projet (responsable_id);
create index projet_site_echeance_idx on public.projet (site_id, echeance);
create index phase_projet_echeance_idx on public.phase (projet_id, echeance);
create index livrable_projet_echeance_idx on public.livrable (projet_id, echeance);
create index jalon_projet_echeance_idx on public.jalon (projet_id, echeance);
create index revision_caracteristique_version_idx on public.revision_caracteristique (version_id);
create index element_ppap_version_idx on public.element_ppap (version_id, numero);

-- Pas de GRANT de table : les privilèges directs restent inchangés.
-- Les RPC SECURITY DEFINER et leurs contrôles de périmètre sont définis après
-- validation des signatures/types listés dans M03_APQP_PPAP_proposition.md.

commit;
