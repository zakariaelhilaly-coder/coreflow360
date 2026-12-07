-- Données fictives. Exécuter sur une base locale neuve, après les migrations.
begin;
do $$
declare
  ent uuid := md5('demo:entreprise-a')::uuid;
  ext uuid := md5('demo:entreprise-b')::uuid;
  site_a uuid := md5('demo:site-a')::uuid;
  site_b uuid := md5('demo:site-b')::uuid;
  produit_a uuid := md5('demo:produit-a')::uuid;
  produit_b uuid := md5('demo:produit-b')::uuid;
  projet_a uuid := md5('demo:projet-a')::uuid;
  projet_b uuid := md5('demo:projet-b')::uuid;
  projet_c uuid := md5('demo:projet-c')::uuid;
  quali uuid := md5('demo:qualite-a')::uuid;
  verif uuid := md5('demo:verification-a')::uuid;
  oper uuid := md5('demo:operateur-a')::uuid;
  admin uuid := md5('demo:admin-a')::uuid;
  auditeur uuid := md5('demo:auditeur-a')::uuid;
  suspendu uuid := md5('demo:suspendu-a')::uuid;
  atelier uuid := md5('demo:atelier-a')::uuid;
  tiers uuid := md5('demo:qualite-b')::uuid;
  car uuid := md5('demo:caracteristique')::uuid;
  rev uuid := md5('demo:revision')::uuid;
  processus uuid := md5('demo:processus')::uuid;
  op uuid := md5('demo:operation')::uuid;
  poste uuid := md5('demo:poste')::uuid;
  ofab uuid := md5('demo:of')::uuid;
  moyen uuid := md5('demo:instrument')::uuid;
  etal uuid := md5('demo:etalonnage')::uuid;
  grille uuid := md5('demo:grille')::uuid;
  doc uuid;
  ver uuid;
  domaine text;
  structure uuid;
  fonction uuid;
  mode_id uuid;
  effet_id uuid;
  cause_id uuid;
  risque uuid := md5('demo:risque')::uuid;
  controle uuid := md5('demo:controle')::uuid;
  ligne uuid := md5('demo:ligne')::uuid;
  msa uuid := md5('demo:msa')::uuid;
  suivi uuid := md5('demo:suivi')::uuid;
  config uuid := md5('demo:config')::uuid;
  groupe uuid := md5('demo:groupe')::uuid;
  sync uuid := md5('demo:sync')::uuid;
  signal uuid := md5('demo:alerte')::uuid;
  routage uuid := md5('demo:routage')::uuid;
  mesure_date timestamptz := now() - interval '1 hour';
  i integer;
