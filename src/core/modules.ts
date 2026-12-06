import type { ComponentType, LazyExoticComponent } from 'react';
import type { LucideIcon } from 'lucide-react';

/** Propriétés reçues par un widget de l'accueil. */
export interface WidgetProps {
  /** Réglages choisis pour ce widget (ex. « afficher les tâches faites »). */
  options: Record<string, boolean>;
  /** Mode « Journée simplifiée » actif. */
  simplified: boolean;
}

export interface WidgetDef {
  id: string;
  title: string;
  description: string;
  component: ComponentType<WidgetProps>;
  /** Visible par défaut sur l'accueil. */
  defaultVisible: boolean;
  /** Affiché en mode « Journée simplifiée ». */
  essential?: boolean;
  options?: { id: string; label: string; default: boolean }[];
}

export interface SearchResult {
  id: string;
  title: string;
  subtitle?: string;
  /** Adresse à ouvrir (la page concernée ouvre l'élément). */
  to: string;
}

export interface SearchProvider {
  label: string;
  search: (normalizedQuery: string) => Promise<SearchResult[]>;
}

/**
 * Chaque module de l'app se décrit ici. Ajouter un module = ajouter une entrée
 * dans src/modules/index.ts : ses pages, ses widgets d'accueil, sa recherche.
 */
export interface ModuleDef {
  id: string;
  title: string;
  icon: LucideIcon;
  path: string;
  group: 'Quotidien' | 'Création' | 'Foyer' | 'Moi' | 'App';
  page?: LazyExoticComponent<ComponentType>;
  plannedStep?: number;
  widgets?: WidgetDef[];
  search?: SearchProvider[];
}

/** Texte en minuscules sans accents, pour la recherche. */
export function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
