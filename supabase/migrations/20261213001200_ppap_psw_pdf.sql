begin;

create table coreflow_private.ppap_psw_pdf (
  version_id uuid primary key references coreflow_private.ppap_psw,
  contenu bytea not null check (octet_length(contenu) between 16 and 5242880),
  sha256 text generated always as (encode(sha256(contenu),'hex')) stored,
  deposant uuid not null references public.utilisateur,
  depose_le timestamptz not null default now(),
  verificateur uuid references public.utilisateur,
  verifie_le timestamptz,
  attestation text,
  check (verificateur is null or verificateur <> deposant)
);
alter table coreflow_private.ppap_psw_pdf enable row level security;
revoke all on coreflow_private.ppap_psw_pdf from public,anon,authenticated,service_role;

create function public.ppap_psw_pdf_deposer(p_version uuid,p_pdf text) returns text
language plpgsql security definer set search_path='' as $$
declare
  cible public.version_document;
  pdf bytea;
  empreinte text;
begin
  cible := coreflow_private.ppap_psw_cible(p_version,'U');
  if cible.statut <> 'approuve' or p_pdf is null or length(p_pdf) > 6990508 then
    raise exception 'ppap_psw_pdf_invalid' using errcode='23514';
  end if;
  pdf := decode(p_pdf,'base64');
  if substring(pdf from 1 for 5) <> convert_to('%PDF-','UTF8') then
    raise exception 'ppap_psw_pdf_invalid' using errcode='23514';
  end if;
  insert into coreflow_private.ppap_psw_pdf(version_id,contenu,deposant)
    values (p_version,pdf,auth.uid()) returning sha256 into empreinte;
  insert into public.audit_log(utilisateur_id,action,objet,apres)
    values (auth.uid(),'ppap.psw_pdf_depose',p_version::text,jsonb_build_object('sha256',empreinte));
  return empreinte;
end $$;

create function public.ppap_psw_pdf_lire(p_version uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare resultat jsonb;
begin
  perform coreflow_private.ppap_partage_projet(p_version,'R');
  select jsonb_build_object('pdf',encode(pdf.contenu,'base64'),'sha256',pdf.sha256,
    'verifie_le',pdf.verifie_le,'verificateur',pdf.verificateur) into resultat
    from coreflow_private.ppap_psw_pdf pdf where version_id=p_version;
  return resultat;
end $$;

create function public.ppap_psw_pdf_verifier(p_version uuid,p_sha256 text,p_attestation text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform coreflow_private.ppap_partage_projet(p_version,'V');
  perform coreflow_private.ppap_psw_cible(p_version,'V');
  if coalesce(p_attestation,'') !~ '[^[:space:]]' or length(p_attestation)>1000 then
    raise exception 'ppap_psw_pdf_attestation' using errcode='23514';
  end if;
  update coreflow_private.ppap_psw_pdf set verificateur=auth.uid(),verifie_le=now(),attestation=btrim(p_attestation)
    where version_id=p_version and sha256=p_sha256 and verifie_le is null and deposant<>auth.uid();
  if not found then raise exception 'ppap_psw_pdf_verification' using errcode='23514'; end if;
  insert into public.audit_log(utilisateur_id,action,objet,motif,apres)
    values (auth.uid(),'ppap.psw_pdf_verifie',p_version::text,btrim(p_attestation),jsonb_build_object('sha256',p_sha256));
end $$;

revoke all on function public.ppap_psw_pdf_deposer(uuid,text),public.ppap_psw_pdf_lire(uuid),
  public.ppap_psw_pdf_verifier(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.ppap_psw_pdf_deposer(uuid,text),public.ppap_psw_pdf_lire(uuid),
  public.ppap_psw_pdf_verifier(uuid,text,text) to authenticated;
commit;
