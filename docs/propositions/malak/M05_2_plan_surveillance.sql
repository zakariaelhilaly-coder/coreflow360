-- M05.7 | Candidat à appliquer uniquement dans une base jetable avant revue.
begin;

-- Le brouillon privé reprend le principe de l'instantané sans exposer ses notes
-- ni ses identifiants PFMEA via les lectures génériques de version_document.
create table coreflow_private.plan_contenu (
  version_id uuid primary key references public.version_document,
  snapshot jsonb not null check (snapshot->>'schema' = 'qnexus-plan-1')
);
alter table coreflow_private.plan_contenu enable row level security;
revoke all on coreflow_private.plan_contenu from public, anon, authenticated, service_role;
create trigger figer_plan_contenu before insert or update or delete on coreflow_private.plan_contenu
for each row execute function coreflow_private.figer_contenu_version('version_id');
create trigger audit_plan_contenu after insert or update on coreflow_private.plan_contenu
for each row execute function coreflow_private.journaliser();

-- La provenance hérite de la visibilité de la ligne et conserve le droit AMDEC.
alter policy lecture on public.source_controle using (
  coreflow_private.lit_projet(projet_id, 'amdec')
  and exists (select 1 from public.ligne_controle l where l.id = source_controle.ligne_id)
);

create table coreflow_private.plan_decision_preuve (
  decision_id uuid primary key references public.approbation,
  qualification jsonb not null,
  motif text
);
alter table coreflow_private.plan_decision_preuve enable row level security;
revoke all on coreflow_private.plan_decision_preuve from public, anon, authenticated, service_role;
create trigger figer_plan_decision_preuve before update or delete on coreflow_private.plan_decision_preuve
for each row execute function coreflow_private.figer_ligne();
create trigger audit_plan_decision_preuve after insert on coreflow_private.plan_decision_preuve
for each row execute function coreflow_private.journaliser();

create table coreflow_private.plan_remplacement (
  version_id uuid not null references public.version_document,
  etag integer not null,
  acteur uuid not null references public.utilisateur,
  fait_le timestamptz not null default clock_timestamp(),
  avant jsonb not null,
  comparaison jsonb not null,
  primary key (version_id, etag)
);
alter table coreflow_private.plan_remplacement enable row level security;
revoke all on coreflow_private.plan_remplacement from public, anon, authenticated, service_role;
create trigger figer_plan_remplacement before update or delete on coreflow_private.plan_remplacement
for each row execute function coreflow_private.figer_ligne();
create trigger audit_plan_remplacement after insert on coreflow_private.plan_remplacement
for each row execute function coreflow_private.journaliser();

create table public.plan_publication (
  version_id uuid primary key,
  projet_id uuid not null,
  date_effet timestamptz not null,
  publie_par uuid not null references public.utilisateur,
  publie_le timestamptz not null default now(),
  qualification jsonb not null,
  foreign key (version_id, projet_id) references public.version_document (id, projet_id)
);
alter table public.plan_publication enable row level security;
revoke all on public.plan_publication from public, anon, authenticated, service_role;
create trigger figer_publication before update or delete on public.plan_publication
for each row execute function coreflow_private.figer_ligne();
create trigger audit_publication after insert on public.plan_publication
for each row execute function coreflow_private.journaliser();

create function coreflow_private.plan_projet(p_projet uuid, p_droit text)
returns public.projet language plpgsql stable set search_path = '' as $$
declare projet public.projet;
begin
  select * into projet from public.projet where id = p_projet;
  if not found or not coreflow_private.session_document_active()
     or not coreflow_private.autorise(projet.entreprise_id, projet.site_id, projet.id, 'plan', p_droit) then
    raise exception 'plan_access' using errcode = '42501';
  end if;
  return projet;
end $$;

-- L'opération la plus proche dans la structure couvre les éléments 4M.
-- Un lien ambigu ou absent est retourné avec sa source et bloque la génération.
create function coreflow_private.plan_sources(p_projet uuid, p_pfmea uuid)
returns table(source uuid, operation uuid, revision uuid, kind text, description text, issue text,
  risk uuid, logical_key text, risk_content jsonb)