begin
  insert into auth.users (id,email) values
    (quali,'qualite-a@example.invalid'), (verif,'verification-a@example.invalid'),
    (oper,'operateur-a@example.invalid'), (admin,'admin-a@example.invalid'),
    (auditeur,'auditeur-a@example.invalid'), (suspendu,'suspendu-a@example.invalid'),
    (atelier,'atelier-a@example.invalid'), (tiers,'qualite-b@example.invalid');
  insert into public.utilisateur (id,nom,email)
    select id, split_part(email,'@',1), email from auth.users
    where id = any (array[quali,verif,oper,admin,auditeur,suspendu,atelier,tiers]);
  insert into public.entreprise (id,nom) values (ent,'Atelier Atlas Démo'),(ext,'Mécanique Rif Démo');
  insert into public.site (id,entreprise_id,code,nom)
    values (site_a,ent,'ATL','Atelier Atlas'),(site_b,ext,'RIF','Atelier Rif');
  insert into public.membre_entreprise (utilisateur_id,entreprise_id,type_membre,statut)
    select u, ent, case when u = auditeur then 'externe' else 'interne' end, 'actif'
    from unnest(array[quali,verif,oper,admin,auditeur,suspendu,atelier]) u
    union all select tiers,ext,'interne','actif';
  insert into public.produit (id,entreprise_id,reference,designation)
    values (produit_a,ent,'AX-01','Axe de guidage'),(produit_b,ext,'RG-02','Bride témoin');
  insert into public.projet (id,entreprise_id,site_id,produit_id,client,statut)
    values (projet_a,ent,site_a,produit_a,'Client Démo A','actif'),
      (projet_b,ext,site_b,produit_b,'Client Démo B','actif'),
      (projet_c,ent,site_a,produit_a,'Projet voisin du même site','actif');
  insert into public.affectation (utilisateur_id,entreprise_id,site_id,projet_id,role_id)
    values (quali,ent,site_a,projet_a,'qualite'), (verif,ent,site_a,projet_a,'qualite'),
      (oper,ent,site_a,projet_a,'operateur'), (admin,ent,site_a,null,'admin'),
      (suspendu,ent,site_a,projet_a,'operateur'), (atelier,ent,site_a,projet_a,'atelier'),
      (tiers,ext,site_b,projet_b,'qualite');
  update public.membre_entreprise set statut='suspendu' where utilisateur_id=suspendu;

  insert into public.phase (projet_id,numero,libelle,statut)
    select projet_a,n,noms[n],'planifie' from generate_series(1,5) n
    cross join (select array['Planification','Conception produit','Conception processus','Validation','Suivi et amélioration'] noms) x;
  insert into public.caracteristique (id,projet_id,reference) values (car,projet_a,'CC-01');
  insert into public.revision_caracteristique
    (id,caracteristique_id,projet_id,numero,designation,categorie,nominal,lsl,usl,unite,type,statut)
    values (rev,car,projet_a,1,'Diamètre de l’axe','CC',12,11.95,12.05,'mm','variable','approuve');
  insert into public.processus (id,projet_id,libelle) values (processus,projet_a,'Tournage');
  insert into public.operation (id,processus_id,projet_id,ordre,libelle,type_symbole)
    values (op,processus,projet_a,1,'Contrôle diamètre','controle');
  insert into public.poste (id,site_id,code,qr,statut) values (poste,site_a,'TOUR-1','DEMO-TOUR-1','actif');
  insert into public.ordre_fabrication (id,projet_id,code,lot,statut)
    values (ofab,projet_a,'OF-DEMO-01','LOT-DEMO-01','ouvert');
  insert into public.instrument (id,site_id,code,type,resolution) values (moyen,site_a,'MIC-01','micrometre',0.001);
  insert into public.etalonnage (id,instrument_id,date_effet,echeance,certificat,decision)
    values (etal,moyen,now()-interval '30 days',now()+interval '180 days',
      'certificats/' || site_a || '/' || etal || '/certificat.pdf','accepte');
  insert into public.grille_cotation (id,entreprise_id,client,type,version,contenu)
    values (grille,ent,'Client Démo A','demo',1,'{"source":"fictive"}');

  foreach domaine in array array['amdec','msa','plan','ppap'] loop
    doc := md5('demo:doc-' || domaine)::uuid;
    ver := md5('demo:version-' || domaine)::uuid;
    insert into public.document (id,projet_id,type,libelle) values (doc,projet_a,domaine,'Démo ' || domaine);
    insert into public.version_document (id,document_id,projet_id,numero) values (ver,doc,projet_a,1);
    case domaine
      when 'amdec' then
        insert into public.etude_amdec (projet_id,entreprise_id,document_id,type) values (projet_a,ent,doc,'PFMEA');
        insert into public.structure_amdec (version_id,projet_id,operation_id,element_4m,libelle)
          values (ver,projet_a,op,'machine','Tournage') returning id into structure;
        insert into public.fonction (version_id,projet_id,structure_id,libelle,exigence)
          values (ver,projet_a,structure,'Usiner','Diamètre dans les tolérances') returning id into fonction;
        insert into public.mode_defaillance (version_id,projet_id,entreprise_id,fonction_id,description)
          values (ver,projet_a,ent,fonction,'Diamètre trop grand') returning id into mode_id;
        insert into public.effet (version_id,projet_id,entreprise_id,fonction_id,description)
          values (ver,projet_a,ent,fonction,'Montage impossible') returning id into effet_id;
        insert into public.cause (version_id,projet_id,entreprise_id,fonction_id,description)
          values (ver,projet_a,ent,fonction,'Usure outil') returning id into cause_id;
        insert into public.risque (id,version_id,projet_id,entreprise_id,mode_id,effet_id,cause_id,s,o,d,ap,grille_version_id)
          values (risque,ver,projet_a,ent,mode_id,effet_id,cause_id,7,3,3,'M',grille);
        insert into public.risque_caracteristique values (risque,rev,projet_a);
        insert into public.controle_amdec (id,risque_id,projet_id,entreprise_id,type,description)
          values (controle,risque,projet_a,ent,'detection','Mesurer chaque sous-groupe');
      when 'msa' then
        insert into public.etude_msa (id,instrument_id,site_id,projet_id,revision_caracteristique_id,version_id,
          methode,pourcentage_rr,ndc,decision,date_effet)
          values (msa,moyen,site_a,projet_a,rev,ver,'anova',8,8,'accepte',now()-interval '14 days');
      when 'plan' then
        insert into public.plan_surveillance (projet_id,document_id,type) values (projet_a,doc,'production');
        insert into public.ligne_controle (id,version_id,projet_id,site_id,revision_caracteristique_id,
          operation_id,poste_id,instrument_id,frequence,echantillon,methode,reaction)
          values (ligne,ver,projet_a,site_a,rev,op,poste,moyen,'Horaire',3,'Micromètre','Isoler le lot');
        insert into public.source_controle values (controle,ligne,projet_a);
      when 'ppap' then
        insert into public.dossier_ppap (projet_id,document_id,niveau,statut) values (projet_a,doc,3,'brouillon');
        for i in 1..18 loop
          insert into public.element_ppap (id,version_id,projet_id,numero,applicabilite,statut)
            values (md5('demo:element-' || i)::uuid,ver,projet_a,i,true,case when i=6 then 'disponible' else 'manquant' end);
        end loop;
        insert into public.preuve_ppap values (md5('demo:element-6')::uuid,md5('demo:version-amdec')::uuid,projet_a);
    end case;
    if domaine <> 'ppap' then
      update public.version_document set statut='verification' where id=ver;
      insert into public.approbation (version_id,utilisateur_id,etape,decision,signature) values
        (ver,verif,'verification','accepte','{"demo":true}'),(ver,quali,'approbation','accepte','{"demo":true}');
      update public.version_document set statut='approuve' where id=ver;
      update public.version_document set statut='publie' where id=ver;
    end if;
  end loop;
  insert into public.partage_document (version_id,destinataire_id,expiration)
    values (md5('demo:version-amdec')::uuid,auditeur,now()+interval '7 days');

  insert into public.suivi_spc (id,projet_id,site_id,caracteristique_id,operation_id,poste_id)
    values (suivi,projet_a,site_a,car,op,poste);
  insert into public.configuration_spc (id,suivi_id,projet_id,revision_caracteristique_id,type_carte,
    limites,regles,effectif,version_moteur,reference_statistique,date_effet,statut)
    values (config,suivi,projet_a,rev,'Xbar-R','{"lcl":11.98,"ucl":12.02}','["demo"]',3,'demo','LOT-BASE',now()-interval '7 days','active');
  perform coreflow_private.recevoir_operation(sync,oper,projet_a,mesure_date,repeat('a',64),'{}');
  insert into public.sous_groupe (id,configuration_id,projet_id,ligne_id,of_id,date_mesure,effectif_inspecte,operation_sync_id)
    values (groupe,config,projet_a,ligne,ofab,mesure_date,3,sync);
  insert into public.qualification_sous_groupe (groupe_id,instrument_id,etalonnage_id,msa_id,decision)
    values (groupe,moyen,etal,msa,'accepte');
  insert into public.mesure_spc (groupe_id,utilisateur_id,valeur,date_mesure,numero)
    select groupe,oper,mesures[n],mesure_date,n from generate_series(1,3) n
    cross join (select array[12.035,12.031,12.030] mesures) x;
  update public.operation_sync set etat='accepte', resultat_serveur=jsonb_build_object('groupe_id',groupe) where uuid=sync;
  insert into public.alerte (id,groupe_id,projet_id,regle,date_detection_locale,etat)
    values (signal,groupe,projet_a,'point_hors_limite',mesure_date,'ouverte');
  insert into public.regle_routage_alerte (id,site_id,poste_id,type_alerte,niveau,role_cible,delai_accuse_min,canaux)
    values (routage,site_a,poste,'signal_spc',1,'atelier',10,array['push','email']);
  insert into public.notification (alerte_id,utilisateur_id,regle_id,niveau_escalade,type,message,etat)
    values (signal,atelier,routage,1,'signal_spc','Contrôler le lot de démonstration','a_envoyer');
  insert into public.reaction (alerte_id,auteur_id,action,date_reaction)
    values (signal,oper,'Isoler le lot',mesure_date+interval '2 minutes');
end $$;
commit;
