import type { ComponentType, LazyExoticComponent } from 'react';
import type { LucideIcon } from 'lucide-react';

/**
 * Chaque module de l'app se décrit ici. Ajouter un module = ajouter une entrée
 * dans src/modules/index.ts, sans toucher au reste.
 * (Les widgets d'accueil et la recherche s'ajouteront à cette fiche à l'étape 1.)
 */
export interface ModuleDef {
  id: string;
  title: string;
  icon: LucideIcon;
  /** Adresse de la page (ex. '/budget'). */
  path: string;
  /** Groupe affiché dans le menu. */
  group: 'Quotidien' | 'Création' | 'Foyer' | 'Moi' | 'App';
  /** Page du module ; absente tant que le module n'est pas construit. */
  page?: LazyExoticComponent<ComponentType>;
  /** Étape de construction prévue (affichée tant que la page n'existe pas). */
  plannedStep?: number;
}