language sql stable set search_path = '' as $$
  with recursive controles as (
    select c.id, c.type, c.description as libelle, r.id as risque_id, f.structure_id,
      case when cle.value->>'id' is not null
        then concat_ws(':', v.document_id, cle.value->>'id', c.type) end as identite,
      jsonb_build_array(m.description, e.description, ca.description, f.libelle, f.exigence,
        cle.value->>'fn', r.s, r.o, r.d, r.ap, r.grille_version_id, c.entree_source_id) as contenu_risque
    from public.version_document v
    join public.etude_amdec a on a.document_id = v.document_id and a.projet_id = v.projet_id
    join public.risque r on r.version_id = v.id and r.projet_id = v.projet_id
    join public.controle_amdec c on c.risque_id = r.id and c.projet_id = r.projet_id
    join public.mode_defaillance m on m.id = r.mode_id and m.version_id = v.id
    join public.fonction f on f.id = m.fonction_id and f.version_id = v.id
    join public.effet e on e.id = r.effet_id and e.version_id = v.id
    join public.cause ca on ca.id = r.cause_id and ca.version_id = v.id
    left join lateral (
      select x.value from jsonb_array_elements(coalesce(v.instantane->'amdec'->'risks', '[]'::jsonb)) x
      where coreflow_private.amdec_id(v.id, x.value->>'id') = r.id
    ) cle on true
    where v.id = p_pfmea and v.projet_id = p_projet and a.type = 'PFMEA'
      and v.statut in ('approuve', 'publie')
  ), ascendance as (
    select c.id as source, s.parent_id, s.operation_id, array[s.id] as chemin, 0 as profondeur
    from controles c join public.structure_amdec s on s.id = c.structure_id and s.version_id = p_pfmea
    union all
    select a.source, s.parent_id, s.operation_id, a.chemin || s.id, a.profondeur + 1
    from ascendance a join public.structure_amdec s on s.id = a.parent_id and s.version_id = p_pfmea
    where a.operation_id is null and not s.id = any(a.chemin)
  ), contexte as (
    select c.*, (select a.operation_id from ascendance a where a.source = c.id
      and a.operation_id is not null order by a.profondeur limit 1) as operation_id,
      (select array_agg(rc.revision_caracteristique_id order by rc.revision_caracteristique_id)
       from public.risque_caracteristique rc where rc.risque_id = c.risque_id) as revisions
    from controles c
  )
  select c.id, c.operation_id, c.revisions[1], c.type, c.libelle,
    case when c.operation_id is null then 'missing_operation'
         when c.revisions is null then 'missing_characteristic'
         when cardinality(c.revisions) <> 1 then 'ambiguous_characteristic'
         when r.statut is distinct from 'approuve' and r.statut is distinct from 'publie'
            then 'unapproved_characteristic' end,
    c.risque_id, c.identite, c.contenu_risque
  from contexte c
  left join public.revision_caracteristique r on r.id = c.revisions[1] and r.projet_id = p_projet
  order by c.id;
$$;

-- L'identité logique AMDEC est scoped au document : les UUID projetés changent à chaque version.
-- Une correspondance unique ne reprend les réglages que si le contexte et le contenu sont inchangés.
create function coreflow_private.plan_comparer(p_projet uuid, p_ancien uuid, p_nouveau uuid, p_lignes jsonb)
returns table(ligne jsonb, ecart jsonb)
language sql stable set search_path = '' as $$
  with anciens as (
    select s.*, x.value as saisie, count(*) over (partition by s.logical_key) as occurrences
    from coreflow_private.plan_sources(p_projet, p_ancien) s
    join jsonb_array_elements(p_lignes) x on x.value->>'source' = s.source::text
  ), nouveaux as (
    select s.*, count(*) over (partition by s.logical_key) as occurrences
    from coreflow_private.plan_sources(p_projet, p_nouveau) s
  ), rapprochement as (
    select a.source as ancien, n.source as nouveau, a.description as avant, n.description as apres,
      n.operation, n.revision, a.saisie,
      case
        when a.source is not null and n.source is not null then
          case when (a.operation, a.revision, a.description, a.risk_content)
            is not distinct from (n.operation, n.revision, n.description, n.risk_content)
          then 'unchanged' else 'modified' end
        when (a.logical_key is null and a.source is not null)
          or (n.logical_key is null and n.source is not null)
          or a.occurrences > 1 or n.occurrences > 1
          or exists (select 1 from anciens a2 where a2.logical_key = n.logical_key)
          or exists (select 1 from nouveaux n2 where n2.logical_key = a.logical_key)
          then 'ambiguous'
        when a.source is null then 'added'
        else 'removed' end as statut
    from anciens a full join nouveaux n on a.logical_key = n.logical_key
      and a.occurrences = 1 and n.occurrences = 1
  )
  select case when nouveau is not null then
      case when statut = 'unchanged' then saisie else jsonb_build_object('method', '', 'frequency', '', 'reaction', '') end
      || jsonb_build_object('source', nouveau, 'operation', operation, 'revision', revision) end,
    jsonb_build_object('state', statut, 'previousSource', ancien, 'nextSource', nouveau,
      'previousDescription', avant, 'nextDescription', apres)
  from rapprochement
  order by coalesce(nouveau, ancien), ancien;
$$;

create function coreflow_private.plan_qualification(
  p_projet uuid, p_instrument uuid, p_revision uuid, p_methode text, p_domaine text, p_date timestamptz
) returns jsonb language plpgsql stable set search_path = '' as $$
declare
  preuve jsonb;
  etat text;
  motif text;
