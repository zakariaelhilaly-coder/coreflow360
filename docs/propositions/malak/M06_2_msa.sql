-- Candidat M06.2. Base jetable uniquement.
begin;

alter table public.instrument add column designation text, add column unite text, add column jeton integer not null default 0;
alter table public.etalonnage add column enregistre_le timestamptz;
alter table public.etalonnage alter column enregistre_le set default now();

create table coreflow_private.msa_profil (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projet,
  methode text not null check (methode in ('anova','moyenne_etendue','kappa')),
  reference text not null check (btrim(reference) <> ''),
  revision integer not null check (revision > 0),
  valide_par uuid not null references public.utilisateur,
  valide_le timestamptz not null default now(),
  criteres jsonb not null check (jsonb_typeof(criteres) = 'object' and criteres <> '{}'),
  unique (projet_id, methode, reference, revision)
);

create table coreflow_private.msa_domaine (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projet,
  instrument_id uuid not null references public.instrument,
  revision_id uuid not null,
  methode text not null check (methode in ('anova','moyenne_etendue','kappa')),
  contexte text not null check (btrim(contexte) <> ''),
  etude_id uuid references public.etude_msa,
  debut timestamptz not null,
  fin timestamptz not null check (debut < fin),
  valide_par uuid not null references public.utilisateur,
  valide_le timestamptz not null default now(),
  autorise_conditionnel boolean not null default false,
  restrictions text,
  justification text not null check (btrim(justification) <> ''),
  foreign key (revision_id, projet_id) references public.revision_caracteristique (id, projet_id),
  check (not autorise_conditionnel or (etude_id is not null and nullif(btrim(restrictions), '') is not null))
);

create table coreflow_private.msa_travail (
  etude_id uuid primary key references public.etude_msa,
  auteur_id uuid not null references public.utilisateur,
  jeton integer not null default 0,
  calcul jsonb,
  profil_id uuid references coreflow_private.msa_profil,
  interpretation text check (interpretation in ('conforme','non_conforme','non_evalue'))
);

create table coreflow_private.msa_signature (
  etude_id uuid not null references public.etude_msa,
  etape text not null check (etape in ('verification','approbation')),
  acteur uuid not null references public.utilisateur,
  jeton integer not null,
  decision text not null check (decision in ('accepte','refuse')),
  decision_msa text check (decision_msa in ('accepte','conditionnel','refuse')),
  restrictions text,
  motif text not null check (btrim(motif) <> ''),
  preuve jsonb not null check (jsonb_typeof(preuve) = 'object' and preuve <> '{}'),
  primary key (etude_id, etape)
);

create table coreflow_private.msa_certificat (
  id uuid primary key default gen_random_uuid(),
  acteur uuid not null references public.utilisateur,
  instrument_id uuid not null references public.instrument,
  chemin text unique not null,
  expire_le timestamptz not null default now() + interval '30 minutes'
);

do $$
declare relation text;
begin
  foreach relation in array array['msa_profil','msa_domaine','msa_travail','msa_signature','msa_certificat'] loop
    execute format('alter table coreflow_private.%I enable row level security', relation);
    execute format('revoke all on coreflow_private.%I from public, anon, authenticated, service_role', relation);
    execute format('create trigger audit_msa after insert or update or delete on coreflow_private.%I for each row execute function coreflow_private.journaliser()', relation);
  end loop;
  foreach relation in array array['msa_profil','msa_domaine','msa_signature'] loop
    execute format('create trigger figer_msa before update or delete on coreflow_private.%I for each row execute function coreflow_private.figer_ligne()', relation);
  end loop;
end $$;
grant select, insert on coreflow_private.msa_profil, coreflow_private.msa_domaine, coreflow_private.msa_signature to service_role;

create index msa_domaine_lookup on coreflow_private.msa_domaine(projet_id, instrument_id, revision_id, methode, contexte, debut);
create index msa_etude_lookup on public.etude_msa(projet_id, instrument_id, revision_caracteristique_id, methode, date_effet desc);

create function coreflow_private.msa_verifier_configuration()
returns trigger language plpgsql security definer set search_path = '' as $$
declare projet public.projet;
begin
  select * into projet from public.projet where id = new.projet_id;
  if not found or not coreflow_private.autorise_acteur(new.valide_par, projet.entreprise_id, projet.site_id, projet.id, 'msa', 'V')
     or not isfinite(new.valide_le) or new.valide_le > now()
  then raise exception 'msa_access' using errcode = '42501'; end if;
  if tg_table_name = 'msa_domaine' then
    if not isfinite(new.debut) or not isfinite(new.fin)
       or not exists (select 1 from public.instrument i where i.id = new.instrument_id and i.site_id = projet.site_id
         and i.msa_applicable = (new.etude_id is not null))
       or (new.etude_id is not null and not exists (select 1 from public.etude_msa m
         where (m.id, m.instrument_id, m.projet_id, m.revision_caracteristique_id, m.methode)
           = (new.etude_id, new.instrument_id, new.projet_id, new.revision_id, new.methode)))
    then raise exception 'msa_scope' using errcode = '23514'; end if;
  else
    if exists (select 1 from jsonb_each(new.criteres) c
      where jsonb_typeof(c.value) <> 'number'
        or (new.methode = 'kappa' and c.key not in ('minReferenceAgreement','minReferenceKappa'))
        or (new.methode <> 'kappa' and c.key not in ('maxPercentRR','maxPercentTolerance','minNdc')))
    then raise exception 'msa_profile' using errcode = '23514'; end if;
  end if;
  return new;
