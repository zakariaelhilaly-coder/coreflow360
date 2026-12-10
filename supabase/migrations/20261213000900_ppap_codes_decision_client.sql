-- Le mandat et le canal officiel restent à valider. Le déclencheur de refus reste actif.
alter table coreflow_private.ppap_decision_client
  add constraint ppap_decision_client_code_valide
    check (decision in ('approved', 'interim_approval', 'rejected')),
  add constraint ppap_decision_client_rejet_motive
    check (decision <> 'rejected' or coalesce(motif, '') ~ '[^[:space:]]');