begin
  if p_date is null or not isfinite(p_date) then
    raise exception 'plan_invalid' using errcode = '23514';
  end if;
  if nullif(p_methode, '') is null or nullif(p_domaine, '') is null then
    motif := 'configuration_missing';
  elsif to_regprocedure('coreflow_private.msa_qualification_plan(uuid,uuid,uuid,text,text,timestamptz)') is null then
    motif := 'resolver_pending';
  else
    -- Point d'intégration privé à fournir par MSA. Le Plan ne sélectionne aucune preuve.
    execute 'select coreflow_private.msa_qualification_plan($1,$2,$3,$4,$5,$6)'
      into preuve using p_instrument, p_projet, p_revision, p_methode, p_domaine, p_date;
    if preuve->'instrument' is distinct from to_jsonb(p_instrument)
       or preuve->'project' is distinct from to_jsonb(p_projet)
       or preuve->'revision' is distinct from to_jsonb(p_revision)
       or preuve->>'measurementMethod' is distinct from p_methode
       or preuve->>'domain' is distinct from p_domaine
       or preuve->'evaluatedAt' is distinct from to_jsonb(p_date) then
      preuve := null;
      motif := 'proof_context_mismatch';
    else
      motif := preuve->>'reason';
    end if;
  end if;

  etat := case preuve->>'status'
    when 'accepte' then 'qualified' when 'non_applicable' then 'not_applicable'
    when 'conditionnel' then 'conditional' when 'refuse' then 'rejected'
    when 'expire' then 'expired' else 'missing' end;
  return jsonb_build_object('state', etat, 'reason', motif, 'checkedAt', p_date,
    'instrumentId', p_instrument, 'revisionId', p_revision, 'measurementMethod', p_methode, 'msaDomain', p_domaine,
    'msaId', preuve->'study', 'msaVersionId', preuve->'version', 'msaDue', preuve->'studyExpiresAt',
    'calibrationId', preuve->'calibration', 'calibrationDue', preuve->'calibrationExpiresAt',
    'restrictions', preuve->'restrictions', 'exemption', preuve->'exemption');
end $$;

-- Un poste est choisi parmi les postes actifs du site. Le 4M ne fournit pas d'affectation au poste.
create function coreflow_private.plan_lignes(p_version uuid)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('source', s.controle_amdec_id,
    'operation', l.operation_id, 'revision', l.revision_caracteristique_id, 'station', l.poste_id,
    'instrument', l.instrument_id, 'sampling', l.echantillon, 'frequency', l.frequence,
    'method', l.methode, 'reaction', l.reaction) order by l.id, s.controle_amdec_id), '[]'::jsonb)
  from public.ligne_controle l left join public.source_controle s on s.ligne_id = l.id
  where l.version_id = p_version;
$$;

create function public.plan_surveillance_lire(p_projet uuid, p_pfmea uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  projet public.projet := coreflow_private.plan_projet(p_projet, 'R');
  redaction boolean := coreflow_private.autorise(projet.entreprise_id, projet.site_id, projet.id, 'plan', 'U');
  validation boolean := coreflow_private.autorise(projet.entreprise_id, projet.site_id, projet.id, 'plan', 'V');
  amdec boolean := coreflow_private.autorise(projet.entreprise_id, projet.site_id, projet.id, 'amdec', 'R');
begin
  return jsonb_build_object(
    'product', (select designation from public.produit where id = projet.produit_id),
    'pfmeas', case when amdec then coalesce((select jsonb_agg(jsonb_build_object('id', v.id,
      'label', concat(d.libelle, ' v', v.numero)) order by d.libelle, v.numero desc)
      from public.etude_amdec a join public.document d on d.id = a.document_id
      join public.version_document v on v.document_id = d.id
      where a.projet_id = projet.id and a.type = 'PFMEA' and v.statut in ('approuve', 'publie')), '[]') else '[]' end,
    'sources', case when amdec and p_pfmea is not null then coalesce(
      (select jsonb_agg(to_jsonb(s) - array['logical_key', 'risk_content']) from coreflow_private.plan_sources(projet.id, p_pfmea) s), '[]') else '[]' end,
    'operations', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'label', libelle) order by ordre, id)
      from public.operation where projet_id = projet.id), '[]'),
    'revisions', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'label', r.designation, 'reference', c.reference,
      'number', r.numero, 'classification', r.categorie, 'symbol', r.symbole_client, 'nominal', r.nominal,
      'lower', r.lsl, 'upper', r.usl, 'unit', r.unite, 'criterion', r.critere_attribut) order by c.reference, r.numero desc)
      from public.revision_caracteristique r join public.caracteristique c on c.id = r.caracteristique_id
      where r.projet_id = projet.id and r.statut in ('approuve','publie')), '[]'),
    'stations', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'label', code) order by code)
      from public.poste where site_id = projet.site_id and statut = 'actif'), '[]'),
    'instruments', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'label', code) order by code)
      from public.instrument where site_id = projet.site_id and (redaction or validation)), '[]'),
    'plans', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'label', d.libelle, 'type', p.type,
      'versions', x.versions) order by d.libelle, p.id)
      from public.plan_surveillance p join public.document d on d.id = p.document_id
      cross join lateral (
        select jsonb_agg(jsonb_build_object('id', v.id, 'number', v.numero, 'status', v.statut,
          'etag', coalesce((contenu.snapshot->>'etag')::int, 0),
          'parent', contenu.snapshot->>'parent',
          'pfmea', case when amdec then contenu.snapshot->>'pfmea' end,
          'criteria', coalesce(contenu.snapshot->>'criteria', p.criteres_sortie, ''),
          'rows', (select coalesce(jsonb_agg(
            case when not amdec then j - array['source', 'justification']
                 when not redaction and not validation then j - 'justification' else j end
            || jsonb_build_object('instrumentLabel', i.code, 'stationLabel', po.code) order by ord), '[]')
           from jsonb_array_elements(q.rows) with ordinality as items(j, ord)
           left join public.instrument i on i.id::text = j->>'instrument' and i.site_id = projet.site_id
           left join public.poste po on po.id::text = j->>'station' and po.site_id = projet.site_id),
          'evidence', case when redaction or validation then coalesce(pub.qualification, (
            select pr.qualification from public.approbation a
            join coreflow_private.plan_decision_preuve pr on pr.decision_id = a.id
            where a.version_id = v.id and a.decision = 'accepte' order by a.date_decision desc,
              (a.etape = 'approbation') desc, a.id limit 1)) end,
          'author', case when redaction or validation then contenu.snapshot->>'author' end,
           'legacy', contenu.version_id is null,
           'replacements', case when amdec and redaction then coalesce((
             select jsonb_agg(jsonb_build_object('at', r.fait_le, 'pfmea', r.avant->>'pfmea',
               'rows', r.avant->'rows', 'changes', r.comparaison) order by r.etag desc)
             from coreflow_private.plan_remplacement r where r.version_id = v.id), '[]') end,
          'decisions', coalesce((select jsonb_agg(jsonb_build_object('step', a.etape, 'actor', u.nom,
             'accepted', a.decision = 'accepte', 'at', a.date_decision,
             'reason', case when redaction or validation then preuve.motif end) order by a.date_decision, a.id)
             from public.approbation a join public.utilisateur u on u.id = a.utilisateur_id
             left join coreflow_private.plan_decision_preuve preuve on preuve.decision_id = a.id
             where a.version_id = v.id), '[]'),
          'effective', pub.date_effet) order by v.numero desc) as versions
        from public.version_document v
        left join public.plan_publication pub on pub.version_id = v.id
        left join coreflow_private.plan_contenu contenu on contenu.version_id = v.id
        cross join lateral (select case when contenu.snapshot->>'schema' = 'qnexus-plan-1' then contenu.snapshot->'rows'
          else coreflow_private.plan_lignes(v.id) end as rows) q
        where v.document_id = d.id and coreflow_private.lit_version(v.id)
      ) x
      where p.projet_id = projet.id and x.versions is not null), '[]'));
