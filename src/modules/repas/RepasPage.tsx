import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, Settings2 } from 'lucide-react';
import { db } from '../../core/db';
import type { Food, PantryItem, Receipt, Recipe } from '../../core/types';
import { Segmented } from '../../components/Form';
import { useShopping } from '../courses/logic';
import { blankFood, blankPantry, blankRecipe } from './logic';
import { PlanningTab } from './PlanningTab';
import { RecipesTab } from './RecipesTab';
import { RecipeSheet } from './RecipeSheet';
import { RecipeView } from './RecipeView';
import { PantryTab, PantrySheet, CookableSheet } from './PantryTab';
import { ShoppingList } from './ShoppingList';
import { FoodSheet, PricesTab, ReceiptSheet, blankReceipt } from './PricesTab';
import { RepasReglagesSheet } from './RepasReglages';

type Tab = 'planning' | 'recettes' | 'placards' | 'courses' | 'prix';

export default function RepasPage() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('repas.tab') as Tab) || 'planning');
  const [view, setView] = useState<Recipe | null>(null);
  const [editRecipe, setEditRecipe] = useState<{ r: Recipe; isNew?: boolean } | null>(null);
  const [pantry, setPantry] = useState<{ p: PantryItem; isNew?: boolean } | null>(null);
  const [food, setFood] = useState<{ f: Food; isNew?: boolean } | null>(null);
  const [receipt, setReceipt] = useState<{ r: Receipt; isNew?: boolean } | null>(null);
  const [cook, setCook] = useState(false);
  const [prefs, setPrefs] = useState(false);
  const toBuy = (useShopping() ?? []).filter((i) => !i.done).length;

  const changeTab = (t: Tab) => {
    sessionStorage.setItem('repas.tab', t);
    setTab(t);
  };

  // Liens directs (recherche, accueil) : ?recette= ?placard= ?aliment= ?ticket= ?courses=1 ?cuisiner=1 ?planning=1
  useEffect(() => {
    const get = (k: string) => params.get(k);
    if (!['recette', 'placard', 'aliment', 'ticket', 'courses', 'cuisiner', 'planning'].some(get)) return;
    if (get('recette')) db.recipes.get(get('recette')!).then((r) => r && setView(r));
    if (get('placard')) {
      changeTab('placards');
      db.pantry.get(get('placard')!).then((p) => p && setPantry({ p }));
    }
    if (get('aliment')) {
      changeTab('prix');
      db.foods.get(get('aliment')!).then((f) => f && setFood({ f }));
    }
    if (get('ticket')) {
      changeTab('prix');
      db.receipts.get(get('ticket')!).then((r) => r && setReceipt({ r }));
    }
    if (get('courses')) changeTab('courses');
    if (get('planning')) changeTab('planning');
    if (get('cuisiner')) setCook(true);
    setParams({}, { replace: true });
  }, [params, setParams]);

  function add() {
    if (tab === 'recettes' || tab === 'planning') setEditRecipe({ r: blankRecipe(), isNew: true });
    else if (tab === 'placards') setPantry({ p: blankPantry(), isNew: true });
    else if (tab === 'prix') setReceipt({ r: blankReceipt(), isNew: true });
  }

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Repas</h1>
        <div className="head-actions">
          <Link to="/recherche" className="icon-btn" aria-label="Rechercher">
            <Search size={20} />
          </Link>
          <button className="icon-btn" aria-label="Réglages des repas" onClick={() => setPrefs(true)}>
            <Settings2 size={20} />
          </button>
          {tab !== 'courses' && (
            <button
              className="icon-btn icon-btn-primary"
              aria-label={tab === 'placards' ? 'Ajouter aux placards' : tab === 'prix' ? 'Saisir un ticket' : 'Nouvelle recette'}
              onClick={add}
            >
              <Plus size={22} />
            </button>
          )}
        </div>
      </div>

      <div className="tabs-scroll">
        <Segmented
          label="Onglets"
          value={tab}
          onChange={changeTab}
          options={[
            { id: 'planning', label: 'Planning' },
            { id: 'recettes', label: 'Recettes' },
            { id: 'placards', label: 'Placards' },
            { id: 'courses', label: toBuy ? `Courses (${toBuy})` : 'Courses' },
            { id: 'prix', label: 'Prix & tickets' },
          ]}
        />
      </div>

      {tab === 'planning' && <PlanningTab onOpenRecipe={setView} onGoShopping={() => changeTab('courses')} />}
      {tab === 'recettes' && <RecipesTab onOpen={setView} onNew={() => setEditRecipe({ r: blankRecipe(), isNew: true })} onCook={() => setCook(true)} />}
      {tab === 'placards' && <PantryTab onOpen={(p) => setPantry({ p })} onCook={() => setCook(true)} />}
      {tab === 'courses' && <ShoppingList onOpenReceipt={(r) => setReceipt({ r })} />}
      {tab === 'prix' && (
        <PricesTab
          onOpenFood={(f) => setFood({ f })}
          onNewFood={() => setFood({ f: blankFood(), isNew: true })}
          onOpenReceipt={(r) => setReceipt({ r })}
          onNewReceipt={() => setReceipt({ r: blankReceipt(), isNew: true })}
        />
      )}

      {view && (
        <RecipeView
          key={view.id}
          recipeId={view.id}
          onClose={() => setView(null)}
          onEdit={(r) => {
            setView(null);
            setEditRecipe({ r });
          }}
        />
      )}
      {editRecipe && (
        <RecipeSheet
          key={editRecipe.r.id}
          recipe={editRecipe.r}
          isNew={editRecipe.isNew}
          onClose={(saved) => {
            setEditRecipe(null);
            if (saved) setView(saved);
          }}
        />
      )}
      {pantry && <PantrySheet key={pantry.p.id} item={pantry.p} isNew={pantry.isNew} onClose={() => setPantry(null)} />}
      {food && <FoodSheet key={food.f.id} food={food.f} isNew={food.isNew} onClose={() => setFood(null)} />}
      {receipt && <ReceiptSheet key={receipt.r.id} receipt={receipt.r} isNew={receipt.isNew} onClose={() => setReceipt(null)} />}
      {cook && (
        <CookableSheet
          onClose={() => setCook(false)}
          onOpen={(r) => {
            setCook(false);
            setView(r);
          }}
        />
      )}
      {prefs && <RepasReglagesSheet onClose={() => setPrefs(false)} />}
    </>
  );
}
