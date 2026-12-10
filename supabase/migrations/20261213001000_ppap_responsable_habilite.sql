begin;

-- Provisionnement réservé au canal de gouvernance à valider. Aucun droit applicatif d'émission.
create table coreflow_private.ppap_habilitation_responsable (
  dossier_id uuid primary key references public.dossier_ppap,
  projet_id uuid not null references public.projet,
  chef_id uuid not null references public.utilisateur,
  processus_id uuid not null,
  profil_id uuid,
  type_plan text not null default 'production' check (type_plan in ('production','prototype','pre_lancement','safe_launch')),
  exigence_client text,
  foreign key (processus_id, projet_id) references public.processus (id, projet_id),
  foreign key (profil_id, projet_id) references coreflow_private.ppap_profil_client (id, projet_id),
  check (type_plan = 'production' or (profil_id is not null and nullif(btrim(exigence_client),'') is not null))
);
alter table coreflow_private.ppap_habilitation_responsable enable row level security;
revoke all on coreflow_private.ppap_habilitation_responsable from public,anon,authenticated,service_role;
create trigger audit_ppap_habilitation_responsable after insert or update or delete on coreflow_private.ppap_habilitation_responsable
for each row execute function coreflow_private.journaliser();

create function public.ppap_responsable_modifier(p_dossier uuid, p_responsable uuid, p_motif text) returns void
language plpgsql security definer set search_path='' as $$
declare
  projet public.projet;
  habilitation coreflow_private.ppap_habilitation_responsable;
  mandat coreflow_private.ppap_mandat_plan;
  action text;
begin
  select p.* into projet from public.dossier_ppap d join public.projet p on p.id=d.projet_id where d.id=p_dossier;
  perform coreflow_private.ppap_projet_autorise(projet.id,'R');
  select h.* into habilitation from coreflow_private.ppap_habilitation_responsable h
    join public.affectation a on a.utilisateur_id=h.chef_id and a.projet_id=h.projet_id
      and a.site_id=projet.site_id and a.entreprise_id=projet.entreprise_id and a.role_id='chef'
    where h.dossier_id=p_dossier and h.projet_id=projet.id and h.chef_id=auth.uid()
    for share of h,a;
  if not found then raise exception 'ppap_responsable_habilitation' using errcode='42501'; end if;
  if coalesce(p_motif,'') !~ '[^[:space:]]' or length(p_motif)>1000 then
    raise exception 'ppap_responsable_motif' using errcode='23514';
  end if;
  if p_responsable is not null and (p_responsable=auth.uid() or not coreflow_private.autorise_acteur(
      p_responsable,projet.entreprise_id,projet.site_id,projet.id,'ppap','U')) then
    raise exception 'ppap_responsable_cible' using errcode='42501';
  end if;

  -- Sérialise les changements d'un même dossier, y compris sa première désignation.
  perform 1 from public.dossier_ppap where id=p_dossier for update;
  select * into mandat from coreflow_private.ppap_mandat_plan where dossier_id=p_dossier for update;
  if p_responsable is null then
    delete from coreflow_private.ppap_mandat_plan where dossier_id=p_dossier;
    action := 'ppap.responsable_revoque';
  else
    if mandat.dossier_id is not null and (mandat.processus_id,mandat.profil_id,mandat.type_plan,mandat.exigence_client)
      is distinct from (habilitation.processus_id,habilitation.profil_id,habilitation.type_plan,habilitation.exigence_client) then
      raise exception 'ppap_responsable_contexte' using errcode='23514';
    end if;
    insert into coreflow_private.ppap_mandat_plan (dossier_id,responsable_id,processus_id,profil_id,type_plan,exigence_client)
    values (p_dossier,p_responsable,habilitation.processus_id,habilitation.profil_id,habilitation.type_plan,habilitation.exigence_client)
    on conflict (dossier_id) do update set responsable_id=excluded.responsable_id
    where ppap_mandat_plan.responsable_id is distinct from excluded.responsable_id;
    action := 'ppap.responsable_designe';
  end if;
  if found then
    insert into public.audit_log (utilisateur_id,action,objet,motif,avant,apres)
    values (auth.uid(),action,p_dossier::text,btrim(p_motif),
      jsonb_build_object('projet',projet.id,'responsable',mandat.responsable_id),
      jsonb_build_object('projet',projet.id,'responsable',p_responsable));
  end if;
end $$;

revoke all on function public.ppap_responsable_modifier(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.ppap_responsable_modifier(uuid,uuid,text) to authenticated;
commit;
