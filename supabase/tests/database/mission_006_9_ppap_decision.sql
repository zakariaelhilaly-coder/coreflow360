begin;

-- Copie des contraintes uniquement. La vraie table reste fermée pendant toute la recette.
create temp table decision_candidate (like coreflow_private.ppap_decision_client including constraints including defaults);
insert into decision_candidate (partage_id, version_id, projet_id, acteur_id, decision, motif)
select gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), decision, motif
from (values ('approved', null), ('interim_approval', null), ('rejected', 'Écart dimensionnel')) d(decision, motif);

do $$
declare
  candidat record;
  contrainte text;
begin
  for candidat in select * from (values ('pending', 'motif', 'ppap_decision_client_code_valide'),
    ('rejected', null, 'ppap_decision_client_rejet_motive'),
    ('rejected', E' \t', 'ppap_decision_client_rejet_motive')) d(decision, motif, attendue)
  loop
    begin
      insert into decision_candidate (partage_id, version_id, projet_id, acteur_id, decision, motif)
      values (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), candidat.decision, candidat.motif);
      raise exception 'Décision invalide acceptée';
    exception when check_violation then
      get stacked diagnostics contrainte = constraint_name;
      if contrainte <> candidat.attendue then raise; end if;
    end;
  end loop;

  begin
    insert into coreflow_private.ppap_decision_client (partage_id, version_id, projet_id, acteur_id, decision)
    values (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'approved');
    raise exception 'Décision officielle acceptée';
  exception when check_violation then
    if sqlerrm <> 'ppap_client_mandate_pending' then raise; end if;
  end;
end $$;

rollback;