end $$;

create function public.plan_surveillance_qualifier(p_projet uuid, p_instrument uuid, p_revision uuid,
  p_methode text, p_domaine text, p_date timestamptz default statement_timestamp())
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare projet public.projet := coreflow_private.plan_projet(p_projet, 'R');
begin
  if not (coreflow_private.autorise(projet.entreprise_id, projet.site_id, projet.id, 'plan', 'U')
      or coreflow_private.autorise(projet.entreprise_id, projet.site_id, projet.id, 'plan', 'V'))
    or not exists (select 1 from public.revision_caracteristique where id = p_revision and projet_id = projet.id
      and statut in ('approuve', 'publie'))
    or not exists (select 1 from public.instrument where id = p_instrument and site_id = projet.site_id) then
    raise exception 'plan_access' using errcode = '42501';
  end if;
  if greatest(length(p_methode), length(p_domaine)) > 4000 then
    raise exception 'plan_invalid' using errcode = '23514';
  end if;
  return coreflow_private.plan_qualification(projet.id, p_instrument, p_revision, btrim(p_methode), btrim(p_domaine), p_date);
end $$;

create function public.plan_surveillance_creer(p_projet uuid, p_document uuid, p_label text, p_type text, p_criteria text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  projet public.projet := coreflow_private.plan_projet(p_projet, 'C');
  version_id uuid;
begin
  if p_document is null or nullif(btrim(p_label), '') is null or length(p_label) > 160
     or p_type is null or p_type not in ('prototype','pre_lancement','production','safe_launch')
     or length(p_criteria) > 4000 then
    raise exception 'plan_invalid' using errcode = '23514';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_document::text, 0));
  select v.id into version_id from public.version_document v join public.document d on d.id = v.document_id
    join public.plan_surveillance p on p.document_id = d.id
    join coreflow_private.plan_contenu contenu on contenu.version_id = v.id
    where d.id = p_document and d.projet_id = projet.id and d.libelle = btrim(p_label)
      and p.type = p_type and v.numero = 1 and contenu.snapshot->>'author' = auth.uid()::text;
  if found then return version_id; end if;

  insert into public.document (id, projet_id, type, libelle) values (p_document, projet.id, 'plan', btrim(p_label));
  insert into public.plan_surveillance (projet_id, document_id, type, criteres_sortie)
    values (projet.id, p_document, p_type, coalesce(btrim(p_criteria), ''));
  insert into public.version_document (document_id, projet_id, numero)
    values (p_document, projet.id, 1) returning id into version_id;
  insert into coreflow_private.plan_contenu values (version_id, jsonb_build_object('schema', 'qnexus-plan-1',
      'etag', 0, 'author', auth.uid(), 'criteria', coalesce(btrim(p_criteria), ''), 'rows', '[]'::jsonb));
  return version_id;
end $$;