end $$;
create trigger msa_verifier_profil before insert on coreflow_private.msa_profil
  for each row execute function coreflow_private.msa_verifier_configuration();
create trigger msa_verifier_domaine before insert on coreflow_private.msa_domaine
  for each row execute function coreflow_private.msa_verifier_configuration();

create function coreflow_private.msa_contexte(p_site uuid, p_projet uuid, droit text)
returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (
    select 1 from public.site s where s.id = p_site
      and (p_projet is null or exists (select 1 from public.projet p where p.id = p_projet and p.site_id = s.id))
      and coreflow_private.autorise(s.entreprise_id, s.id, p_projet, 'msa', droit)
  ) then raise exception 'msa_access' using errcode = '42501'; end if;
end $$;

create function coreflow_private.msa_version_visible(p_version uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.version_document v join public.document d on d.id = v.document_id
    left join public.etude_msa m on m.version_id = v.id
    left join coreflow_private.msa_travail t on t.etude_id = m.id
    join public.projet p on p.id = d.projet_id
    where v.id = p_version and coreflow_private.lit_version(p_version)
      and (d.type <> 'msa' or v.statut in ('approuve','publie') or t.auteur_id = auth.uid()
      or coreflow_private.autorise(p.entreprise_id, p.site_id, p.id, 'msa', 'V')));
$$;

create policy msa_brouillons_reserves on public.version_document as restrictive for select to authenticated
  using (coreflow_private.msa_version_visible(id));
create policy msa_decisions_reservees on public.approbation as restrictive for select to authenticated
  using (coreflow_private.msa_version_visible(version_id));
alter policy lecture on public.etude_msa using (
  coreflow_private.lit_projet(projet_id, 'msa') and coreflow_private.msa_version_visible(version_id)
);

