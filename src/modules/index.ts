import { lazy } from 'react';
import {
  Sun, CalendarDays, Lightbulb, FolderHeart, Home, Wallet, UtensilsCrossed, Clapperboard,
  Dumbbell, FileText, Target, Moon, Film, Quote, Settings, Palette, MessageCircleHeart,
} from 'lucide-react';
import type { ModuleDef } from '../core/modules';
import { TASK_WIDGETS } from './taches/widgets';
import { IDEA_WIDGETS } from './idees/widgets';
import { eventSearch, taskSearch } from './taches/search';
import { ideaSearch } from './idees/search';
import { PROJECT_WIDGETS } from './projets/widgets';
import { entrySearch, projectSearch } from './projets/search';
import { MAISON_WIDGETS } from './maison/widgets';
import { choreSearch, productSearch } from './maison/search';
import { BUDGET_WIDGETS } from './budget/widgets';
import { recurringSearch, specialSearch, txSearch } from './budget/search';
import { REPAS_WIDGETS } from './repas/widgets';
import { foodSearch, pantrySearch, recipeSearch } from './repas/search';
import { TIKTOK_WIDGETS } from './tiktok/widgets';
import { tiktokSearch } from './tiktok/search';
import { SPORT_WIDGETS } from './sport/widgets';
import { sportSearch } from './sport/search';
import { ADMIN_WIDGETS } from './admin/widgets';
import { adminSearch } from './admin/search';
import { QUOTE_WIDGETS } from './citations/widgets';
import { quoteSearch } from './citations/search';
import { GOAL_WIDGETS } from './objectifs/widgets';
import { goalSearch } from './objectifs/search';
import { CYCLE_WIDGETS } from './cycle/widgets';
import { FILM_WIDGETS } from './films/widgets';
import { mediaSearch } from './films/search';

export const MODULES: ModuleDef[] = [
  { id: 'accueil', title: "Aujourd'hui", icon: Sun, path: '/', group: 'Quotidien', page: lazy(() => import('./accueil/AccueilPage')) },
  {
    id: 'calendrier', title: 'Tâches & calendrier', icon: CalendarDays, path: '/calendrier', group: 'Quotidien',
    page: lazy(() => import('./taches/CalendarPage')), widgets: TASK_WIDGETS, search: [taskSearch, eventSearch],
  },
  {
    id: 'idees', title: 'Boîte à idées', icon: Lightbulb, path: '/idees', group: 'Quotidien',
    page: lazy(() => import('./idees/IdeesPage')), widgets: IDEA_WIDGETS, search: [ideaSearch],
  },
  {
    id: 'projets', title: 'Projets', icon: FolderHeart, path: '/projets', group: 'Création',
    page: lazy(() => import('./projets/ProjetsPage')), widgets: PROJECT_WIDGETS, search: [projectSearch, entrySearch],
  },
  {
    id: 'tiktok', title: 'TikTok Nostalgie', icon: Clapperboard, path: '/tiktok', group: 'Création',
    page: lazy(() => import('./tiktok/TikTokPage')), widgets: TIKTOK_WIDGETS, search: [tiktokSearch],
  },
  {
    id: 'maison', title: 'Maison & Ménage', icon: Home, path: '/maison', group: 'Foyer',
    page: lazy(() => import('./maison/MaisonPage')), widgets: MAISON_WIDGETS, search: [choreSearch, productSearch],
  },
  {
    id: 'budget', title: 'Budget', icon: Wallet, path: '/budget', group: 'Foyer',
    page: lazy(() => import('./budget/BudgetPage')), widgets: BUDGET_WIDGETS, search: [txSearch, recurringSearch, specialSearch],
  },
  {
    id: 'repas', title: 'Repas & Courses', icon: UtensilsCrossed, path: '/repas', group: 'Foyer',
    page: lazy(() => import('./repas/RepasPage')), widgets: REPAS_WIDGETS, search: [recipeSearch, pantrySearch, foodSearch],
  },
  {
    id: 'admin', title: 'Administratif', icon: FileText, path: '/administratif', group: 'Foyer',
    page: lazy(() => import('./admin/AdminPage')), widgets: ADMIN_WIDGETS, search: [adminSearch],
  },
  {
    id: 'sport', title: 'Sport', icon: Dumbbell, path: '/sport', group: 'Moi',
    page: lazy(() => import('./sport/SportPage')), widgets: SPORT_WIDGETS, search: [sportSearch],
  },
  {
    id: 'objectifs', title: 'Objectifs', icon: Target, path: '/objectifs', group: 'Moi',
    page: lazy(() => import('./objectifs/ObjectifsPage')), widgets: GOAL_WIDGETS, search: [goalSearch],
  },
  // Pas de recherche globale pour le cycle : ces données restent discrètes.
  { id: 'cycle', title: 'Cycle', icon: Moon, path: '/cycle', group: 'Moi', page: lazy(() => import('./cycle/CyclePage')), widgets: CYCLE_WIDGETS },
  {
    id: 'films', title: 'Films & séries', icon: Film, path: '/films', group: 'Moi',
    page: lazy(() => import('./films/FilmsPage')), widgets: FILM_WIDGETS, search: [mediaSearch],
  },
  {
    id: 'citations', title: 'Citations de films', icon: Quote, path: '/citations', group: 'Moi',
    page: lazy(() => import('./citations/CitationsPage')), widgets: QUOTE_WIDGETS, search: [quoteSearch],
  },
  { id: 'personnalisation', title: 'Personnalisation', icon: Palette, path: '/personnalisation', group: 'App', page: lazy(() => import('./personnalisation/PersonnalisationPage')) },
  { id: 'claude', title: 'Échanger avec Claude', icon: MessageCircleHeart, path: '/claude', group: 'App', page: lazy(() => import('./claude/ClaudePage')) },
  { id: 'reglages', title: 'Réglages', icon: Settings, path: '/reglages', group: 'App', page: lazy(() => import('./reglages/ReglagesPage')) },
];

export function findModule(id: string): ModuleDef | undefined {
  return MODULES.find((m) => m.id === id);
}