create function public.plan_surveillance_action(
  p_projet uuid, p_version uuid, p_etag integer, p_action text, p_input jsonb default '{}'::jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  projet public.projet := coreflow_private.plan_projet(p_projet,
    case when p_action in ('verifier','approuver','refuser','publier') then 'V'
         when p_action = 'reviser' then 'C' else 'U' end);
  version public.version_document;
  contenu jsonb;
  lignes jsonb;
  ligne jsonb;
  source record;
  qualifications jsonb := '{}'::jsonb;
  qualification jsonb;
  ecarts jsonb;
  ligne_id uuid;
  nouvelle_version uuid;
  decision_id uuid;
  etape_decision text;
  effet_demande timestamptz;
  nouvelle_source boolean;
  comparaison jsonb;
  revue text;
  motif text;
  autorise_amdec boolean := coreflow_private.autorise(projet.entreprise_id, projet.site_id, projet.id, 'amdec', 'R');
begin
  -- Toutes les écritures du document suivent le même ordre de verrouillage.
  perform 1 from public.document d join public.version_document v on v.document_id = d.id
    where v.id = p_version and d.projet_id = projet.id and d.type = 'plan' for update of d;
  if not found then raise exception 'plan_access' using errcode = '42501'; end if;
  select * into strict version from public.version_document where id = p_version for update;
  select snapshot into contenu from coreflow_private.plan_contenu where version_id = version.id;
  if contenu->>'schema' is distinct from 'qnexus-plan-1' and p_action is distinct from 'reviser' then
    raise exception 'plan_legacy' using errcode = '23514';
  end if;
  if p_etag is distinct from coalesce((contenu->>'etag')::integer, 0) then
    raise exception 'plan_conflict' using errcode = '40001';
  end if;

  if p_action = 'reviser' then
    if version.statut not in ('approuve', 'publie') and not exists
      (select 1 from public.approbation where version_id = version.id and decision = 'refuse') then
      raise exception 'plan_state' using errcode = '23514';
    end if;
    if exists (select 1 from public.version_document v where v.document_id = version.document_id and v.numero > version.numero) then
      raise exception 'plan_revision_exists' using errcode = '23514';
    end if;
    insert into public.version_document (document_id, projet_id, numero)
      values (version.document_id, projet.id, version.numero + 1) returning id into nouvelle_version;
    -- Les versions héritées restent lisibles. Une reprise réouvre un brouillon et exige une source vérifiée.
    if contenu is null then
      select jsonb_build_object('schema', 'qnexus-plan-1', 'criteria', coalesce(criteres_sortie, ''), 'rows', '[]'::jsonb)
        into strict contenu from public.plan_surveillance where document_id = version.document_id;
    end if;
    insert into coreflow_private.plan_contenu values (nouvelle_version, contenu ||
      jsonb_build_object('etag', 0, 'author', auth.uid(), 'parent', version.id));
    return jsonb_build_object('id', nouvelle_version);
  end if;

  if p_action in ('generer','enregistrer','soumettre') and version.statut <> 'brouillon' then
    raise exception 'plan_state' using errcode = '23514';
  end if;
  if p_action in ('generer','enregistrer','soumettre','verifier','approuver','refuser')
     and exists (select 1 from public.version_document v where v.document_id = version.document_id and v.numero > version.numero) then
    raise exception 'plan_revision_exists' using errcode = '23514';
  end if;
  if p_action = 'generer' then
    if not autorise_amdec then raise exception 'plan_access' using errcode = '42501'; end if;
    nouvelle_source := contenu->>'pfmea' is not null and contenu->>'pfmea' is distinct from p_input->>'pfmea';
    if not coalesce(pg_input_is_valid(p_input->>'pfmea', 'uuid'), false)
       or (nouvelle_source and contenu->>'parent' is null) then
      raise exception 'plan_source_fixed' using errcode = '23514';
    end if;
    select coalesce(jsonb_agg(to_jsonb(s) - array['logical_key', 'risk_content']) filter (where s.issue is not null), '[]'::jsonb),
      coalesce(jsonb_agg(coalesce(
        (select j from jsonb_array_elements(contenu->'rows') j where j->>'source' = s.source::text and not nouvelle_source),
        jsonb_build_object('source', s.source, 'operation', s.operation, 'revision', s.revision,
          'method', '', 'frequency', '', 'reaction', '')) order by s.source), '[]'::jsonb)
      into ecarts, lignes
      from coreflow_private.plan_sources(projet.id, (p_input->>'pfmea')::uuid) s;
    if jsonb_array_length(ecarts) > 0 or jsonb_array_length(lignes) = 0 then
      return jsonb_build_object('id', version.id, 'issues', ecarts, 'emptySource', jsonb_array_length(lignes) = 0);
    end if;
    if jsonb_array_length(lignes) > 2000 then raise exception 'plan_invalid' using errcode = '23514'; end if;
    if nouvelle_source then
      select coalesce(jsonb_agg(c.ligne order by c.ligne->>'source') filter (where c.ligne is not null), '[]'::jsonb),
        coalesce(jsonb_agg(c.ecart order by c.ecart->>'nextSource', c.ecart->>'previousSource'), '[]'::jsonb)
        into lignes, comparaison
      from coreflow_private.plan_comparer(projet.id, (contenu->>'pfmea')::uuid,
        (p_input->>'pfmea')::uuid, contenu->'rows') c;
      revue := md5(jsonb_build_array(version.id, p_etag, p_input->>'pfmea', comparaison)::text);
      if (p_input @> '{"replace":true}') is distinct from true then
        return jsonb_build_object('id', version.id, 'replacement', jsonb_build_object('review', revue, 'changes', comparaison));
      end if;
      if p_input->>'review' is distinct from revue then raise exception 'plan_replacement_review' using errcode = '23514'; end if;
      insert into coreflow_private.plan_remplacement(version_id, etag, acteur, avant, comparaison)
        values (version.id, p_etag, auth.uid(), contenu, comparaison);
    end if;
    if contenu->>'pfmea' = p_input->>'pfmea' and contenu->'rows' = lignes then
      return jsonb_build_object('id', version.id);
    end if;
    contenu := contenu || jsonb_build_object('pfmea', p_input->>'pfmea', 'rows', lignes);
  elsif p_action in ('enregistrer','soumettre') then
    if not autorise_amdec then raise exception 'plan_access' using errcode = '42501'; end if;
    lignes := p_input->'rows';
    if jsonb_typeof(lignes) is distinct from 'array' or jsonb_array_length(lignes) > 2000
       or jsonb_typeof(p_input->'criteria') is distinct from 'string' or length(p_input->>'criteria') > 4000 then
      raise exception 'plan_invalid' using errcode = '23514';
    end if;
    if exists (
      select 1 from jsonb_array_elements(lignes) x(row)
      where jsonb_typeof(x.row) is distinct from 'object'
        or exists (select 1 from unnest(array['source','operation','revision','station','instrument']) k
          where x.row->>k is not null and not pg_input_is_valid(x.row->>k, 'uuid'))
        or exists (select 1 from unnest(array['frequency','method','msaDomain','reaction','justification']) k
          where x.row->>k is not null and jsonb_typeof(x.row->k) <> 'string')
    ) then raise exception 'plan_invalid' using errcode = '23514'; end if;
    if jsonb_array_length(lignes) <> jsonb_array_length(contenu->'rows')
       or (select count(distinct j->>'source') from jsonb_array_elements(lignes) j) <> jsonb_array_length(lignes) then
      raise exception 'plan_source_mismatch' using errcode = '23514';
    end if;
    if p_action = 'soumettre' and (jsonb_array_length(lignes) = 0
        or ((select type from public.plan_surveillance where document_id = version.document_id) = 'safe_launch'
            and nullif(btrim(p_input->>'criteria'), '') is null)) then
      raise exception 'plan_incomplete' using errcode = '23514';
    end if;
    -- Ne garder que les attributs prévus par le contrat.
    select coalesce(jsonb_agg(jsonb_build_object('source', j->>'source', 'operation', j->>'operation',
      'revision', j->>'revision', 'station', j->>'station', 'instrument', j->>'instrument', 'sampling', j->'sampling',
      'frequency', btrim(j->>'frequency'), 'method', btrim(j->>'method'), 'reaction', btrim(j->>'reaction'),
      'msaDomain', nullif(btrim(j->>'msaDomain'), ''),
      'reminder', j->'reminder', 'justification', nullif(btrim(j->>'justification'), '')) order by j->>'source'), '[]')
      into lignes from jsonb_array_elements(lignes) j;
    for ligne in select value from jsonb_array_elements(lignes) loop
      select * into source from coreflow_private.plan_sources(projet.id, (contenu->>'pfmea')::uuid) s
        where s.source = (ligne->>'source')::uuid;
      if not found or source.issue is not null or source.operation::text is distinct from ligne->>'operation'
         or source.revision::text is distinct from ligne->>'revision' then
        raise exception 'plan_source_mismatch' using errcode = '23514';
      end if;
      if not exists (select 1 from jsonb_array_elements(contenu->'rows') j where j->>'source' = ligne->>'source')
         or (ligne->>'station' is not null and not exists
           (select 1 from public.poste where id = (ligne->>'station')::uuid and site_id = projet.site_id and statut = 'actif'))
         or (ligne->>'instrument' is not null and not exists
           (select 1 from public.instrument where id = (ligne->>'instrument')::uuid and site_id = projet.site_id))
         or (ligne->>'sampling' is not null and (jsonb_typeof(ligne->'sampling') <> 'number'
           or ligne->>'sampling' !~ '^[1-9][0-9]{0,8}$'))
         or (ligne->>'reminder' is not null and (jsonb_typeof(ligne->'reminder') <> 'number'
           or ligne->>'reminder' !~ '^[1-9][0-9]{0,5}$'))
         or greatest(length(ligne->>'frequency'), length(ligne->>'method'), length(ligne->>'reaction'),
           length(ligne->>'msaDomain'), length(ligne->>'justification')) > 4000 then
        raise exception 'plan_invalid' using errcode = '23514';
      end if;
      if p_action = 'soumettre' then
        if ligne->>'station' is null or ligne->>'instrument' is null or ligne->>'sampling' is null
          or nullif(ligne->>'frequency', '') is null or nullif(ligne->>'method', '') is null
          or ligne->>'msaDomain' is null or nullif(ligne->>'reaction', '') is null then
          raise exception 'plan_incomplete' using errcode = '23514';
        end if;
        insert into public.ligne_controle (version_id, projet_id, site_id, revision_caracteristique_id,
          operation_id, poste_id, instrument_id, frequence, echantillon, methode, reaction)
          values (version.id, projet.id, projet.site_id, source.revision, source.operation, (ligne->>'station')::uuid,
            (ligne->>'instrument')::uuid, ligne->>'frequency', (ligne->>'sampling')::int,
            ligne->>'method', ligne->>'reaction') returning id into ligne_id;
        insert into public.source_controle values (source.source, ligne_id, projet.id);
      end if;
    end loop;
    contenu := contenu || jsonb_build_object('rows', lignes, 'criteria', btrim(p_input->>'criteria'));
  elsif p_action in ('verifier','approuver','refuser') then
    motif := nullif(btrim(p_input->>'reason'), '');
    if p_action = 'refuser' and (motif is null or jsonb_typeof(p_input->'reason') <> 'string' or length(motif) > 4000)
    then raise exception 'plan_refusal_reason' using errcode = '23514'; end if;
    if version.statut <> 'verification' or (p_input @> '{"attested":true}') is distinct from true
       or contenu->>'author' = auth.uid()::text
       or exists (select 1 from public.approbation where version_id = version.id and decision = 'refuse') then
      raise exception 'plan_decision' using errcode = '23514';
    end if;
    etape_decision := case when exists (select 1 from public.approbation where version_id = version.id
      and etape = 'verification' and decision = 'accepte') then 'approbation' else 'verification' end;
    if ((p_action = 'refuser' or p_input ? 'step') and etape_decision is distinct from p_input->>'step')
       or (p_action = 'verifier' and etape_decision <> 'verification') or (p_action = 'approuver' and etape_decision <> 'approbation')
       or exists (select 1 from public.approbation where version_id = version.id and utilisateur_id = auth.uid()) then
      raise exception 'plan_decision' using errcode = '23514';
    end if;
    if p_action <> 'refuser' then
      for ligne in select value from jsonb_array_elements(contenu->'rows') loop
        qualification := coreflow_private.plan_qualification(projet.id, (ligne->>'instrument')::uuid,
          (ligne->>'revision')::uuid, ligne->>'method', ligne->>'msaDomain', statement_timestamp());
        if qualification->>'state' not in ('qualified','not_applicable') then
          raise exception 'plan_unqualified' using errcode = '23514', detail = ligne->>'source';
        end if;
        qualifications := qualifications || jsonb_build_object(ligne->>'source', qualification);
      end loop;
    end if;
    -- Attestation explicite, attribuée à la session réelle. Aucune donnée de signature fournie par le client.
    insert into public.approbation (version_id, utilisateur_id, etape, decision, signature)
      values (version.id, auth.uid(), etape_decision, case when p_action = 'refuser' then 'refuse' else 'accepte' end,
        jsonb_build_object('type', 'attestation_authentifiee', 'actor', auth.uid(), 'at', now(),
          'version', version.id, 'step', etape_decision))
      returning id into decision_id;
    insert into coreflow_private.plan_decision_preuve values (decision_id, qualifications, case when p_action = 'refuser' then motif end);
    if p_action = 'approuver' then
      update public.version_document set statut = 'approuve' where id = version.id;
    end if;
    return jsonb_build_object('id', version.id);
  elsif p_action = 'publier' then
    effet_demande := (p_input->>'effective')::timestamptz;
    if version.statut = 'publie' and exists (select 1 from public.plan_publication
      where version_id = version.id and plan_publication.date_effet = effet_demande) then
      return jsonb_build_object('id', version.id);
    end if;
    if version.statut <> 'approuve' or effet_demande is null or not isfinite(effet_demande) or effet_demande < now() - interval '2 minutes'
       or exists (select 1 from public.plan_publication pub join public.version_document v on v.id = pub.version_id
         where v.document_id = version.document_id and (pub.date_effet >= effet_demande or v.numero >= version.numero)) then
      raise exception 'plan_effective' using errcode = '23514';
    end if;
    for ligne in select value from jsonb_array_elements(contenu->'rows') loop
      if not exists (select 1 from public.poste where id = (ligne->>'station')::uuid
        and site_id = projet.site_id and statut = 'actif') then
        raise exception 'plan_incomplete' using errcode = '23514';
      end if;
      qualification := coreflow_private.plan_qualification(projet.id, (ligne->>'instrument')::uuid,
        (ligne->>'revision')::uuid, ligne->>'method', ligne->>'msaDomain', greatest(statement_timestamp(), effet_demande));
      if qualification->>'state' not in ('qualified','not_applicable') then
        raise exception 'plan_unqualified' using errcode = '23514', detail = ligne->>'source';
      end if;
      qualifications := qualifications || jsonb_build_object(ligne->>'source', qualification);
    end loop;
    insert into public.plan_publication (version_id, projet_id, date_effet, publie_par, qualification)
      values (version.id, projet.id, effet_demande, auth.uid(), qualifications);
    update public.version_document set statut = 'publie' where id = version.id;
    return jsonb_build_object('id', version.id);
  else
    raise exception 'plan_invalid' using errcode = '23514';
  end if;

  update coreflow_private.plan_contenu set snapshot = contenu || jsonb_build_object('etag', p_etag + 1)
    where version_id = version.id;
  if p_action = 'soumettre' then
    update public.version_document set statut = 'verification' where id = version.id;
  end if;
  return jsonb_build_object('id', version.id);
end $$;

-- Une version plan programmée ne peut servir au SPC avant sa date d'effet.
-- Lors d'une révision, comparer la version à la date historique de la mesure.
create function coreflow_private.plan_publication_applicable(p_document uuid, p_date timestamptz)
returns setof public.plan_publication language sql stable set search_path = '' as $$
  select p.* from public.plan_publication p join public.version_document v on v.id = p.version_id
  where v.document_id = p_document and v.statut = 'publie' and p.date_effet <= p_date
  order by p.date_effet desc, v.numero desc, p.version_id
  limit 1;
$$;

create function coreflow_private.plan_verifier_ligne_spc()
returns trigger language plpgsql security definer set search_path = '' as $$
declare ligne_version public.version_document;
declare applicable uuid;
declare domaine_plan text;
declare domaine_spc text;
begin
  select v.* into ligne_version from public.ligne_controle l
    join public.version_document v on v.id = l.version_id where l.id = new.ligne_id;
  if not found then return new; end if;
  select pub.version_id into applicable
    from coreflow_private.plan_publication_applicable(ligne_version.document_id, new.date_mesure) pub;
  if (applicable is not null and applicable <> ligne_version.id)
     or (applicable is null and exists
       (select 1 from public.plan_publication pub join public.version_document v on v.id = pub.version_id
        where v.document_id = ligne_version.document_id)) then
    raise exception 'plan_spc_effective' using errcode = '23514';
  end if;
  if applicable = ligne_version.id then
    select j->>'msaDomain' into domaine_plan
    from coreflow_private.plan_contenu c
    join public.source_controle s on s.ligne_id = new.ligne_id
    cross join lateral jsonb_array_elements(c.snapshot->'rows') j
    where c.version_id = applicable and j->>'source' = s.controle_amdec_id::text;
    select c.domaine_msa into domaine_spc from public.configuration_spc c
      where c.id = new.configuration_id and c.projet_id = new.projet_id;
    if domaine_plan is null or domaine_plan is distinct from domaine_spc then
      raise exception 'plan_spc_msa_domain' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger plan_verifier_ligne_spc before insert on public.sous_groupe
for each row execute function coreflow_private.plan_verifier_ligne_spc();

create function public.plan_surveillance_poste(p_projet uuid, p_poste uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare projet public.projet := coreflow_private.plan_projet(p_projet, 'R');
begin
  if not exists (select 1 from public.poste where id = p_poste and site_id = projet.site_id and statut = 'actif') then
    raise exception 'plan_access' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', v.id, 'document', d.id, 'label', d.libelle, 'number', v.numero,
      'effective', pub.date_effet, 'station', p_poste, 'operation', o.libelle, 'characteristic', r.designation,
      'operationId', o.id, 'revisionId', r.id, 'instrumentId', i.id,
      'specification', jsonb_build_object('revisionNumber', r.numero, 'nominal', r.nominal, 'lower', r.lsl,
        'upper', r.usl, 'unit', r.unite, 'criterion', r.critere_attribut),
      'method', l.methode, 'frequency', l.frequence, 'sampling', l.echantillon, 'instrument', i.code,
      'reaction', l.reaction, 'reminder', (j->>'reminder')::int, 'line', l.id,
      'qualification', q.result->>'state', 'qualificationCheckedAt', q.result->>'checkedAt')
      order by d.libelle, o.ordre, l.id)
    from public.document d
    cross join lateral coreflow_private.plan_publication_applicable(d.id, now()) pub
    join public.version_document v on v.id = pub.version_id
    join public.ligne_controle l on l.version_id = v.id and l.poste_id = p_poste
    join public.source_controle s on s.ligne_id = l.id
    join coreflow_private.plan_contenu contenu on contenu.version_id = v.id
    join lateral (select j from jsonb_array_elements(contenu.snapshot->'rows') j where j->>'source' = s.controle_amdec_id::text) src on true
    join public.operation o on o.id = l.operation_id
    join public.revision_caracteristique r on r.id = l.revision_caracteristique_id
    join public.instrument i on i.id = l.instrument_id
    cross join lateral (select coreflow_private.plan_qualification(projet.id, i.id, r.id,
      l.methode, j->>'msaDomain', statement_timestamp()) as result) q
    where d.projet_id = projet.id and d.type = 'plan'
  ), '[]');
end $$;

revoke execute on function
  coreflow_private.plan_projet(uuid,text), coreflow_private.plan_sources(uuid,uuid),
  coreflow_private.plan_comparer(uuid,uuid,uuid,jsonb),
  coreflow_private.plan_publication_applicable(uuid,timestamptz),
  coreflow_private.plan_verifier_ligne_spc(), coreflow_private.plan_qualification(uuid,uuid,uuid,text,text,timestamptz), coreflow_private.plan_lignes(uuid),
  public.plan_surveillance_lire(uuid,uuid), public.plan_surveillance_qualifier(uuid,uuid,uuid,text,text,timestamptz),
  public.plan_surveillance_creer(uuid,uuid,text,text,text),
  public.plan_surveillance_action(uuid,uuid,integer,text,jsonb), public.plan_surveillance_poste(uuid,uuid)
from public, anon, authenticated, service_role;
grant execute on function public.plan_surveillance_lire(uuid,uuid), public.plan_surveillance_qualifier(uuid,uuid,uuid,text,text,timestamptz),
  public.plan_surveillance_creer(uuid,uuid,text,text,text), public.plan_surveillance_action(uuid,uuid,integer,text,jsonb),
  public.plan_surveillance_poste(uuid,uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