create function public.msa_instrument(p_site uuid, p_input jsonb, p_instrument uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
<<saisie>>
declare identifiant uuid;
declare precedent public.instrument;
declare code text := nullif(btrim(p_input->>'code'), '');
declare designation text := nullif(btrim(p_input->>'designation'), '');
declare genre text := nullif(btrim(p_input->>'type'), '');
declare unite text := nullif(btrim(p_input->>'unite'), '');
declare resolution numeric;
declare etudes boolean := (p_input->>'msa')::boolean;
declare etalonnages boolean := (p_input->>'calibration')::boolean;
begin
  perform coreflow_private.msa_contexte(p_site, null, case when p_instrument is null then 'C' else 'U' end);
  if code is null or length(code) > 128 or designation is null or length(designation) > 128
     or genre is null or length(genre) > 128 or length(unite) > 32
     or ((p_input->>'resolution') is not null and jsonb_typeof(p_input->'resolution') <> 'number')
     or jsonb_typeof(p_input->'msa') is distinct from 'boolean'
     or jsonb_typeof(p_input->'calibration') is distinct from 'boolean'
  then raise exception 'msa_input' using errcode = '22023'; end if;
  resolution := (p_input->>'resolution')::numeric;
  if p_instrument is null then
    if resolution is not null and unite is null then raise exception 'msa_input' using errcode = '22023'; end if;
    insert into public.instrument(site_id, code, designation, type, resolution, unite, msa_applicable, etalonnage_applicable)
      values (p_site, code, designation, genre, resolution, unite, etudes, etalonnages) returning id into identifiant;
  else
    select * into precedent from public.instrument where id = p_instrument and site_id = p_site for update;
    if not found then raise exception 'msa_access' using errcode = '42501'; end if;
    if (p_input->>'etag')::integer is distinct from precedent.jeton then raise exception 'msa_stale' using errcode = '40001'; end if;
    if nullif(btrim(p_input->>'reason'), '') is null then raise exception 'msa_input' using errcode = '22023'; end if;
    if (precedent.code, precedent.type, precedent.resolution, precedent.unite, precedent.msa_applicable, precedent.etalonnage_applicable)
       is distinct from (code, genre, resolution, unite, etudes, etalonnages)
       and (exists (select 1 from public.etude_msa where instrument_id = p_instrument)
         or exists (select 1 from public.etalonnage where instrument_id = p_instrument)
         or exists (select 1 from public.ligne_controle where instrument_id = p_instrument)
         or exists (select 1 from coreflow_private.msa_domaine where instrument_id = p_instrument))
    then raise exception 'msa_instrument_history' using errcode = '23514'; end if;
    if resolution is not null and unite is null
       and (precedent.resolution, precedent.unite) is distinct from (resolution, unite)
    then raise exception 'msa_input' using errcode = '22023'; end if;
    update public.instrument i set code = saisie.code, designation = saisie.designation, type = genre,
      resolution = saisie.resolution, unite = saisie.unite, msa_applicable = etudes,
      etalonnage_applicable = etalonnages, jeton = i.jeton + 1 where i.id = p_instrument returning id into identifiant;
    insert into public.audit_log(utilisateur_id, action, objet, motif)
      values (auth.uid(), 'modifier_instrument', p_instrument::text, p_input->>'reason');
  end if;
  return identifiant;
end $$;

create function public.msa_reserver_certificat(p_site uuid, p_instrument uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare identifiant uuid := gen_random_uuid();
declare chemin text := format('certificats/%s/%s/certificat.pdf', p_site, identifiant);
begin
  perform coreflow_private.msa_contexte(p_site, null, 'U');
  if not exists (select 1 from public.instrument where id = p_instrument and site_id = p_site and etalonnage_applicable)
  then raise exception 'msa_access' using errcode = '42501'; end if;
  insert into coreflow_private.msa_certificat(id, acteur, instrument_id, chemin)
    values (identifiant, auth.uid(), p_instrument, chemin);
  return jsonb_build_object('id', identifiant, 'path', chemin);
end $$;

create function coreflow_private.msa_peut_deposer(p_chemin text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from coreflow_private.msa_certificat c join public.instrument i on i.id = c.instrument_id
    join public.site s on s.id = i.site_id
    where c.chemin = p_chemin and c.acteur = auth.uid() and c.expire_le > now()
      and coreflow_private.autorise(s.entreprise_id, s.id, null, 'msa', 'U'));
$$;

create policy msa_deposer_certificat on storage.objects for insert to authenticated
  with check (bucket_id = 'coreflow-documents-prives' and coreflow_private.msa_peut_deposer(name));

create function public.msa_enregistrer_etalonnage(p_id uuid, p_effet timestamptz, p_echeance timestamptz, p_decision text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare reservation coreflow_private.msa_certificat;
declare site uuid;
begin
  select * into reservation from coreflow_private.msa_certificat where id = p_id and acteur = auth.uid()
    and expire_le > now() for update;
  if not found then raise exception 'msa_access' using errcode = '42501'; end if;
  select site_id into site from public.instrument where id = reservation.instrument_id for update;
  perform coreflow_private.msa_contexte(site, null, 'U');
  if p_effet is null or p_echeance is null or not isfinite(p_effet) or not isfinite(p_echeance)
     or p_echeance <= p_effet
     or not exists (select 1 from storage.objects where bucket_id = 'coreflow-documents-prives'
       and name = reservation.chemin and metadata->>'mimetype' = 'application/pdf'
       and (metadata->>'size')::bigint between 1 and 10485760)
  then raise exception 'msa_certificate' using errcode = '22023'; end if;
  if exists (select 1 from public.etalonnage where instrument_id = reservation.instrument_id and date_effet = p_effet)
  then raise exception 'msa_calibration_duplicate' using errcode = '23505'; end if;
  insert into public.etalonnage(id, instrument_id, date_effet, echeance, certificat, decision)
    values (p_id, reservation.instrument_id, p_effet, p_echeance, reservation.chemin, p_decision);
  delete from coreflow_private.msa_certificat where id = p_id;
  return p_id;
end $$;

create function public.msa_creer(p_site uuid, p_projet uuid, p_input jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare doc uuid;
declare version uuid;
declare etude uuid;
declare moyen uuid := (p_input->>'instrument')::uuid;
declare revision uuid := (p_input->>'revision')::uuid;
declare methode text := p_input->>'method';
declare effet timestamptz := (p_input->>'effect')::timestamptz;
declare echeance timestamptz := (p_input->>'expiry')::timestamptz;
begin
  if p_projet is null then raise exception 'msa_access' using errcode = '42501'; end if;
  perform coreflow_private.msa_contexte(p_site, p_projet, 'C');
  if nullif(btrim(p_input->>'title'), '') is null or length(p_input->>'title') > 128
     or methode is null or methode not in ('anova','moyenne_etendue','kappa')
     or effet is null or not isfinite(effet) or (echeance is not null and (not isfinite(echeance) or echeance <= effet))
     or not exists (select 1 from public.instrument where id = moyen and site_id = p_site and msa_applicable)
     or not exists (select 1 from public.revision_caracteristique where id = revision and projet_id = p_projet
       and statut in ('approuve','publie') and (type = 'attribut') = (methode = 'kappa'))
  then raise exception 'msa_input' using errcode = '22023'; end if;
  insert into public.document(projet_id, type, libelle) values (p_projet, 'msa', btrim(p_input->>'title')) returning id into doc;
  insert into public.version_document(document_id, projet_id, numero) values (doc, p_projet, 1) returning id into version;
  insert into public.etude_msa(instrument_id, site_id, projet_id, revision_caracteristique_id, version_id, methode, decision, date_effet, echeance)
    values (moyen, p_site, p_projet, revision, version, methode, 'en_attente', effet, echeance) returning id into etude;
  insert into coreflow_private.msa_travail(etude_id, auteur_id) values (etude, auth.uid());
  return etude;
end $$;

create function public.msa_action(p_etude uuid, p_etag integer, p_action text, p_input jsonb default '{}')
returns integer language plpgsql security definer set search_path = '' as $$
declare m public.etude_msa;
declare v public.version_document;
declare t coreflow_private.msa_travail;
declare signature coreflow_private.msa_signature;
declare ligne jsonb;
declare operateur uuid;
declare entreprise uuid;
declare etape text;
begin
  select * into m from public.etude_msa where id = p_etude;
  if not found then raise exception 'msa_access' using errcode = '42501'; end if;
  perform coreflow_private.msa_contexte(m.site_id, m.projet_id,
    case when p_action in ('verify','approve','publish') then 'V' else 'U' end);
  select * into v from public.version_document where id = m.version_id for update;
  select * into t from coreflow_private.msa_travail where etude_id = p_etude for update;
  if not found or t.jeton is distinct from p_etag then raise exception 'msa_stale' using errcode = '40001'; end if;
  select entreprise_id into entreprise from public.site where id = m.site_id;

  case p_action
    when 'save' then
      if v.statut <> 'brouillon' or t.auteur_id <> auth.uid()
         or jsonb_typeof(p_input->'observations') is distinct from 'array'
         or jsonb_array_length(p_input->'observations') > 10000
         or (exists (select 1 from public.mesure_msa where msa_id = p_etude) and nullif(btrim(p_input->>'reason'), '') is null)
      then raise exception 'msa_input' using errcode = '22023'; end if;
      insert into public.audit_log(utilisateur_id, action, objet, avant, motif)
        select auth.uid(), 'mesures_msa_remplacees', p_etude::text, jsonb_agg(to_jsonb(x)), p_input->>'reason'
        from public.mesure_msa x where x.msa_id = p_etude having count(*) > 0;
      delete from public.mesure_msa where msa_id = p_etude;
      for ligne in select value from jsonb_array_elements(p_input->'observations') loop
        operateur := (ligne->>'operator')::uuid;
        if nullif(btrim(ligne->>'part'), '') is null or length(ligne->>'part') > 128
           or jsonb_typeof(ligne->'trial') is distinct from 'number'
           or coalesce(ligne->>'trial', '') !~ '^([1-9]|10)$'
           or not coreflow_private.membre_actif(entreprise, operateur)
           or not exists (select 1 from public.affectation a where a.entreprise_id = entreprise and a.site_id = m.site_id
             and a.utilisateur_id = operateur and (a.projet_id is null or a.projet_id = m.projet_id))
           or (m.methode = 'kappa' and (jsonb_typeof(ligne->'value') is distinct from 'string'
             or nullif(btrim(ligne->>'value'), '') is null or length(ligne->>'value') > 128
             or (ligne ? 'reference' and (jsonb_typeof(ligne->'reference') is distinct from 'string'
               or nullif(btrim(ligne->>'reference'), '') is null or length(ligne->>'reference') > 128))))
           or (m.methode <> 'kappa' and (jsonb_typeof(ligne->'value') is distinct from 'number' or ligne ? 'reference'))
        then raise exception 'msa_input' using errcode = '22023'; end if;
        insert into public.mesure_msa(msa_id, piece, operateur_id, repetition, valeur, resultat, reference)
          values (p_etude, ligne->>'part', operateur, (ligne->>'trial')::integer,
            case when m.methode <> 'kappa' then (ligne->>'value')::numeric end,
            case when m.methode = 'kappa' then ligne->>'value' end, ligne->>'reference');
      end loop;
      update coreflow_private.msa_travail set calcul = null, profil_id = null, interpretation = null where etude_id = p_etude;
      update public.etude_msa set pourcentage_rr = null, ndc = null, kappa = null, accord = null where id = p_etude;
    when 'submit' then
      if v.statut <> 'brouillon' or t.auteur_id <> auth.uid() or t.calcul is null
      then raise exception 'msa_workflow' using errcode = '23514'; end if;
      update public.version_document set statut = 'verification' where id = v.id;
    when 'publish' then
      if v.statut <> 'approuve' or t.auteur_id = auth.uid()
      then raise exception 'msa_workflow' using errcode = '23514'; end if;
      update public.version_document set statut = 'publie' where id = v.id;
    else
      etape := case p_action when 'verify' then 'verification' when 'approve' then 'approbation' end;
      if etape is null or v.statut <> 'verification' or t.auteur_id = auth.uid()
         or exists (select 1 from public.approbation a where a.version_id = v.id
           and (a.utilisateur_id = auth.uid() or a.etape = etape or a.decision = 'refuse'))
         or (etape = 'approbation' and not exists (select 1 from public.approbation a
           where a.version_id = v.id and a.etape = 'verification' and a.decision = 'accepte'))
      then raise exception 'msa_workflow' using errcode = '23514'; end if;
      select * into signature from coreflow_private.msa_signature s where s.etude_id = p_etude
        and s.etape = etape and s.acteur = auth.uid() and s.jeton = p_etag;
      if not found then raise exception 'msa_signature_required' using errcode = '23514'; end if;
      if etape = 'approbation' and signature.decision = 'accepte' then
        if signature.decision_msa is null
           or (signature.decision_msa = 'accepte' and t.interpretation is distinct from 'conforme')
           or (signature.decision_msa = 'conditionnel' and (t.interpretation not in ('conforme','non_conforme')
             or t.interpretation is null or nullif(btrim(signature.restrictions), '') is null))
        then raise exception 'msa_decision' using errcode = '23514'; end if;
      end if;
      insert into public.approbation(version_id, utilisateur_id, etape, decision, signature)
        values (v.id, auth.uid(), etape, signature.decision, signature.preuve);
      insert into public.audit_log(utilisateur_id, action, objet, motif) values (auth.uid(), etape, p_etude::text, signature.motif);
      if etape = 'approbation' and signature.decision = 'accepte' then
        update public.version_document set statut = 'approuve' where id = v.id;
      end if;
  end case;
  update coreflow_private.msa_travail set jeton = jeton + 1 where etude_id = p_etude returning jeton into p_etag;
  return p_etag;
end $$;

create function public.msa_reviser(p_etude uuid, p_effet timestamptz, p_echeance timestamptz, p_motif text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare m public.etude_msa;
declare v public.version_document;
declare version uuid;
declare etude uuid;
declare numero integer;
begin
  select * into m from public.etude_msa where id = p_etude;
  if not found then raise exception 'msa_access' using errcode = '42501'; end if;
  perform coreflow_private.msa_contexte(m.site_id, m.projet_id, 'C');
  select * into v from public.version_document where id = m.version_id;
  perform 1 from public.document where id = v.document_id for update;
  select max(d.numero) into numero from public.version_document d where d.document_id = v.document_id;
  if v.numero <> numero or v.statut = 'brouillon'
     or (v.statut = 'verification' and not exists (select 1 from public.approbation
       where version_id = v.id and decision = 'refuse'))
     or p_effet is null or not isfinite(p_effet)
     or (p_echeance is not null and (not isfinite(p_echeance) or p_echeance <= p_effet))
     or nullif(btrim(p_motif), '') is null
  then raise exception 'msa_workflow' using errcode = '23514'; end if;
  insert into public.version_document(document_id, projet_id, numero)
    values (v.document_id, m.projet_id, numero + 1) returning id into version;
  insert into public.etude_msa(instrument_id, site_id, projet_id, revision_caracteristique_id, version_id, methode, decision, date_effet, echeance)
    values (m.instrument_id, m.site_id, m.projet_id, m.revision_caracteristique_id, version, m.methode, 'en_attente', p_effet, p_echeance)
    returning id into etude;
  insert into coreflow_private.msa_travail(etude_id, auteur_id) values (etude, auth.uid());
  insert into public.mesure_msa(msa_id, piece, operateur_id, repetition, valeur, resultat, reference)
    select etude, piece, operateur_id, repetition, valeur, resultat, reference from public.mesure_msa where msa_id = p_etude;
  insert into public.audit_log(utilisateur_id, action, objet, avant, apres, motif)
    values (auth.uid(), 'reviser_msa', etude::text, jsonb_build_object('etude', p_etude), jsonb_build_object('version', version), p_motif);
  return etude;
end $$;

create function public.msa_entree_calcul(p_etude uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare m public.etude_msa;
declare t coreflow_private.msa_travail;
declare tolerance numeric;
begin
  select * into m from public.etude_msa where id = p_etude;
  if not found then raise exception 'msa_access' using errcode = '42501'; end if;
  perform coreflow_private.msa_contexte(m.site_id, m.projet_id, 'U');
  select * into t from coreflow_private.msa_travail where etude_id = p_etude and auteur_id = auth.uid();
  if not found or not exists (select 1 from public.version_document where id = m.version_id and statut = 'brouillon')
  then raise exception 'msa_access' using errcode = '42501'; end if;
  select r.usl - r.lsl into tolerance from public.revision_caracteristique r
    join public.instrument i on i.id = m.instrument_id where r.id = m.revision_caracteristique_id
      and r.unite = i.unite and m.methode <> 'kappa';
  return jsonb_strip_nulls(jsonb_build_object('method', m.methode, 'etag', t.jeton, 'tolerance', tolerance,
    'observations', coalesce((select jsonb_agg(jsonb_build_object('part', x.piece, 'operator', x.operateur_id,
      'trial', x.repetition, 'value', coalesce(to_jsonb(x.valeur), to_jsonb(x.resultat)), 'reference', x.reference)
      order by x.piece, x.operateur_id, x.repetition) from public.mesure_msa x where x.msa_id = p_etude), '[]')));
end $$;

create function coreflow_private.msa_qualification(
  p_site uuid, p_projet uuid, p_instrument uuid, p_revision uuid,
  p_methode text, p_date timestamptz, p_contexte text
) returns jsonb language plpgsql stable set search_path = '' as $$
declare moyen public.instrument;
declare etal public.etalonnage;
declare etude public.etude_msa;
declare domaine coreflow_private.msa_domaine;
declare signature coreflow_private.msa_signature;
declare decision text;
declare motif text;
declare etat_msa text := 'missing';
declare etat_etal text := 'missing';
declare etat text := 'missing';
declare profil uuid;
begin
  select i.* into moyen from public.instrument i join public.projet p on p.site_id = i.site_id
    join public.revision_caracteristique r on r.projet_id = p.id
    where i.id = p_instrument and i.site_id = p_site and p.id = p_projet and r.id = p_revision
      and r.statut in ('approuve','publie')
      and ((r.type = 'attribut' and p_methode = 'kappa') or (r.type = 'variable' and p_methode in ('anova','moyenne_etendue')));
  if not found or p_date is null or not isfinite(p_date) or nullif(btrim(p_contexte), '') is null then
    return jsonb_build_object('state', 'missing', 'allowed', false, 'reason', 'invalid_context');
  end if;
  select * into domaine from coreflow_private.msa_domaine d where d.projet_id = p_projet and d.instrument_id = p_instrument
    and d.revision_id = p_revision and d.methode = p_methode and d.contexte = p_contexte
    and d.debut <= p_date and p_date < d.fin and d.valide_le <= p_date
    order by d.id limit 1;
  if not found then return jsonb_build_object('state', 'missing', 'allowed', false, 'reason', 'scope_missing'); end if;
  if exists (select 1 from coreflow_private.msa_domaine d where d.projet_id = p_projet and d.instrument_id = p_instrument
    and d.revision_id = p_revision and d.methode = p_methode and d.contexte = p_contexte
    and d.debut <= p_date and p_date < d.fin and d.valide_le <= p_date and d.id <> domaine.id)
  then return jsonb_build_object('state', 'missing', 'allowed', false, 'reason', 'scope_ambiguous'); end if;

  if moyen.etalonnage_applicable then
    select * into etal from public.etalonnage e where e.instrument_id = moyen.id and e.date_effet <= p_date
      order by e.date_effet desc, e.id limit 1;
    if not found then etat_etal := 'missing'; motif := 'calibration_missing';
    elsif exists (select 1 from public.etalonnage e where e.instrument_id = moyen.id and e.date_effet = etal.date_effet and e.id <> etal.id)
      then etat_etal := 'missing'; motif := 'calibration_ambiguous';
    elsif etal.enregistre_le is null or etal.enregistre_le > p_date then etat_etal := 'missing'; motif := 'calibration_timestamp';
    elsif etal.decision <> 'accepte' then etat_etal := 'rejected'; motif := 'calibration_rejected';
    elsif etal.echeance <= p_date then etat_etal := 'expired'; motif := 'calibration_expired';
    else etat_etal := 'qualified'; end if;
  else etat_etal := 'not_applicable';
  end if;

  if moyen.msa_applicable then
    select m.* into etude from public.etude_msa m
      join public.version_document v on v.id = m.version_id
      where m.instrument_id = moyen.id and m.projet_id = p_projet and m.revision_caracteristique_id = p_revision
        and m.methode = p_methode and m.date_effet <= p_date and v.statut in ('approuve','publie')
      order by m.date_effet desc, m.id limit 1;
    if not found then motif := coalesce(motif, 'study_missing');
    elsif exists (select 1 from public.etude_msa m join public.version_document v on v.id = m.version_id
      where m.instrument_id = moyen.id and m.projet_id = p_projet and m.revision_caracteristique_id = p_revision
        and m.methode = p_methode and m.date_effet = etude.date_effet and v.statut in ('approuve','publie') and m.id <> etude.id)
      then motif := coalesce(motif, 'study_ambiguous');
    elsif domaine.etude_id is distinct from etude.id then motif := coalesce(motif, 'study_outside_scope');
    elsif not exists (select 1 from public.approbation a where a.version_id = etude.version_id
      and a.etape = 'approbation' and a.decision = 'accepte' and a.date_decision <= p_date)
      then motif := coalesce(motif, 'study_timestamp');
    elsif etude.echeance <= p_date then etat_msa := 'expired'; motif := coalesce(motif, 'study_expired');
    else
      select * into signature from coreflow_private.msa_signature s where s.etude_id = etude.id and s.etape = 'approbation';
      select t.profil_id into profil from coreflow_private.msa_travail t where t.etude_id = etude.id;
      decision := coalesce(signature.decision_msa, etude.decision);
      if decision = 'refuse' then etat_msa := 'rejected'; motif := coalesce(motif, 'study_rejected');
      elsif profil is null then motif := coalesce(motif, 'profile_missing');
      elsif decision = 'conditionnel' then
        etat_msa := 'conditional';
        if not domaine.autorise_conditionnel or domaine.restrictions is distinct from signature.restrictions
        then motif := coalesce(motif, 'restrictions_unverified'); end if;
      elsif decision = 'accepte' then etat_msa := 'qualified';
      else motif := coalesce(motif, 'study_pending');
      end if;
    end if;
  else etat_msa := 'not_applicable';
  end if;
  etat := case
    when 'rejected' in (etat_msa, etat_etal) then 'rejected'
    when 'expired' in (etat_msa, etat_etal) then 'expired'
    when 'missing' in (etat_msa, etat_etal) then 'missing'
    when etat_msa = 'conditional' then 'conditional'
    when 'not_applicable' in (etat_msa, etat_etal) then 'not_applicable'
    else 'qualified' end;
  return jsonb_build_object('state', etat, 'allowed', motif is null, 'reason', motif,
    'msaState', etat_msa, 'calibrationState', etat_etal, 'instrumentId', moyen.id, 'method', p_methode,
    'revisionId', p_revision, 'msaId', etude.id, 'msaVersionId', etude.version_id, 'msaDue', etude.echeance,
    'calibrationId', etal.id, 'calibrationDue', etal.echeance, 'profileId', profil, 'scopeId', domaine.id,
    'restrictions', coalesce(signature.restrictions, domaine.restrictions), 'justification', domaine.justification,
    'checkedAt', p_date, 'qualificationVersion', 'm06.2-1',
    'validUntil', least(domaine.fin, etal.echeance, etude.echeance));
end $$;

create function public.msa_qualifier(p_site uuid, p_projet uuid, p_instrument uuid, p_revision uuid,
  p_methode text, p_date timestamptz, p_contexte text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  -- Information détaillée réservée aux lecteurs MSA. Plan/SPC appellent le résolveur depuis leurs transactions.
  if p_projet is null then raise exception 'msa_access' using errcode = '42501'; end if;
  perform coreflow_private.msa_contexte(p_site, p_projet, 'R');
  return coreflow_private.msa_qualification(p_site, p_projet, p_instrument, p_revision, p_methode, p_date, p_contexte);
end $$;

create function coreflow_private.msa_echeances(p_delai interval)
returns bigint language plpgsql security definer set search_path = '' as $$
declare ajoutes bigint;
begin
  if p_delai is null or p_delai < interval '0' then raise exception 'msa_input' using errcode = '22023'; end if;
  insert into public.outbox_evenement(type, objet_id, cle_idempotence, payload)
    select 'echeance_etalonnage', e.id, 'msa:etalonnage:' || e.id || ':' || phase.etat,
      jsonb_build_object('siteId', i.site_id, 'instrumentId', i.id, 'expiry', e.echeance, 'stage', phase.etat)
    from public.instrument i
    join lateral (select * from public.etalonnage e where e.instrument_id = i.id and e.date_effet <= now()
      order by e.date_effet desc, e.id limit 1) e on true
    cross join lateral (select case when e.echeance <= now() then 'expired' else 'upcoming' end as etat) phase
    where i.etalonnage_applicable and e.decision = 'accepte' and e.echeance <= now() + p_delai
      and not exists (select 1 from public.etalonnage autre where autre.instrument_id = e.instrument_id
        and autre.date_effet = e.date_effet and autre.id <> e.id)
    on conflict (cle_idempotence) do nothing;
  get diagnostics ajoutes = row_count;
  return ajoutes;
end $$;

create function public.msa_resultat_serveur(p_etude uuid, p_acteur uuid, p_etag integer, p_calcul jsonb, p_profil uuid default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare m public.etude_msa;
declare t coreflow_private.msa_travail;
declare profil coreflow_private.msa_profil;
declare resultat jsonb := p_calcul->'result';
declare synthese jsonb;
declare critere record;
declare valeur numeric;
declare verdict text := 'non_evalue';
begin
  select * into m from public.etude_msa where id = p_etude;
  if not found or not coreflow_private.autorise_acteur(p_acteur, (select entreprise_id from public.site where id = m.site_id),
      m.site_id, m.projet_id, 'msa', 'U') then raise exception 'msa_access' using errcode = '42501'; end if;
  perform 1 from public.version_document where id = m.version_id and statut = 'brouillon' for update;
  if not found then raise exception 'msa_workflow' using errcode = '23514'; end if;
  select * into t from coreflow_private.msa_travail where etude_id = p_etude and auteur_id = p_acteur for update;
  if not found or t.jeton is distinct from p_etag then raise exception 'msa_stale' using errcode = '40001'; end if;
  if p_calcul->>'method' is distinct from m.methode or nullif(p_calcul->>'engineVersion', '') is null
     or jsonb_typeof(resultat) is distinct from 'object' then raise exception 'msa_input' using errcode = '22023'; end if;

  select a into synthese from jsonb_array_elements(case when m.methode = 'kappa' then resultat->'agreement' else '[]' end) a
    where a->>'term' = 'reference' and a->>'operator' = '';
  if p_profil is not null then
    select * into profil from coreflow_private.msa_profil where id = p_profil and projet_id = m.projet_id and methode = m.methode
      and valide_le <= now() and coreflow_private.autorise_acteur(valide_par,
        (select entreprise_id from public.site where id = m.site_id), m.site_id, m.projet_id, 'msa', 'V');
    if not found then raise exception 'msa_profile' using errcode = '23514'; end if;
    verdict := 'conforme';
    for critere in select key, value from jsonb_each_text(profil.criteres) loop
      valeur := case critere.key
        when 'maxPercentRR' then (resultat->>'percentRR')::numeric
        when 'maxPercentTolerance' then (resultat->>'percentTolerance')::numeric
        when 'minNdc' then (resultat->>'ndc')::numeric
        when 'minReferenceAgreement' then case when (resultat->>'missingReferences')::integer = 0 then (synthese->>'percent')::numeric end
        when 'minReferenceKappa' then case when (resultat->>'missingReferences')::integer = 0 then (synthese->>'kappa')::numeric end
      end;
      if valeur is null or critere.value is null
         or (m.methode = 'kappa' and (resultat->>'missingReferences')::integer <> 0)
         or (m.methode <> 'kappa' and resultat->>'ndc' is null)
      then verdict := 'non_evalue'; exit; end if;
      if (critere.key like 'max%' and valeur > critere.value::numeric)
         or (critere.key like 'min%' and valeur < critere.value::numeric) then verdict := 'non_conforme'; end if;
    end loop;
  end if;
  update public.etude_msa set pourcentage_rr = (resultat->>'percentRR')::numeric, ndc = (resultat->>'ndc')::integer,
    kappa = (synthese->>'kappa')::numeric, accord = (synthese->>'percent')::numeric where id = p_etude;
  update coreflow_private.msa_travail set calcul = p_calcul, profil_id = p_profil, interpretation = verdict, jeton = jeton + 1
    where etude_id = p_etude returning jeton into p_etag;
  insert into public.audit_log(utilisateur_id, action, objet, apres)
    values (p_acteur, 'calcul_msa', p_etude::text, jsonb_build_object('etag', p_etag, 'engine', p_calcul->>'engineVersion', 'profile', p_profil));
  return p_etag;
end $$;

create function public.msa_lire(p_site uuid, p_projet uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform coreflow_private.msa_contexte(p_site, p_projet, 'R');
  return jsonb_build_object(
    'instruments', coalesce((select jsonb_agg(to_jsonb(i) order by i.code) from public.instrument i
      where i.site_id = p_site and (p_projet is null or coreflow_private.lit_site(p_site, 'msa') or exists (
        select 1 from public.etude_msa m join public.version_document v on v.id = m.version_id
        where m.instrument_id = i.id and m.projet_id = p_projet and (v.statut in ('approuve','publie') or exists (
          select 1 from coreflow_private.msa_travail t where t.etude_id = m.id and t.auteur_id = auth.uid())
          or coreflow_private.autorise((select entreprise_id from public.site where id = p_site), p_site, p_projet, 'msa', 'V'))
      ) or exists (select 1 from public.ligne_controle l where l.instrument_id = i.id and l.projet_id = p_projet
        and coreflow_private.lit_version(l.version_id)))), '[]'),
    'calibrations', coalesce((select jsonb_agg(to_jsonb(e) - 'certificat' order by e.date_effet desc, e.id) from public.etalonnage e
      join public.instrument i on i.id = e.instrument_id where i.site_id = p_site and coreflow_private.lit_site(p_site, 'msa')), '[]'),
    'revisions', coalesce((select jsonb_agg(to_jsonb(r) order by r.designation, r.numero desc)
      from public.revision_caracteristique r where r.projet_id = p_projet and r.statut in ('approuve','publie')), '[]'),
    'profiles', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'reference', f.reference,
      'revision', f.revision, 'method', f.methode, 'criteria', f.criteres) order by f.reference, f.revision desc)
      from coreflow_private.msa_profil f where f.projet_id = p_projet and f.valide_le <= now()), '[]'),
    'qualifications', coalesce((select jsonb_agg(q.proof || jsonb_build_object('instrumentId', d.instrument_id,
      'revisionId', d.revision_id, 'method', d.methode, 'context', d.contexte) order by d.instrument_id, d.revision_id, d.methode, d.contexte)
      from (select distinct instrument_id, revision_id, methode, contexte from coreflow_private.msa_domaine
        where projet_id = p_projet and debut <= now() and fin > now() and valide_le <= now()) d
      cross join lateral (select coreflow_private.msa_qualification(p_site, p_projet, d.instrument_id, d.revision_id,
        d.methode, now(), d.contexte) as proof) q), '[]'),
    'studies', coalesce((select jsonb_agg(to_jsonb(m) || jsonb_build_object('title', d.libelle,
      'status', v.statut, 'number', v.numero, 'author', t.auteur_id, 'etag', t.jeton,
      'calculation', t.calcul, 'interpretation', t.interpretation, 'profile', t.profil_id,
      'decision', coalesce(s.decision_msa, m.decision), 'restrictions', coalesce(s.restrictions, m.restrictions),
      'decisions', coalesce((select jsonb_agg(to_jsonb(a) - 'signature' order by a.date_decision)
        from public.approbation a where a.version_id = v.id), '[]'),
      'measurements', coalesce((select jsonb_agg(jsonb_build_object('part', x.piece, 'operator', x.operateur_id,
        'trial', x.repetition, 'value', coalesce(to_jsonb(x.valeur), to_jsonb(x.resultat)), 'reference', x.reference)
        order by x.piece, x.operateur_id, x.repetition) from public.mesure_msa x where x.msa_id = m.id), '[]'))
      order by m.date_effet desc, m.id)
      from public.etude_msa m join public.version_document v on v.id = m.version_id
      join public.document d on d.id = v.document_id left join coreflow_private.msa_travail t on t.etude_id = m.id
      left join coreflow_private.msa_signature s on s.etude_id = m.id and s.etape = 'approbation'
        and v.statut in ('approuve','publie')
      where m.projet_id = p_projet and (v.statut in ('approuve','publie') or t.auteur_id = auth.uid()
        or coreflow_private.autorise((select entreprise_id from public.site where id = p_site), p_site, p_projet, 'msa', 'V'))), '[]'),
    'operators', coalesce((select jsonb_agg(to_jsonb(o) order by o.nom) from (
      select distinct u.id, u.nom from public.affectation a join public.utilisateur u on u.id = a.utilisateur_id
      where a.site_id = p_site and p_projet is not null and (a.projet_id is null or a.projet_id = p_projet)
        and coreflow_private.membre_actif(a.entreprise_id, u.id)
        and coreflow_private.autorise(a.entreprise_id, p_site, p_projet, 'msa', 'U')
    ) o), '[]')
  );
end $$;

revoke all on function coreflow_private.msa_contexte(uuid,uuid,text),
  coreflow_private.msa_version_visible(uuid), coreflow_private.msa_verifier_configuration(),
  coreflow_private.msa_peut_deposer(text), coreflow_private.msa_qualification(uuid,uuid,uuid,uuid,text,timestamptz,text),
  coreflow_private.msa_echeances(interval) from public, anon, authenticated, service_role;
grant execute on function coreflow_private.msa_peut_deposer(text), coreflow_private.msa_version_visible(uuid) to authenticated;
grant execute on function coreflow_private.msa_echeances(interval) to service_role;

revoke all on function public.msa_lire(uuid,uuid), public.msa_instrument(uuid,jsonb,uuid),
  public.msa_reserver_certificat(uuid,uuid), public.msa_enregistrer_etalonnage(uuid,timestamptz,timestamptz,text),
  public.msa_creer(uuid,uuid,jsonb), public.msa_action(uuid,integer,text,jsonb),
  public.msa_reviser(uuid,timestamptz,timestamptz,text), public.msa_entree_calcul(uuid),
  public.msa_qualifier(uuid,uuid,uuid,uuid,text,timestamptz,text),
  public.msa_resultat_serveur(uuid,uuid,integer,jsonb,uuid) from public, anon, authenticated, service_role;
grant execute on function public.msa_lire(uuid,uuid), public.msa_instrument(uuid,jsonb,uuid),
  public.msa_reserver_certificat(uuid,uuid), public.msa_enregistrer_etalonnage(uuid,timestamptz,timestamptz,text),
  public.msa_creer(uuid,uuid,jsonb), public.msa_action(uuid,integer,text,jsonb),
  public.msa_reviser(uuid,timestamptz,timestamptz,text), public.msa_entree_calcul(uuid),
  public.msa_qualifier(uuid,uuid,uuid,uuid,text,timestamptz,text) to authenticated;
grant execute on function public.msa_resultat_serveur(uuid,uuid,integer,jsonb,uuid) to service_role;
notify pgrst, 'reload schema';
commit;
