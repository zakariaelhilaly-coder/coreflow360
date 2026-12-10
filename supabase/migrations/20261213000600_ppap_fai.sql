-- M06.5A · PPAP-04. Support de préparation, sans certification EN9102.
begin;

create table coreflow_private.ppap_fai (
  version_id uuid primary key,
  projet_id uuid not null,
  revision integer not null check (revision > 0),
  identification jsonb not null,
  donnees jsonb not null,
  foreign key (version_id,projet_id) references public.version_document(id,projet_id)
);
create table coreflow_private.ppap_fai_demande (
  acteur uuid not null references public.utilisateur,
  demande uuid not null,
  version_id uuid not null references coreflow_private.ppap_fai,
  revision integer not null,
  donnees jsonb not null,
  primary key (acteur,demande)
);
alter table coreflow_private.ppap_fai enable row level security;
alter table coreflow_private.ppap_fai_demande enable row level security;
revoke all on coreflow_private.ppap_fai,coreflow_private.ppap_fai_demande from public,anon,authenticated,service_role;

create function coreflow_private.ppap_figer_fai() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then raise exception 'ppap_fai_immutable' using errcode = '23514'; end if;
  if tg_op = 'UPDATE' and (old.version_id,old.projet_id) is distinct from (new.version_id,new.projet_id) then
    raise exception 'ppap_fai_immutable' using errcode = '23514';
  end if;
  perform 1 from public.version_document where id = new.version_id and statut = 'brouillon' for update;
  if not found then raise exception 'ppap_fai_immutable' using errcode = '23514'; end if;
  return new;
end $$;
create trigger ppap_figer_fai before insert or update or delete on coreflow_private.ppap_fai
for each row execute function coreflow_private.ppap_figer_fai();

