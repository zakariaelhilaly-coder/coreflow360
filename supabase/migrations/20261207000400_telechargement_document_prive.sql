-- L'ancienne route authentifiée est fermée. Les contraintes RLS métier restent en vigueur.
drop policy coreflow_lecture_privee on storage.objects;

insert into storage.buckets (id, name, public)
values ('coreflow-documents-prives', 'coreflow-documents-prives', false);

create policy coreflow_interdit_lecture_directe
on storage.objects as restrictive for select to anon, authenticated
using (bucket_id not in ('coreflow-prive', 'coreflow-documents-prives'));

create function coreflow_private.session_document_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.sessions s
    join public.utilisateur u on u.id = s.user_id
    where s.user_id = auth.uid()
      and s.id::text = auth.jwt()->>'session_id'
      and (s.not_after is null or s.not_after > now())
      and u.statut = 'actif'
  );
$$;
revoke all on function coreflow_private.session_document_active() from public, anon, authenticated;
grant execute on function coreflow_private.session_document_active() to authenticated;

-- SECURITY INVOKER applique les politiques métier avec le JWT du demandeur.
create function public.autoriser_telechargement(categorie text, objet uuid) returns text
language plpgsql stable security invoker set search_path = '' as $$
declare chemin text;
begin
  if not coreflow_private.session_document_active() then return null; end if;

  case categorie
    when 'version' then
      select v.fichier into chemin from public.version_document v
      where v.id = objet and split_part(v.fichier,'/',1) = v.projet_id::text
        and split_part(v.fichier,'/',2) = v.id::text;
    when 'piece' then
      select p.chemin_prive into chemin from public.piece_jointe p
      join public.non_conformite n on n.id = p.non_conformite_id
      where p.id = objet and split_part(p.chemin_prive,'/',1) = 'pieces'
        and split_part(p.chemin_prive,'/',2) = n.projet_id::text
        and split_part(p.chemin_prive,'/',3) = p.id::text;
    when 'certificat' then
      select e.certificat into chemin from public.etalonnage e
      join public.instrument i on i.id = e.instrument_id
      where e.id = objet and split_part(e.certificat,'/',1) = 'certificats'
        and split_part(e.certificat,'/',2) = i.site_id::text
        and split_part(e.certificat,'/',3) = e.id::text;
    else return null;
  end case;
  return chemin;
end $$;
revoke all on function public.autoriser_telechargement(text, uuid) from public, anon, authenticated;
grant execute on function public.autoriser_telechargement(text, uuid) to authenticated;
