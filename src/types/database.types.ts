export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      amdec_preuve: {
        Row: {
          action_cle: string
          auteur: string
          chemin: string | null
          cree_le: string
          disponible: boolean
          id: string
          nom: string
          taille: number
          version_id: string
        }
        ComputedFields: never
        Insert: {
          action_cle: string
          auteur: string
          chemin?: never
          cree_le?: string
          disponible?: boolean
          id?: string
          nom: string
          taille: number
          version_id: string
        }
        Update: {
          action_cle?: string
          auteur?: string
          chemin?: never
          cree_le?: string
          disponible?: boolean
          id?: string
          nom?: string
          taille?: number
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "amdec_preuve_auteur_fkey"
            columns: ["auteur"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "amdec_preuve_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "version_document"
            referencedColumns: ["id"]
          },
        ]
      }
      action_amdec: {
        Row: {
          description: string | null
          echeance: string | null
          entree_source_id: string | null
          entreprise_id: string
          etat: string
          id: string
          preuve: string | null
          projet_id: string
          recotation: Json | null
          responsable_id: string | null
          responsable_libelle: string | null
          risque_id: string
          type: string | null
          type_source: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          echeance?: string | null
          entree_source_id?: string | null
          entreprise_id: string
          etat: string
          id?: string
          preuve?: string | null
          projet_id: string
          recotation?: Json | null
          responsable_id?: string | null
          responsable_libelle?: string | null
          risque_id: string
          type?: string | null
          type_source?: never
        }
        Update: {
          description?: string | null
          echeance?: string | null
          entree_source_id?: string | null
          entreprise_id?: string
          etat?: string
          id?: string
          preuve?: string | null
          projet_id?: string
          recotation?: Json | null
          responsable_id?: string | null
          responsable_libelle?: string | null
          risque_id?: string
          type?: string | null
          type_source?: never
        }
        Relationships: [
          {
            foreignKeyName: "action_amdec_entree_source_id_entreprise_id_type_source_fkey"
            columns: ["entree_source_id", "entreprise_id", "type_source"]
            isOneToOne: false
            referencedRelation: "entree_generique"
            referencedColumns: ["id", "entreprise_id", "type"]
          },
          {
            foreignKeyName: "action_amdec_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "action_amdec_risque_id_entreprise_id_fkey"
            columns: ["risque_id", "entreprise_id"]
            isOneToOne: false
            referencedRelation: "risque"
            referencedColumns: ["id", "entreprise_id"]
          },
          {
            foreignKeyName: "action_amdec_risque_id_projet_id_fkey"
            columns: ["risque_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "risque"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      affectation: {
        Row: {
          entreprise_id: string
          id: string
          projet_id: string | null
          role_id: string
          site_id: string
          utilisateur_id: string
        }
        ComputedFields: never
        Insert: {
          entreprise_id: string
          id?: string
          projet_id?: string | null
          role_id: string
          site_id: string
          utilisateur_id: string
        }
        Update: {
          entreprise_id?: string
          id?: string
          projet_id?: string | null
          role_id?: string
          site_id?: string
          utilisateur_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "affectation_projet_id_site_id_fkey"
            columns: ["projet_id", "site_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id", "site_id"]
          },
          {
            foreignKeyName: "affectation_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "role"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affectation_site_id_entreprise_id_fkey"
            columns: ["site_id", "entreprise_id"]
            isOneToOne: false
            referencedRelation: "site"
            referencedColumns: ["id", "entreprise_id"]
          },
          {
            foreignKeyName: "affectation_utilisateur_id_entreprise_id_fkey"
            columns: ["utilisateur_id", "entreprise_id"]
            isOneToOne: false
            referencedRelation: "membre_entreprise"
            referencedColumns: ["utilisateur_id", "entreprise_id"]
          },
        ]
      }
      alerte: {
        Row: {
          date_confirmation: string
          date_detection_locale: string
          etat: string
          groupe_id: string
          id: string
          projet_id: string
          regle: string
        }
        ComputedFields: never
        Insert: {
          date_confirmation?: string
          date_detection_locale: string
          etat: string
          groupe_id: string
          id?: string
          projet_id: string
          regle: string
        }
        Update: {
          date_confirmation?: string
          date_detection_locale?: string
          etat?: string
          groupe_id?: string
          id?: string
          projet_id?: string
          regle?: string
        }
        Relationships: [
          {
            foreignKeyName: "alerte_groupe_id_projet_id_fkey"
            columns: ["groupe_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "sous_groupe"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      appareil_push: {
        Row: {
          date_enregistrement: string
          dernier_vu: string | null
          id: string
          jeton_push: string
          plateforme: string
          statut: string
          utilisateur_id: string
        }
        ComputedFields: never
        Insert: {
          date_enregistrement?: string
          dernier_vu?: string | null
          id?: string
          jeton_push: string
          plateforme: string
          statut: string
          utilisateur_id: string
        }
        Update: {
          date_enregistrement?: string
          dernier_vu?: string | null
          id?: string
          jeton_push?: string
          plateforme?: string
          statut?: string
          utilisateur_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appareil_push_utilisateur_id_fkey"
            columns: ["utilisateur_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
        ]
      }
      approbation: {
        Row: {
          date_decision: string
          decision: string
          etape: string
          id: string
          signature: NonNullable<Json>
          utilisateur_id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          date_decision?: string
          decision: string
          etape: string
          id?: string
          signature: NonNullable<Json>
          utilisateur_id: string
          version_id: string
        }
        Update: {
          date_decision?: string
          decision?: string
          etape?: string
          id?: string
          signature?: NonNullable<Json>
          utilisateur_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approbation_utilisateur_id_fkey"
            columns: ["utilisateur_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approbation_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "version_document"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          apres: Json | null
          avant: Json | null
          date_evenement: string
          id: number
          motif: string | null
          objet: string
          utilisateur_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          apres?: Json | null
          avant?: Json | null
          date_evenement?: string
          id?: never
          motif?: string | null
          objet: string
          utilisateur_id?: string | null
        }
        Update: {
          action?: string
          apres?: Json | null
          avant?: Json | null
          date_evenement?: string
          id?: never
          motif?: string | null
          objet?: string
          utilisateur_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_utilisateur_id_fkey"
            columns: ["utilisateur_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
        ]
      }
      bibliotheque_amdec: {
        Row: {
          entreprise_id: string
          famille_processus: string
          id: string
          nom: string
          statut: string
        }
        ComputedFields: never
        Insert: {
          entreprise_id: string
          famille_processus: string
          id?: string
          nom: string
          statut: string
        }
        Update: {
          entreprise_id?: string
          famille_processus?: string
          id?: string
          nom?: string
          statut?: string
        }
        Relationships: [
          {
            foreignKeyName: "bibliotheque_amdec_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprise"
            referencedColumns: ["id"]
          },
        ]
      }
      caracteristique: {
        Row: {
          id: string
          projet_id: string
          reference: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          projet_id: string
          reference: string
        }
        Update: {
          id?: string
          projet_id?: string
          reference?: string
        }
        Relationships: [
          {
            foreignKeyName: "caracteristique_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id"]
          },
        ]
      }
      cause: {
        Row: {
          description: string
          entree_source_id: string | null
          entreprise_id: string
          fonction_id: string
          id: string
          projet_id: string
          type_source: string | null
          version_id: string
        }
        ComputedFields: never
        Insert: {
          description: string
          entree_source_id?: string | null
          entreprise_id: string
          fonction_id: string
          id?: string
          projet_id: string
          type_source?: never
          version_id: string
        }
        Update: {
          description?: string
          entree_source_id?: string | null
          entreprise_id?: string
          fonction_id?: string
          id?: string
          projet_id?: string
          type_source?: never
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cause_entree_source_id_entreprise_id_type_source_fkey"
            columns: ["entree_source_id", "entreprise_id", "type_source"]
            isOneToOne: false
            referencedRelation: "entree_generique"
            referencedColumns: ["id", "entreprise_id", "type"]
          },
          {
            foreignKeyName: "cause_fonction_id_version_id_fkey"
            columns: ["fonction_id", "version_id"]
            isOneToOne: false
            referencedRelation: "fonction"
            referencedColumns: ["id", "version_id"]
          },
          {
            foreignKeyName: "cause_projet_id_entreprise_id_fkey"
            columns: ["projet_id", "entreprise_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id", "entreprise_id"]
          },
          {
            foreignKeyName: "cause_version_id_projet_id_fkey"
            columns: ["version_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "version_document"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      configuration_spc: {
        Row: {
          date_effet: string
          effectif: number
          id: string
          limites: NonNullable<Json>
          projet_id: string
          reference_statistique: string
          regles: NonNullable<Json>
          revision_caracteristique_id: string
          statut: string
          suivi_id: string
          type_carte: string
          version_moteur: string
        }
        ComputedFields: never
        Insert: {
          date_effet: string
          effectif: number
          id?: string
          limites: NonNullable<Json>
          projet_id: string
          reference_statistique: string
          regles: NonNullable<Json>
          revision_caracteristique_id: string
          statut: string
          suivi_id: string
          type_carte: string
          version_moteur: string
        }
        Update: {
          date_effet?: string
          effectif?: number
          id?: string
          limites?: NonNullable<Json>
          projet_id?: string
          reference_statistique?: string
          regles?: NonNullable<Json>
          revision_caracteristique_id?: string
          statut?: string
          suivi_id?: string
          type_carte?: string
          version_moteur?: string
        }
        Relationships: [
          {
            foreignKeyName: "configuration_spc_revision_caracteristique_id_projet_id_fkey"
            columns: ["revision_caracteristique_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "revision_caracteristique"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "configuration_spc_suivi_id_projet_id_fkey"
            columns: ["suivi_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "suivi_spc"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      conflit_sync: {
        Row: {
          contenu_recu: NonNullable<Json>
          date_resolution: string | null
          decision: string | null
          empreinte_recue: string | null
          etat: string
          id: string
          motif: string
          operation_sync_id: string
        }
        ComputedFields: never
        Insert: {
          contenu_recu: NonNullable<Json>
          date_resolution?: string | null
          decision?: string | null
          empreinte_recue?: string | null
          etat?: string
          id?: string
          motif: string
          operation_sync_id: string
        }
        Update: {
          contenu_recu?: NonNullable<Json>
          date_resolution?: string | null
          decision?: string | null
          empreinte_recue?: string | null
          etat?: string
          id?: string
          motif?: string
          operation_sync_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conflit_sync_operation_sync_id_fkey"
            columns: ["operation_sync_id"]
            isOneToOne: false
            referencedRelation: "operation_sync"
            referencedColumns: ["uuid"]
          },
        ]
      }
      controle_amdec: {
        Row: {
          description: string
          entree_source_id: string | null
          entreprise_id: string
          id: string
          projet_id: string
          risque_id: string
          type: string
          type_source: string | null
        }
        ComputedFields: never
        Insert: {
          description: string
          entree_source_id?: string | null
          entreprise_id: string
          id?: string
          projet_id: string
          risque_id: string
          type: string
          type_source?: never
        }
        Update: {
          description?: string
          entree_source_id?: string | null
          entreprise_id?: string
          id?: string
          projet_id?: string
          risque_id?: string
          type?: string
          type_source?: never
        }
        Relationships: [
          {
            foreignKeyName: "controle_amdec_entree_source_id_entreprise_id_type_source_fkey"
            columns: ["entree_source_id", "entreprise_id", "type_source"]
            isOneToOne: false
            referencedRelation: "entree_generique"
            referencedColumns: ["id", "entreprise_id", "type"]
          },
          {
            foreignKeyName: "controle_amdec_risque_id_entreprise_id_fkey"
            columns: ["risque_id", "entreprise_id"]
            isOneToOne: false
            referencedRelation: "risque"
            referencedColumns: ["id", "entreprise_id"]
          },
          {
            foreignKeyName: "controle_amdec_risque_id_projet_id_fkey"
            columns: ["risque_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "risque"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      document: {
        Row: {
          id: string
          libelle: string
          projet_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          libelle: string
          projet_id: string
          type: string
        }
        Update: {
          id?: string
          libelle?: string
          projet_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id"]
          },
        ]
      }
      dossier_ppap: {
        Row: {
          document_id: string
          id: string
          niveau: number
          projet_id: string
          statut: string
        }
        ComputedFields: never
        Insert: {
          document_id: string
          id?: string
          niveau: number
          projet_id: string
          statut: string
        }
        Update: {
          document_id?: string
          id?: string
          niveau?: number
          projet_id?: string
          statut?: string
        }
        Relationships: [
          {
            foreignKeyName: "dossier_ppap_document_id_projet_id_fkey"
            columns: ["document_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "document"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "dossier_ppap_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id"]
          },
        ]
      }
      effet: {
        Row: {
          description: string
          entree_source_id: string | null
          entreprise_id: string
          fonction_id: string
          id: string
          projet_id: string
          type_source: string | null
          version_id: string
        }
        ComputedFields: never
        Insert: {
          description: string
          entree_source_id?: string | null
          entreprise_id: string
          fonction_id: string
          id?: string
          projet_id: string
          type_source?: never
          version_id: string
        }
        Update: {
          description?: string
          entree_source_id?: string | null
          entreprise_id?: string
          fonction_id?: string
          id?: string
          projet_id?: string
          type_source?: never
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "effet_entree_source_id_entreprise_id_type_source_fkey"
            columns: ["entree_source_id", "entreprise_id", "type_source"]
            isOneToOne: false
            referencedRelation: "entree_generique"
            referencedColumns: ["id", "entreprise_id", "type"]
          },
          {
            foreignKeyName: "effet_fonction_id_version_id_fkey"
            columns: ["fonction_id", "version_id"]
            isOneToOne: false
            referencedRelation: "fonction"
            referencedColumns: ["id", "version_id"]
          },
          {
            foreignKeyName: "effet_projet_id_entreprise_id_fkey"
            columns: ["projet_id", "entreprise_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id", "entreprise_id"]
          },
          {
            foreignKeyName: "effet_version_id_projet_id_fkey"
            columns: ["version_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "version_document"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      element_ppap: {
        Row: {
          applicabilite: boolean
          id: string
          numero: number
          projet_id: string
          statut: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          applicabilite: boolean
          id?: string
          numero: number
          projet_id: string
          statut: string
          version_id: string
        }
        Update: {
          applicabilite?: boolean
          id?: string
          numero?: number
          projet_id?: string
          statut?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "element_ppap_version_id_projet_id_fkey"
            columns: ["version_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "version_document"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      entree_generique: {
        Row: {
          bibliotheque_id: string
          contenu: NonNullable<Json>
          entreprise_id: string
          id: string
          reference: string
          revision: number
          statut: string
          type: string
        }
        ComputedFields: never
        Insert: {
          bibliotheque_id: string
          contenu: NonNullable<Json>
          entreprise_id: string
          id?: string
          reference: string
          revision: number
          statut: string
          type: string
        }
        Update: {
          bibliotheque_id?: string
          contenu?: NonNullable<Json>
          entreprise_id?: string
          id?: string
          reference?: string
          revision?: number
          statut?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "entree_generique_bibliotheque_id_entreprise_id_fkey"
            columns: ["bibliotheque_id", "entreprise_id"]
            isOneToOne: false
            referencedRelation: "bibliotheque_amdec"
            referencedColumns: ["id", "entreprise_id"]
          },
        ]
      }
      entreprise: {
        Row: {
          coordonnees: NonNullable<Json>
          id: string
          nom: string
        }
        ComputedFields: never
        Insert: {
          coordonnees?: NonNullable<Json>
          id?: string
          nom: string
        }
        Update: {
          coordonnees?: NonNullable<Json>
          id?: string
          nom?: string
        }
        Relationships: []
      }
      etalonnage: {
        Row: {
          certificat: string
          date_effet: string
          decision: string
          echeance: string
          id: string
          instrument_id: string
        }
        ComputedFields: never
        Insert: {
          certificat: string
          date_effet: string
          decision: string
          echeance: string
          id?: string
          instrument_id: string
        }
        Update: {
          certificat?: string
          date_effet?: string
          decision?: string
          echeance?: string
          id?: string
          instrument_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "etalonnage_instrument_id_fkey"
            columns: ["instrument_id"]
            isOneToOne: false
            referencedRelation: "instrument"
            referencedColumns: ["id"]
          },
        ]
      }
      etude_amdec: {
        Row: {
          document_id: string
          entreprise_id: string
          id: string
          modele_amdec_id: string | null
          projet_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          document_id: string
          entreprise_id: string
          id?: string
          modele_amdec_id?: string | null
          projet_id: string
          type: string
        }
        Update: {
          document_id?: string
          entreprise_id?: string
          id?: string
          modele_amdec_id?: string | null
          projet_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "etude_amdec_document_id_projet_id_fkey"
            columns: ["document_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "document"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "etude_amdec_modele_amdec_id_entreprise_id_type_fkey"
            columns: ["modele_amdec_id", "entreprise_id", "type"]
            isOneToOne: false
            referencedRelation: "modele_amdec"
            referencedColumns: ["id", "entreprise_id", "type"]
          },
          {
            foreignKeyName: "etude_amdec_projet_id_entreprise_id_fkey"
            columns: ["projet_id", "entreprise_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id", "entreprise_id"]
          },
        ]
      }
      etude_msa: {
        Row: {
          accord: number | null
          date_effet: string
          decision: string
          echeance: string | null
          id: string
          instrument_id: string
          kappa: number | null
          methode: string
          ndc: number | null
          pourcentage_rr: number | null
          projet_id: string
          restrictions: string | null
          revision_caracteristique_id: string
          site_id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          accord?: number | null
          date_effet: string
          decision: string
          echeance?: string | null
          id?: string
          instrument_id: string
          kappa?: number | null
          methode: string
          ndc?: number | null
          pourcentage_rr?: number | null
          projet_id: string
          restrictions?: string | null
          revision_caracteristique_id: string
          site_id: string
          version_id: string
        }
        Update: {
          accord?: number | null
          date_effet?: string
          decision?: string
          echeance?: string | null
          id?: string
          instrument_id?: string
          kappa?: number | null
          methode?: string
          ndc?: number | null
          pourcentage_rr?: number | null
          projet_id?: string
          restrictions?: string | null
          revision_caracteristique_id?: string
          site_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "etude_msa_instrument_id_site_id_fkey"
            columns: ["instrument_id", "site_id"]
            isOneToOne: false
            referencedRelation: "instrument"
            referencedColumns: ["id", "site_id"]
          },
          {
            foreignKeyName: "etude_msa_projet_id_site_id_fkey"
            columns: ["projet_id", "site_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id", "site_id"]
          },
          {
            foreignKeyName: "etude_msa_revision_caracteristique_id_projet_id_fkey"
            columns: ["revision_caracteristique_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "revision_caracteristique"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "etude_msa_version_id_projet_id_fkey"
            columns: ["version_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "version_document"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      flux_operation: {
        Row: {
          condition: string | null
          id: string
          operation_cible_id: string
          operation_source_id: string
          ordre: number
          processus_id: string
          projet_id: string
          type_flux: string
        }
        ComputedFields: never
        Insert: {
          condition?: string | null
          id?: string
          operation_cible_id: string
          operation_source_id: string
          ordre: number
          processus_id: string
          projet_id: string
          type_flux: string
        }
        Update: {
          condition?: string | null
          id?: string
          operation_cible_id?: string
          operation_source_id?: string
          ordre?: number
          processus_id?: string
          projet_id?: string
          type_flux?: string
        }
        Relationships: [
          {
            foreignKeyName: "flux_operation_operation_cible_id_processus_id_fkey"
            columns: ["operation_cible_id", "processus_id"]
            isOneToOne: false
            referencedRelation: "operation"
            referencedColumns: ["id", "processus_id"]
          },
          {
            foreignKeyName: "flux_operation_operation_source_id_processus_id_fkey"
            columns: ["operation_source_id", "processus_id"]
            isOneToOne: false
            referencedRelation: "operation"
            referencedColumns: ["id", "processus_id"]
          },
          {
            foreignKeyName: "flux_operation_processus_id_projet_id_fkey"
            columns: ["processus_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "processus"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      fonction: {
        Row: {
          exigence: string
          id: string
          libelle: string
          projet_id: string
          structure_id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          exigence: string
          id?: string
          libelle: string
          projet_id: string
          structure_id: string
          version_id: string
        }
        Update: {
          exigence?: string
          id?: string
          libelle?: string
          projet_id?: string
          structure_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fonction_structure_id_version_id_fkey"
            columns: ["structure_id", "version_id"]
            isOneToOne: false
            referencedRelation: "structure_amdec"
            referencedColumns: ["id", "version_id"]
          },
          {
            foreignKeyName: "fonction_version_id_projet_id_fkey"
            columns: ["version_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "version_document"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      grille_cotation: {
        Row: {
          client: string
          contenu: NonNullable<Json>
          entreprise_id: string
          id: string
          type: string
          version: number
        }
        ComputedFields: never
        Insert: {
          client: string
          contenu: NonNullable<Json>
          entreprise_id: string
          id?: string
          type: string
          version: number
        }
        Update: {
          client?: string
          contenu?: NonNullable<Json>
          entreprise_id?: string
          id?: string
          type?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "grille_cotation_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprise"
            referencedColumns: ["id"]
          },
        ]
      }
      heritage_role: {
        Row: {
          enfant_id: string
          parent_id: string
        }
        ComputedFields: never
        Insert: {
          enfant_id: string
          parent_id: string
        }
        Update: {
          enfant_id?: string
          parent_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "heritage_role_enfant_id_fkey"
            columns: ["enfant_id"]
            isOneToOne: false
            referencedRelation: "role"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "heritage_role_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "role"
            referencedColumns: ["id"]
          },
        ]
      }
      instrument: {
        Row: {
          code: string
          etalonnage_applicable: boolean
          id: string
          msa_applicable: boolean
          resolution: number | null
          site_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          code: string
          etalonnage_applicable?: boolean
          id?: string
          msa_applicable?: boolean
          resolution?: number | null
          site_id: string
          type: string
        }
        Update: {
          code?: string
          etalonnage_applicable?: boolean
          id?: string
          msa_applicable?: boolean
          resolution?: number | null
          site_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "instrument_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "site"
            referencedColumns: ["id"]
          },
        ]
      }
      jalon: {
        Row: {
          checklist: NonNullable<Json>
          decision: string | null
          echeance: string | null
          id: string
          libelle: string
          phase_id: string
          projet_id: string
          responsable_id: string | null
          signature: Json | null
          statut: string
        }
        ComputedFields: never
        Insert: {
          checklist?: NonNullable<Json>
          decision?: string | null
          echeance?: string | null
          id?: string
          libelle: string
          phase_id: string
          projet_id: string
          responsable_id?: string | null
          signature?: Json | null
          statut: string
        }
        Update: {
          checklist?: NonNullable<Json>
          decision?: string | null
          echeance?: string | null
          id?: string
          libelle?: string
          phase_id?: string
          projet_id?: string
          responsable_id?: string | null
          signature?: Json | null
          statut?: string
        }
        Relationships: [
          {
            foreignKeyName: "jalon_phase_id_projet_id_fkey"
            columns: ["phase_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "phase"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "jalon_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
        ]
      }
      ligne_controle: {
        Row: {
          echantillon: number
          frequence: string
          id: string
          instrument_id: string
          methode: string
          operation_id: string
          poste_id: string
          projet_id: string
          reaction: string
          revision_caracteristique_id: string
          site_id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          echantillon: number
          frequence: string
          id?: string
          instrument_id: string
          methode: string
          operation_id: string
          poste_id: string
          projet_id: string
          reaction: string
          revision_caracteristique_id: string
          site_id: string
          version_id: string
        }
        Update: {
          echantillon?: number
          frequence?: string
          id?: string
          instrument_id?: string
          methode?: string
          operation_id?: string
          poste_id?: string
          projet_id?: string
          reaction?: string
          revision_caracteristique_id?: string
          site_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ligne_controle_instrument_id_site_id_fkey"
            columns: ["instrument_id", "site_id"]
            isOneToOne: false
            referencedRelation: "instrument"
            referencedColumns: ["id", "site_id"]
          },
          {
            foreignKeyName: "ligne_controle_operation_id_projet_id_fkey"
            columns: ["operation_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "operation"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "ligne_controle_poste_id_site_id_fkey"
            columns: ["poste_id", "site_id"]
            isOneToOne: false
            referencedRelation: "poste"
            referencedColumns: ["id", "site_id"]
          },
          {
            foreignKeyName: "ligne_controle_projet_id_site_id_fkey"
            columns: ["projet_id", "site_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id", "site_id"]
          },
          {
            foreignKeyName: "ligne_controle_revision_caracteristique_id_projet_id_fkey"
            columns: ["revision_caracteristique_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "revision_caracteristique"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "ligne_controle_version_id_projet_id_fkey"
            columns: ["version_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "version_document"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      livrable: {
        Row: {
          echeance: string | null
          id: string
          libelle: string
          phase_id: string
          projet_id: string
          responsable_id: string | null
          statut: string
        }
        ComputedFields: never
        Insert: {
          echeance?: string | null
          id?: string
          libelle: string
          phase_id: string
          projet_id: string
          responsable_id?: string | null
          statut: string
        }
        Update: {
          echeance?: string | null
          id?: string
          libelle?: string
          phase_id?: string
          projet_id?: string
          responsable_id?: string | null
          statut?: string
        }
        Relationships: [
          {
            foreignKeyName: "livrable_phase_id_projet_id_fkey"
            columns: ["phase_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "phase"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "livrable_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
        ]
      }
      membre_entreprise: {
        Row: {
          date_activation: string | null
          date_invitation: string
          entreprise_id: string
          id: string
          invite_par: string | null
          statut: string
          type_membre: string
          utilisateur_id: string
        }
        ComputedFields: never
        Insert: {
          date_activation?: string | null
          date_invitation?: string
          entreprise_id: string
          id?: string
          invite_par?: string | null
          statut: string
          type_membre: string
          utilisateur_id: string
        }
        Update: {
          date_activation?: string | null
          date_invitation?: string
          entreprise_id?: string
          id?: string
          invite_par?: string | null
          statut?: string
          type_membre?: string
          utilisateur_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membre_entreprise_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprise"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membre_entreprise_invite_par_fkey"
            columns: ["invite_par"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membre_entreprise_utilisateur_id_fkey"
            columns: ["utilisateur_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
        ]
      }
      mesure_msa: {
        Row: {
          id: string
          msa_id: string
          operateur_id: string
          piece: string
          reference: string | null
          repetition: number
          resultat: string | null
          valeur: number | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          msa_id: string
          operateur_id: string
          piece: string
          reference?: string | null
          repetition: number
          resultat?: string | null
          valeur?: number | null
        }
        Update: {
          id?: string
          msa_id?: string
          operateur_id?: string
          piece?: string
          reference?: string | null
          repetition?: number
          resultat?: string | null
          valeur?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "mesure_msa_msa_id_fkey"
            columns: ["msa_id"]
            isOneToOne: false
            referencedRelation: "etude_msa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mesure_msa_operateur_id_fkey"
            columns: ["operateur_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
        ]
      }
      mesure_spc: {
        Row: {
          correction_de: string | null
          date_mesure: string
          groupe_id: string
          id: string
          motif: string | null
          numero: number
          utilisateur_id: string
          valeur: number
        }
        ComputedFields: never
        Insert: {
          correction_de?: string | null
          date_mesure: string
          groupe_id: string
          id?: string
          motif?: string | null
          numero: number
          utilisateur_id: string
          valeur: number
        }
        Update: {
          correction_de?: string | null
          date_mesure?: string
          groupe_id?: string
          id?: string
          motif?: string | null
          numero?: number
          utilisateur_id?: string
          valeur?: number
        }
        Relationships: [
          {
            foreignKeyName: "mesure_spc_correction_de_groupe_id_numero_fkey"
            columns: ["correction_de", "groupe_id", "numero"]
            isOneToOne: false
            referencedRelation: "mesure_spc"
            referencedColumns: ["id", "groupe_id", "numero"]
          },
          {
            foreignKeyName: "mesure_spc_groupe_id_fkey"
            columns: ["groupe_id"]
            isOneToOne: false
            referencedRelation: "sous_groupe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mesure_spc_utilisateur_id_fkey"
            columns: ["utilisateur_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
        ]
      }
      mode_defaillance: {
        Row: {
          description: string
          entree_source_id: string | null
          entreprise_id: string
          fonction_id: string
          id: string
          projet_id: string
          type_source: string | null
          version_id: string
        }
        ComputedFields: never
        Insert: {
          description: string
          entree_source_id?: string | null
          entreprise_id: string
          fonction_id: string
          id?: string
          projet_id: string
          type_source?: never
          version_id: string
        }
        Update: {
          description?: string
          entree_source_id?: string | null
          entreprise_id?: string
          fonction_id?: string
          id?: string
          projet_id?: string
          type_source?: never
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mode_defaillance_entree_source_id_entreprise_id_type_sourc_fkey"
            columns: ["entree_source_id", "entreprise_id", "type_source"]
            isOneToOne: false
            referencedRelation: "entree_generique"
            referencedColumns: ["id", "entreprise_id", "type"]
          },
          {
            foreignKeyName: "mode_defaillance_fonction_id_version_id_fkey"
            columns: ["fonction_id", "version_id"]
            isOneToOne: false
            referencedRelation: "fonction"
            referencedColumns: ["id", "version_id"]
          },
          {
            foreignKeyName: "mode_defaillance_projet_id_entreprise_id_fkey"
            columns: ["projet_id", "entreprise_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id", "entreprise_id"]
          },
          {
            foreignKeyName: "mode_defaillance_version_id_projet_id_fkey"
            columns: ["version_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "version_document"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      modele: {
        Row: {
          client: string
          contenu: NonNullable<Json>
          entreprise_id: string
          id: string
          type: string
          version: number
        }
        ComputedFields: never
        Insert: {
          client: string
          contenu: NonNullable<Json>
          entreprise_id: string
          id?: string
          type: string
          version: number
        }
        Update: {
          client?: string
          contenu?: NonNullable<Json>
          entreprise_id?: string
          id?: string
          type?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "modele_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprise"
            referencedColumns: ["id"]
          },
        ]
      }
      modele_amdec: {
        Row: {
          bibliotheque_id: string
          contenu: NonNullable<Json>
          entreprise_id: string
          id: string
          reference: string
          statut: string
          type: string
          version: number
        }
        ComputedFields: never
        Insert: {
          bibliotheque_id: string
          contenu: NonNullable<Json>
          entreprise_id: string
          id?: string
          reference: string
          statut: string
          type: string
          version: number
        }
        Update: {
          bibliotheque_id?: string
          contenu?: NonNullable<Json>
          entreprise_id?: string
          id?: string
          reference?: string
          statut?: string
          type?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "modele_amdec_bibliotheque_id_entreprise_id_fkey"
            columns: ["bibliotheque_id", "entreprise_id"]
            isOneToOne: false
            referencedRelation: "bibliotheque_amdec"
            referencedColumns: ["id", "entreprise_id"]
          },
        ]
      }
      modele_amdec_entree: {
        Row: {
          bibliotheque_id: string
          entree_id: string
          modele_id: string
          ordre: number
          role_chaine: string
        }
        ComputedFields: never
        Insert: {
          bibliotheque_id: string
          entree_id: string
          modele_id: string
          ordre: number
          role_chaine: string
        }
        Update: {
          bibliotheque_id?: string
          entree_id?: string
          modele_id?: string
          ordre?: number
          role_chaine?: string
        }
        Relationships: [
          {
            foreignKeyName: "modele_amdec_entree_entree_id_bibliotheque_id_fkey"
            columns: ["entree_id", "bibliotheque_id"]
            isOneToOne: false
            referencedRelation: "entree_generique"
            referencedColumns: ["id", "bibliotheque_id"]
          },
          {
            foreignKeyName: "modele_amdec_entree_modele_id_bibliotheque_id_fkey"
            columns: ["modele_id", "bibliotheque_id"]
            isOneToOne: false
            referencedRelation: "modele_amdec"
            referencedColumns: ["id", "bibliotheque_id"]
          },
        ]
      }
      non_conformite: {
        Row: {
          description: string
          etat: string
          id: string
          poste_id: string
          projet_id: string
          risque_id: string | null
          site_id: string
        }
        ComputedFields: never
        Insert: {
          description: string
          etat: string
          id?: string
          poste_id: string
          projet_id: string
          risque_id?: string | null
          site_id: string
        }
        Update: {
          description?: string
          etat?: string
          id?: string
          poste_id?: string
          projet_id?: string
          risque_id?: string | null
          site_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "non_conformite_poste_id_site_id_fkey"
            columns: ["poste_id", "site_id"]
            isOneToOne: false
            referencedRelation: "poste"
            referencedColumns: ["id", "site_id"]
          },
          {
            foreignKeyName: "non_conformite_projet_id_site_id_fkey"
            columns: ["projet_id", "site_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id", "site_id"]
          },
          {
            foreignKeyName: "non_conformite_risque_id_projet_id_fkey"
            columns: ["risque_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "risque"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      notification: {
        Row: {
          accuse_par_id: string | null
          alerte_id: string | null
          date_accuse: string | null
          date_notification: string
          etat: string
          id: string
          message: string
          niveau_escalade: number
          regle_id: string | null
          type: string
          utilisateur_id: string
        }
        ComputedFields: never
        Insert: {
          accuse_par_id?: string | null
          alerte_id?: string | null
          date_accuse?: string | null
          date_notification?: string
          etat: string
          id?: string
          message: string
          niveau_escalade: number
          regle_id?: string | null
          type: string
          utilisateur_id: string
        }
        Update: {
          accuse_par_id?: string | null
          alerte_id?: string | null
          date_accuse?: string | null
          date_notification?: string
          etat?: string
          id?: string
          message?: string
          niveau_escalade?: number
          regle_id?: string | null
          type?: string
          utilisateur_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_accuse_par_id_fkey"
            columns: ["accuse_par_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_alerte_id_fkey"
            columns: ["alerte_id"]
            isOneToOne: false
            referencedRelation: "alerte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_regle_id_fkey"
            columns: ["regle_id"]
            isOneToOne: false
            referencedRelation: "regle_routage_alerte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_utilisateur_id_fkey"
            columns: ["utilisateur_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_envoi: {
        Row: {
          appareil_id: string | null
          canal: string
          cle_envoi: string
          date_envoi: string | null
          destinataire: string
          erreur: string | null
          etat: string
          id: string
          notification_id: string
          tentatives: number
        }
        ComputedFields: never
        Insert: {
          appareil_id?: string | null
          canal: string
          cle_envoi: string
          date_envoi?: string | null
          destinataire: string
          erreur?: string | null
          etat: string
          id?: string
          notification_id: string
          tentatives?: number
        }
        Update: {
          appareil_id?: string | null
          canal?: string
          cle_envoi?: string
          date_envoi?: string | null
          destinataire?: string
          erreur?: string | null
          etat?: string
          id?: string
          notification_id?: string
          tentatives?: number
        }
        Relationships: [
          {
            foreignKeyName: "notification_envoi_appareil_id_fkey"
            columns: ["appareil_id"]
            isOneToOne: false
            referencedRelation: "appareil_push"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_envoi_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notification"
            referencedColumns: ["id"]
          },
        ]
      }
      operation: {
        Row: {
          id: string
          libelle: string
          ordre: number
          processus_id: string
          projet_id: string
          type_symbole: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          libelle: string
          ordre: number
          processus_id: string
          projet_id: string
          type_symbole: string
        }
        Update: {
          id?: string
          libelle?: string
          ordre?: number
          processus_id?: string
          projet_id?: string
          type_symbole?: string
        }
        Relationships: [
          {
            foreignKeyName: "operation_processus_id_projet_id_fkey"
            columns: ["processus_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "processus"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      operation_sync: {
        Row: {
          auteur_id: string
          date_locale: string
          date_reception: string
          empreinte_payload: string
          etat: string
          projet_id: string
          resultat_serveur: Json | null
          uuid: string
        }
        ComputedFields: never
        Insert: {
          auteur_id: string
          date_locale: string
          date_reception?: string
          empreinte_payload: string
          etat: string
          projet_id: string
          resultat_serveur?: Json | null
          uuid: string
        }
        Update: {
          auteur_id?: string
          date_locale?: string
          date_reception?: string
          empreinte_payload?: string
          etat?: string
          projet_id?: string
          resultat_serveur?: Json | null
          uuid?: string
        }
        Relationships: [
          {
            foreignKeyName: "operation_sync_auteur_id_fkey"
            columns: ["auteur_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operation_sync_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id"]
          },
        ]
      }
      ordre_fabrication: {
        Row: {
          code: string
          id: string
          lot: string
          projet_id: string
          statut: string
        }
        ComputedFields: never
        Insert: {
          code: string
          id?: string
          lot: string
          projet_id: string
          statut: string
        }
        Update: {
          code?: string
          id?: string
          lot?: string
          projet_id?: string
          statut?: string
        }
        Relationships: [
          {
            foreignKeyName: "ordre_fabrication_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id"]
          },
        ]
      }
      outbox_evenement: {
        Row: {
          cle_idempotence: string
          date_creation: string
          etat: string
          id: string
          objet_id: string
          payload: NonNullable<Json>
          prochaine_tentative: string
          type: string
        }
        ComputedFields: never
        Insert: {
          cle_idempotence: string
          date_creation?: string
          etat?: string
          id?: string
          objet_id: string
          payload: NonNullable<Json>
          prochaine_tentative?: string
          type: string
        }
        Update: {
          cle_idempotence?: string
          date_creation?: string
          etat?: string
          id?: string
          objet_id?: string
          payload?: NonNullable<Json>
          prochaine_tentative?: string
          type?: string
        }
        Relationships: []
      }
      partage_document: {
        Row: {
          destinataire_id: string
          droits: string
          expiration: string
          id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          destinataire_id: string
          droits?: string
          expiration: string
          id?: string
          version_id: string
        }
        Update: {
          destinataire_id?: string
          droits?: string
          expiration?: string
          id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "partage_document_destinataire_id_fkey"
            columns: ["destinataire_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partage_document_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "version_document"
            referencedColumns: ["id"]
          },
        ]
      }
      permission: {
        Row: {
          action: string
          id: number
          module: string
        }
        ComputedFields: never
        Insert: {
          action: string
          id?: never
          module: string
        }
        Update: {
          action?: string
          id?: never
          module?: string
        }
        Relationships: []
      }
      phase: {
        Row: {
          debut: string | null
          echeance: string | null
          id: string
          libelle: string
          numero: number
          projet_id: string
          responsable_id: string | null
          statut: string
        }
        ComputedFields: never
        Insert: {
          debut?: string | null
          echeance?: string | null
          id?: string
          libelle: string
          numero: number
          projet_id: string
          responsable_id?: string | null
          statut: string
        }
        Update: {
          debut?: string | null
          echeance?: string | null
          id?: string
          libelle?: string
          numero?: number
          projet_id?: string
          responsable_id?: string | null
          statut?: string
        }
        Relationships: [
          {
            foreignKeyName: "phase_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phase_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
        ]
      }
      piece_jointe: {
        Row: {
          chemin_prive: string
          id: string
          media: string
          non_conformite_id: string
        }
        ComputedFields: never
        Insert: {
          chemin_prive: string
          id?: string
          media: string
          non_conformite_id: string
        }
        Update: {
          chemin_prive?: string
          id?: string
          media?: string
          non_conformite_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "piece_jointe_non_conformite_id_fkey"
            columns: ["non_conformite_id"]
            isOneToOne: false
            referencedRelation: "non_conformite"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_surveillance: {
        Row: {
          criteres_sortie: string | null
          document_id: string
          id: string
          projet_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          criteres_sortie?: string | null
          document_id: string
          id?: string
          projet_id: string
          type: string
        }
        Update: {
          criteres_sortie?: string | null
          document_id?: string
          id?: string
          projet_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_surveillance_document_id_projet_id_fkey"
            columns: ["document_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "document"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "plan_surveillance_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id"]
          },
        ]
      }
      poste: {
        Row: {
          code: string
          id: string
          qr: string
          site_id: string
          statut: string
        }
        ComputedFields: never
        Insert: {
          code: string
          id?: string
          qr: string
          site_id: string
          statut: string
        }
        Update: {
          code?: string
          id?: string
          qr?: string
          site_id?: string
          statut?: string
        }
        Relationships: [
          {
            foreignKeyName: "poste_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "site"
            referencedColumns: ["id"]
          },
        ]
      }
      preuve_ppap: {
        Row: {
          element_id: string
          projet_id: string
          version_document_id: string
        }
        ComputedFields: never
        Insert: {
          element_id: string
          projet_id: string
          version_document_id: string
        }
        Update: {
          element_id?: string
          projet_id?: string
          version_document_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "preuve_ppap_element_id_projet_id_fkey"
            columns: ["element_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "element_ppap"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "preuve_ppap_version_document_id_projet_id_fkey"
            columns: ["version_document_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "version_document"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      processus: {
        Row: {
          id: string
          libelle: string
          projet_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          libelle: string
          projet_id: string
        }
        Update: {
          id?: string
          libelle?: string
          projet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "processus_projet_id_fkey"
            columns: ["projet_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id"]
          },
        ]
      }
      produit: {
        Row: {
          designation: string
          entreprise_id: string
          id: string
          reference: string
        }
        ComputedFields: never
        Insert: {
          designation: string
          entreprise_id: string
          id?: string
          reference: string
        }
        Update: {
          designation?: string
          entreprise_id?: string
          id?: string
          reference?: string
        }
        Relationships: [
          {
            foreignKeyName: "produit_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprise"
            referencedColumns: ["id"]
          },
        ]
      }
      projet: {
        Row: {
          client: string
          entreprise_id: string
          id: string
          modele_id: string | null
          produit_id: string
          site_id: string
          statut: string
        }
        ComputedFields: never
        Insert: {
          client: string
          entreprise_id: string
          id?: string
          modele_id?: string | null
          produit_id: string
          site_id: string
          statut: string
        }
        Update: {
          client?: string
          entreprise_id?: string
          id?: string
          modele_id?: string | null
          produit_id?: string
          site_id?: string
          statut?: string
        }
        Relationships: [
          {
            foreignKeyName: "projet_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprise"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projet_modele_id_entreprise_id_fkey"
            columns: ["modele_id", "entreprise_id"]
            isOneToOne: false
            referencedRelation: "modele"
            referencedColumns: ["id", "entreprise_id"]
          },
          {
            foreignKeyName: "projet_produit_id_entreprise_id_fkey"
            columns: ["produit_id", "entreprise_id"]
            isOneToOne: false
            referencedRelation: "produit"
            referencedColumns: ["id", "entreprise_id"]
          },
          {
            foreignKeyName: "projet_site_id_entreprise_id_fkey"
            columns: ["site_id", "entreprise_id"]
            isOneToOne: false
            referencedRelation: "site"
            referencedColumns: ["id", "entreprise_id"]
          },
        ]
      }
      qualification_sous_groupe: {
        Row: {
          date_verification: string
          decision: string
          etalonnage_id: string | null
          groupe_id: string
          instrument_id: string
          justification: string | null
          msa_id: string | null
          version_cache: string | null
        }
        ComputedFields: never
        Insert: {
          date_verification?: string
          decision: string
          etalonnage_id?: string | null
          groupe_id: string
          instrument_id: string
          justification?: string | null
          msa_id?: string | null
          version_cache?: string | null
        }
        Update: {
          date_verification?: string
          decision?: string
          etalonnage_id?: string | null
          groupe_id?: string
          instrument_id?: string
          justification?: string | null
          msa_id?: string | null
          version_cache?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "qualification_sous_groupe_etalonnage_id_instrument_id_fkey"
            columns: ["etalonnage_id", "instrument_id"]
            isOneToOne: false
            referencedRelation: "etalonnage"
            referencedColumns: ["id", "instrument_id"]
          },
          {
            foreignKeyName: "qualification_sous_groupe_groupe_id_fkey"
            columns: ["groupe_id"]
            isOneToOne: true
            referencedRelation: "sous_groupe"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qualification_sous_groupe_instrument_id_fkey"
            columns: ["instrument_id"]
            isOneToOne: false
            referencedRelation: "instrument"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qualification_sous_groupe_msa_id_fkey"
            columns: ["msa_id"]
            isOneToOne: false
            referencedRelation: "etude_msa"
            referencedColumns: ["id"]
          },
        ]
      }
      reaction: {
        Row: {
          action: string
          alerte_id: string
          auteur_id: string
          date_reaction: string
          decision: string | null
          id: string
          motif: string | null
          responsable_validation_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          alerte_id: string
          auteur_id: string
          date_reaction: string
          decision?: string | null
          id?: string
          motif?: string | null
          responsable_validation_id?: string | null
        }
        Update: {
          action?: string
          alerte_id?: string
          auteur_id?: string
          date_reaction?: string
          decision?: string | null
          id?: string
          motif?: string | null
          responsable_validation_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reaction_alerte_id_fkey"
            columns: ["alerte_id"]
            isOneToOne: false
            referencedRelation: "alerte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reaction_auteur_id_fkey"
            columns: ["auteur_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reaction_responsable_validation_id_fkey"
            columns: ["responsable_validation_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
        ]
      }
      regle_routage_alerte: {
        Row: {
          canaux: string[]
          delai_accuse_min: number
          id: string
          niveau: number
          poste_id: string | null
          role_cible: string | null
          site_id: string
          type_alerte: string
          utilisateur_id: string | null
        }
        ComputedFields: never
        Insert: {
          canaux: string[]
          delai_accuse_min: number
          id?: string
          niveau: number
          poste_id?: string | null
          role_cible?: string | null
          site_id: string
          type_alerte: string
          utilisateur_id?: string | null
        }
        Update: {
          canaux?: string[]
          delai_accuse_min?: number
          id?: string
          niveau?: number
          poste_id?: string | null
          role_cible?: string | null
          site_id?: string
          type_alerte?: string
          utilisateur_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "regle_routage_alerte_poste_id_site_id_fkey"
            columns: ["poste_id", "site_id"]
            isOneToOne: false
            referencedRelation: "poste"
            referencedColumns: ["id", "site_id"]
          },
          {
            foreignKeyName: "regle_routage_alerte_role_cible_fkey"
            columns: ["role_cible"]
            isOneToOne: false
            referencedRelation: "role"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regle_routage_alerte_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "site"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regle_routage_alerte_utilisateur_id_fkey"
            columns: ["utilisateur_id"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
        ]
      }
      revision_caracteristique: {
        Row: {
          caracteristique_id: string
          categorie: string | null
          critere_attribut: string | null
          designation: string
          id: string
          lsl: number | null
          nominal: number | null
          numero: number
          projet_id: string
          statut: string
          symbole_client: string | null
          type: string
          unite: string | null
          usl: number | null
        }
        ComputedFields: never
        Insert: {
          caracteristique_id: string
          categorie?: string | null
          critere_attribut?: string | null
          designation: string
          id?: string
          lsl?: number | null
          nominal?: number | null
          numero: number
          projet_id: string
          statut: string
          symbole_client?: string | null
          type: string
          unite?: string | null
          usl?: number | null
        }
        Update: {
          caracteristique_id?: string
          categorie?: string | null
          critere_attribut?: string | null
          designation?: string
          id?: string
          lsl?: number | null
          nominal?: number | null
          numero?: number
          projet_id?: string
          statut?: string
          symbole_client?: string | null
          type?: string
          unite?: string | null
          usl?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "revision_caracteristique_caracteristique_id_projet_id_fkey"
            columns: ["caracteristique_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "caracteristique"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      risque: {
        Row: {
          ap: string
          cause_id: string
          d: number
          effet_id: string
          entreprise_id: string
          grille_version_id: string
          id: string
          mode_id: string
          o: number
          projet_id: string
          s: number
          version_id: string
        }
        ComputedFields: never
        Insert: {
          ap: string
          cause_id: string
          d: number
          effet_id: string
          entreprise_id: string
          grille_version_id: string
          id?: string
          mode_id: string
          o: number
          projet_id: string
          s: number
          version_id: string
        }
        Update: {
          ap?: string
          cause_id?: string
          d?: number
          effet_id?: string
          entreprise_id?: string
          grille_version_id?: string
          id?: string
          mode_id?: string
          o?: number
          projet_id?: string
          s?: number
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "risque_cause_id_version_id_fkey"
            columns: ["cause_id", "version_id"]
            isOneToOne: false
            referencedRelation: "cause"
            referencedColumns: ["id", "version_id"]
          },
          {
            foreignKeyName: "risque_effet_id_version_id_fkey"
            columns: ["effet_id", "version_id"]
            isOneToOne: false
            referencedRelation: "effet"
            referencedColumns: ["id", "version_id"]
          },
          {
            foreignKeyName: "risque_grille_version_id_entreprise_id_fkey"
            columns: ["grille_version_id", "entreprise_id"]
            isOneToOne: false
            referencedRelation: "grille_cotation"
            referencedColumns: ["id", "entreprise_id"]
          },
          {
            foreignKeyName: "risque_mode_id_version_id_fkey"
            columns: ["mode_id", "version_id"]
            isOneToOne: false
            referencedRelation: "mode_defaillance"
            referencedColumns: ["id", "version_id"]
          },
          {
            foreignKeyName: "risque_projet_id_entreprise_id_fkey"
            columns: ["projet_id", "entreprise_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id", "entreprise_id"]
          },
          {
            foreignKeyName: "risque_version_id_projet_id_fkey"
            columns: ["version_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "version_document"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      risque_caracteristique: {
        Row: {
          projet_id: string
          revision_caracteristique_id: string
          risque_id: string
        }
        ComputedFields: never
        Insert: {
          projet_id: string
          revision_caracteristique_id: string
          risque_id: string
        }
        Update: {
          projet_id?: string
          revision_caracteristique_id?: string
          risque_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "risque_caracteristique_revision_caracteristique_id_projet__fkey"
            columns: ["revision_caracteristique_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "revision_caracteristique"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "risque_caracteristique_risque_id_projet_id_fkey"
            columns: ["risque_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "risque"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      role: {
        Row: {
          id: string
          libelle: string
        }
        ComputedFields: never
        Insert: {
          id: string
          libelle: string
        }
        Update: {
          id?: string
          libelle?: string
        }
        Relationships: []
      }
      role_permission: {
        Row: {
          permission_id: number
          role_id: string
        }
        ComputedFields: never
        Insert: {
          permission_id: number
          role_id: string
        }
        Update: {
          permission_id?: number
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permission_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permission"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_permission_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "role"
            referencedColumns: ["id"]
          },
        ]
      }
      site: {
        Row: {
          code: string
          entreprise_id: string
          id: string
          nom: string
        }
        ComputedFields: never
        Insert: {
          code: string
          entreprise_id: string
          id?: string
          nom: string
        }
        Update: {
          code?: string
          entreprise_id?: string
          id?: string
          nom?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_entreprise_id_fkey"
            columns: ["entreprise_id"]
            isOneToOne: false
            referencedRelation: "entreprise"
            referencedColumns: ["id"]
          },
        ]
      }
      source_controle: {
        Row: {
          controle_amdec_id: string
          ligne_id: string
          projet_id: string
        }
        ComputedFields: never
        Insert: {
          controle_amdec_id: string
          ligne_id: string
          projet_id: string
        }
        Update: {
          controle_amdec_id?: string
          ligne_id?: string
          projet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "source_controle_controle_amdec_id_projet_id_fkey"
            columns: ["controle_amdec_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "controle_amdec"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "source_controle_ligne_id_projet_id_fkey"
            columns: ["ligne_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "ligne_controle"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      sous_groupe: {
        Row: {
          compteurs_attributs: Json | null
          configuration_id: string
          date_mesure: string
          effectif_inspecte: number
          id: string
          ligne_id: string
          of_id: string
          operation_sync_id: string
          projet_id: string
        }
        ComputedFields: never
        Insert: {
          compteurs_attributs?: Json | null
          configuration_id: string
          date_mesure: string
          effectif_inspecte: number
          id?: string
          ligne_id: string
          of_id: string
          operation_sync_id: string
          projet_id: string
        }
        Update: {
          compteurs_attributs?: Json | null
          configuration_id?: string
          date_mesure?: string
          effectif_inspecte?: number
          id?: string
          ligne_id?: string
          of_id?: string
          operation_sync_id?: string
          projet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sous_groupe_configuration_id_projet_id_fkey"
            columns: ["configuration_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "configuration_spc"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "sous_groupe_ligne_id_projet_id_fkey"
            columns: ["ligne_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "ligne_controle"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "sous_groupe_of_id_projet_id_fkey"
            columns: ["of_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "ordre_fabrication"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "sous_groupe_operation_sync_id_projet_id_fkey"
            columns: ["operation_sync_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "operation_sync"
            referencedColumns: ["uuid", "projet_id"]
          },
        ]
      }
      structure_amdec: {
        Row: {
          element_4m: string | null
          id: string
          libelle: string
          operation_id: string | null
          parent_id: string | null
          projet_id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          element_4m?: string | null
          id?: string
          libelle: string
          operation_id?: string | null
          parent_id?: string | null
          projet_id: string
          version_id: string
        }
        Update: {
          element_4m?: string | null
          id?: string
          libelle?: string
          operation_id?: string | null
          parent_id?: string | null
          projet_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "structure_amdec_operation_id_projet_id_fkey"
            columns: ["operation_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "operation"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "structure_amdec_parent_id_version_id_fkey"
            columns: ["parent_id", "version_id"]
            isOneToOne: false
            referencedRelation: "structure_amdec"
            referencedColumns: ["id", "version_id"]
          },
          {
            foreignKeyName: "structure_amdec_version_id_projet_id_fkey"
            columns: ["version_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "version_document"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
      suivi_spc: {
        Row: {
          caracteristique_id: string
          id: string
          operation_id: string
          poste_id: string
          projet_id: string
          site_id: string
        }
        ComputedFields: never
        Insert: {
          caracteristique_id: string
          id?: string
          operation_id: string
          poste_id: string
          projet_id: string
          site_id: string
        }
        Update: {
          caracteristique_id?: string
          id?: string
          operation_id?: string
          poste_id?: string
          projet_id?: string
          site_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "suivi_spc_caracteristique_id_projet_id_fkey"
            columns: ["caracteristique_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "caracteristique"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "suivi_spc_operation_id_projet_id_fkey"
            columns: ["operation_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "operation"
            referencedColumns: ["id", "projet_id"]
          },
          {
            foreignKeyName: "suivi_spc_poste_id_site_id_fkey"
            columns: ["poste_id", "site_id"]
            isOneToOne: false
            referencedRelation: "poste"
            referencedColumns: ["id", "site_id"]
          },
          {
            foreignKeyName: "suivi_spc_projet_id_site_id_fkey"
            columns: ["projet_id", "site_id"]
            isOneToOne: false
            referencedRelation: "projet"
            referencedColumns: ["id", "site_id"]
          },
        ]
      }
      utilisateur: {
        Row: {
          email: string
          id: string
          nom: string
          statut: string
        }
        ComputedFields: never
        Insert: {
          email: string
          id: string
          nom: string
          statut?: string
        }
        Update: {
          email?: string
          id?: string
          nom?: string
          statut?: string
        }
        Relationships: []
      }
      version_document: {
        Row: {
          amdec_auteur: string | null
          amdec_revision: number
          document_id: string
          fichier: string | null
          id: string
          instantane: Json | null
          numero: number
          projet_id: string
          statut: string
        }
        ComputedFields: never
        Insert: {
          amdec_auteur?: string | null
          amdec_revision?: number
          document_id: string
          fichier?: string | null
          id?: string
          instantane?: Json | null
          numero: number
          projet_id: string
          statut?: string
        }
        Update: {
          amdec_auteur?: string | null
          amdec_revision?: number
          document_id?: string
          fichier?: string | null
          id?: string
          instantane?: Json | null
          numero?: number
          projet_id?: string
          statut?: string
        }
        Relationships: [
          {
            foreignKeyName: "version_document_amdec_auteur_fkey"
            columns: ["amdec_auteur"]
            isOneToOne: false
            referencedRelation: "utilisateur"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "version_document_document_id_projet_id_fkey"
            columns: ["document_id", "projet_id"]
            isOneToOne: false
            referencedRelation: "document"
            referencedColumns: ["id", "projet_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      amdec_lire_normalise: { Args: { p_version: string }; Returns: Json }
      amdec_entrees: {
        Args: { p_projet: string; p_type: string }
        Returns: {
          genre: string
          id: string
          revision: number
          texte: string
          titre: string
        }[]
      }
      amdec_entree_publier: {
        Args: {
          p_genre: string
          p_projet: string
          p_texte: string
          p_titre: string
          p_type: string
        }
        Returns: string
      }
      amdec_ecart_options: { Args: { p_version: string }; Returns: Json }
      amdec_ecart_creer: {
        Args: {
          p_description: string
          p_poste: string
          p_risque: string
          p_version: string
        }
        Returns: string
      }
      amdec_journal: {
        Args: { p_action: string; p_version: string }
        Returns: {
          acteur: string
          apres: Json
          avant: Json
          date_evenement: string
          id: number
          motif: string
        }[]
      }
      amdec_preuve_reserver: {
        Args: {
          p_action: string
          p_nom: string
          p_taille: number
          p_version: string
        }
        Returns: Json
      }
      amdec_preuve_confirmer: { Args: { p_preuve: string }; Returns: undefined }
      amdec_enregistrer: {
        Args: { p_contenu: Json; p_revision: number; p_version: string }
        Returns: undefined
      }
      amdec_responsables: {
        Args: { p_projet: string }
        Returns: {
          id: string
          nom: string
        }[]
      }
      amdec_preuve_lecture: { Args: { p_preuve: string }; Returns: string }
      amdec_preuves_a_purger: {
        Args: Record<PropertyKey, never>
        Returns: {
          chemin: string
          id: string
        }[]
      }
      amdec_workflow: {
        Args: { p_action: string; p_revision: number; p_version: string }
        Returns: string
      }
      amdec_catalogue_lire: {
        Args: { p_projet: string; p_type: string }
        Returns: Json
      }
      amdec_catalogue: {
        Args: {
          p_contenu: Json
          p_genre: string
          p_projet: string
          p_titre: string
          p_type: string
        }
        Returns: string
      }
      amdec_grille: {
        Args: { p_donnees: Json; p_projet: string; p_valider?: string }
        Returns: string
      }
      amdec_creer_etude: {
        Args: {
          p_libelle: string
          p_perimetre: string
          p_processus?: string
          p_projet: string
          p_type: string
        }
        Returns: string
      }
      admin_annuaire: { Args: { p_site: string }; Returns: Json }
      admin_autoriser_invitation: { Args: { p_site: string }; Returns: boolean }
      admin_enregistrer_invitation: {
        Args: {
          p_acteur: string
          p_email: string
          p_session: string
          p_site: string
          p_type: string
        }
        Returns: undefined
      }
      admin_modifier_affectation: {
        Args: {
          p_ajouter: boolean
          p_cible: string
          p_projet: string
          p_role: string
          p_site: string
        }
        Returns: undefined
      }
      admin_modifier_membre: {
        Args: { p_cible: string; p_site: string; p_statut: string }
        Returns: undefined
      }
      autoriser_telechargement: {
        Args: { categorie: string; objet: string }
        Returns: string
      }
      contexte_nexqual: { Args: Record<PropertyKey, never>; Returns: Json }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