create function coreflow_private.ppap_fai_champs(p_valeurs jsonb,p_autorises text[],p_requis text[]) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(p_valeurs) is distinct from 'object' or p_valeurs-p_autorises <> '{}'::jsonb then
    raise exception 'ppap_fai_invalid' using errcode = '23514';
  end if;
  if exists (select 1 from jsonb_each(p_valeurs) f where jsonb_typeof(f.value) <> 'string' or length(f.value#>>'{}') > 4000)
    or exists (select 1 from unnest(p_requis) k where coalesce(p_valeurs->>k,'') !~ '[^[:space:]]') then
    raise exception 'ppap_fai_invalid' using errcode = '23514';
  end if;
end $$;

create function coreflow_private.ppap_fai_valider(p_donnees jsonb,p_avant jsonb,p_cible public.version_document) returns void
language plpgsql stable set search_path = '' as $$
declare
  ligne jsonb;
  ancienne jsonb;
  cle text;
  preuve uuid;
  car uuid;
  rev uuid;
  communs text[] := array['ppapFaiSpecification','ppapFaiMeasured','ppapFaiUnit','ppapFaiInstrument','ppapFaiDeviation','ppapFaiProofReference'];
begin
  if jsonb_typeof(p_donnees) is distinct from 'object' or p_donnees-array['form1','form2','form3'] <> '{}'::jsonb
    or jsonb_typeof(p_donnees->'form2') is distinct from 'array' or jsonb_typeof(p_donnees->'form3') is distinct from 'array' then
    raise exception 'ppap_fai_invalid' using errcode = '23514';
  end if;
  perform coreflow_private.ppap_fai_champs(p_donnees->'form1',
    array['ppapDesignRevision','ppapFaiReport','ppapFaiEdition','ppapSupplier','ppapManufacturingSite',
      'ppapFaiResponsibility','ppapFaiAssembly','ppapFaiScope'],array['ppapFaiReport','ppapSupplier','ppapFaiResponsibility']);
  if jsonb_array_length(p_donnees->'form2') > 250 or jsonb_array_length(p_donnees->'form3') > 250
    or exists (select 1 from jsonb_array_elements((p_donnees->'form2')||(p_donnees->'form3')) x
      group by lower(x->>'id') having count(*) > 1) then raise exception 'ppap_fai_invalid' using errcode = '23514'; end if;

  foreach cle in array array['form2','form3'] loop
    for ligne in select value from jsonb_array_elements(p_donnees->cle) loop
      if jsonb_typeof(ligne) is distinct from 'object'
        or ligne-array['id','values','preuve','caracteristique','revision_caracteristique'] <> '{}'::jsonb
        or jsonb_typeof(ligne->'id') is distinct from 'string'
        or coalesce(ligne->>'id','') !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
        or exists (select 1 from jsonb_each(ligne) x where x.key in ('preuve','caracteristique','revision_caracteristique')
          and jsonb_typeof(x.value) <> 'null' and (
            jsonb_typeof(x.value) <> 'string' or not pg_input_is_valid(x.value#>>'{}','uuid')
          )) then raise exception 'ppap_fai_invalid' using errcode = '23514'; end if;
      select x into ancienne from jsonb_array_elements(coalesce(p_avant->cle,'[]'::jsonb)) x where x->>'id'=ligne->>'id';
      if cle = 'form2' then
        perform coreflow_private.ppap_fai_champs(ligne->'values',communs||array['category','ppapFaiItem'],array['category','ppapFaiItem']);
        if (ligne#>>'{values,category}') not in ('ppapFaiMaterial','ppapFaiSpecialProcess','ppapFaiFunctionalTest')
          or ligne->>'caracteristique' is not null or ligne->>'revision_caracteristique' is not null then
          raise exception 'ppap_fai_invalid' using errcode = '23514';
        end if;
      else
        perform coreflow_private.ppap_fai_champs(ligne->'values',communs||array['ppapFaiCharacteristic','ppapFaiTolerance'],
          array['ppapFaiCharacteristic','ppapFaiSpecification']);
        car := (ligne->>'caracteristique')::uuid;
        rev := (ligne->>'revision_caracteristique')::uuid;
        if (car is null) <> (rev is null) then raise exception 'ppap_fai_characteristic' using errcode = '23514'; end if;
        if car is not null and (car,rev) is distinct from ((ancienne->>'caracteristique')::uuid,(ancienne->>'revision_caracteristique')::uuid)
          and (not coreflow_private.lit_projet(p_cible.projet_id,'apqp') or not exists (
            select 1 from public.revision_caracteristique r where r.id=rev and r.caracteristique_id=car
              and r.projet_id=p_cible.projet_id and r.statut in ('approuve','publie')
          )) then raise exception 'ppap_fai_characteristic' using errcode = '23514'; end if;
      end if;
      preuve := (ligne->>'preuve')::uuid;
      if preuve is not null and preuve is distinct from (ancienne->>'preuve')::uuid and not exists (
        select 1 from public.version_document v where v.id=preuve and v.projet_id=p_cible.projet_id
          and v.document_id<>p_cible.document_id and v.statut in ('approuve','publie') and coreflow_private.lit_version(v.id)
      ) then raise exception 'ppap_fai_proof' using errcode = '42501'; end if;
    end loop;
  end loop;
end $$;

create function public.ppap_fai_lire(p_version uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  cible public.version_document := coreflow_private.ppap_psw_cible(p_version,'R');
  fiche coreflow_private.ppap_fai;
  projet public.projet;
begin
  select * into fiche from coreflow_private.ppap_fai where version_id=p_version;
  select * into projet from public.projet where id=cible.projet_id;
  return jsonb_build_object('version',p_version,'numero',cible.numero,'statut',cible.statut,'revision',coalesce(fiche.revision,0),
    'identification',coalesce(fiche.identification,coreflow_private.ppap_psw_identification(p_version)),
    'donnees',fiche.donnees,'editable',cible.statut='brouillon'
      and coreflow_private.autorise(projet.entreprise_id,projet.site_id,projet.id,'ppap','U')
      and not exists (select 1 from public.version_document v where v.document_id=cible.document_id and v.numero>cible.numero));
end $$;

create function public.ppap_fai_enregistrer(p_version uuid,p_revision integer,p_demande uuid,p_donnees jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  cible public.version_document := coreflow_private.ppap_psw_cible(p_version,'U');
  ancienne coreflow_private.ppap_fai;
  reception coreflow_private.ppap_fai_demande;
  identification jsonb := coreflow_private.ppap_psw_identification(p_version);
begin
  if p_demande is null or p_revision is null or p_revision < 0 or p_donnees is null
    or pg_column_size(p_donnees) > 1048576 then raise exception 'ppap_fai_invalid' using errcode = '23514'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||':'||p_demande::text,26065));
  select * into reception from coreflow_private.ppap_fai_demande d where d.acteur=auth.uid() and d.demande=p_demande;
  if found then
    if (reception.version_id,reception.revision,reception.donnees) is distinct from (p_version,p_revision,p_donnees) then
      raise exception 'ppap_fai_conflict' using errcode = '40001';
    end if;
    return public.ppap_fai_lire(p_version);
  end if;
  if cible.statut <> 'brouillon' then raise exception 'ppap_fai_immutable' using errcode = '23514'; end if;
  select * into ancienne from coreflow_private.ppap_fai where version_id=p_version;
  if p_revision is distinct from coalesce(ancienne.revision,0) then raise exception 'ppap_fai_conflict' using errcode = '40001'; end if;
  if identification is null then raise exception 'ppap_fai_invalid' using errcode = '23514'; end if;
  perform coreflow_private.ppap_fai_valider(p_donnees,ancienne.donnees,cible);
  if (ancienne.donnees,ancienne.identification) is distinct from (p_donnees,identification) then
    insert into coreflow_private.ppap_fai(version_id,projet_id,revision,identification,donnees)
      values (p_version,cible.projet_id,p_revision+1,identification,p_donnees)
      on conflict (version_id) do update set revision=excluded.revision,identification=excluded.identification,donnees=excluded.donnees;
    insert into public.audit_log(utilisateur_id,action,objet,avant,apres)
      values (auth.uid(),'ppap.fai_enregistre',p_version::text,
        jsonb_build_object('revision',ancienne.revision,'donnees',ancienne.donnees,'identification',ancienne.identification),
        jsonb_build_object('revision',p_revision+1,'donnees',p_donnees,'identification',identification));
  end if;
  insert into coreflow_private.ppap_fai_demande(acteur,demande,version_id,revision,donnees)
    values (auth.uid(),p_demande,p_version,p_revision,p_donnees);
  return public.ppap_fai_lire(p_version);
end $$;

revoke all on function coreflow_private.ppap_figer_fai(),coreflow_private.ppap_fai_champs(jsonb,text[],text[]),
  coreflow_private.ppap_fai_valider(jsonb,jsonb,public.version_document),public.ppap_fai_lire(uuid),
  public.ppap_fai_enregistrer(uuid,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ppap_fai_lire(uuid),public.ppap_fai_enregistrer(uuid,integer,uuid,jsonb) to authenticated;

commit;
