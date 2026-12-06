import { useEffect, useState } from 'react';
import { Link, Route, Routes, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Search, Settings2, ShoppingBasket } from 'lucide-react';
import { db } from '../../core/db';
import type { Chore, HouseProduct } from '../../core/types';
import { Segmented } from '../../components/Form';
import { ShoppingSheet } from '../courses/ShoppingSheet';
import { useShopping } from '../courses/logic';
import { ChoreSheet } from './ChoreSheet';
import { ChoresTab } from './ChoresTab';
import { HistoryTab } from './HistoryTab';
import { PlanningTab } from './PlanningTab';
import { ProductSheet, ProductsTab, blankProduct } from './ProductsTab';
import { blankChore, usePeople, useRooms } from './logic';
import MaisonReglages from './MaisonReglages';

export default function MaisonPage() {
  return (
    <Routes>
      <Route index element={<Maison />} />
      <Route path="reglages" element={<MaisonReglages />} />
    </Routes>
  );
}

type Tab = 'planning' | 'taches' | 'produits' | 'historique';

function Maison() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('maison.tab') as Tab) || 'planning');
  const [chore, setChore] = useState<{ c: Chore; isNew?: boolean } | null>(null);
  const [product, setProduct] = useState<{ p: HouseProduct; isNew?: boolean } | null>(null);
  const [shopping, setShopping] = useState(false);
  const chores = useLiveQuery(() => db.chores.toArray(), []);
  const rooms = useRooms();
  const people = usePeople();
  const toBuy = (useShopping() ?? []).filter((i) => !i.done).length;

  const changeTab = (t: Tab) => {
    sessionStorage.setItem('maison.tab', t);
    setTab(t);
  };

  // Liens directs (recherche, accueil) : ?tache=… ?produit=… ?courses=1
  useEffect(() => {
    const t = params.get('tache');
    const p = params.get('produit');
    if (t) db.chores.get(t).then((c) => c && setChore({ c }));
    if (p) {
      changeTab('produits');
      db.products.get(p).then((x) => x && setProduct({ p: x }));
    }
    if (params.get('courses')) setShopping(true);
    if (t || p || params.get('courses')) setParams({}, { replace: true });
  }, [params, setParams]);

  if (!chores || !rooms) return null;
  const sorted = [...chores].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Maison</h1>
        <div className="head-actions">
          <Link to="/recherche" className="icon-btn" aria-label="Rechercher">
            <Search size={20} />
          </Link>
          <button className="icon-btn badge-btn" aria-label="Liste de courses" onClick={() => setShopping(true)}>
            <ShoppingBasket size={20} />
            {toBuy > 0 && <span className="badge">{toBuy}</span>}
          </button>
          <Link to="/maison/reglages" className="icon-btn" aria-label="Réglages de la maison">
            <Settings2 size={20} />
          </Link>
          <button
            className="icon-btn icon-btn-primary"
            aria-label={tab === 'produits' ? 'Nouveau produit' : 'Nouvelle tâche ménagère'}
            onClick={() => (tab === 'produits' ? setProduct({ p: blankProduct(), isNew: true }) : setChore({ c: blankChore(), isNew: true }))}
          >
            <Plus size={22} />
          </button>
        </div>
      </div>

      <div className="tabs-scroll">
        <Segmented
          label="Onglets"
          value={tab}
          onChange={changeTab}
          options={[
            { id: 'planning', label: 'Planning' },
            { id: 'taches', label: 'Tâches' },
            { id: 'produits', label: 'Produits' },
            { id: 'historique', label: 'Historique' },
          ]}
        />
      </div>

      {tab === 'planning' && <PlanningTab chores={sorted} rooms={rooms} people={people} onOpen={(c) => setChore({ c })} />}
      {tab === 'taches' && (
        <ChoresTab chores={sorted} rooms={rooms} people={people} onOpen={(c) => setChore({ c })} onNew={(c) => setChore({ c, isNew: true })} />
      )}
      {tab === 'produits' && <ProductsTab onOpen={(p) => setProduct({ p })} onNew={() => setProduct({ p: blankProduct(), isNew: true })} />}
      {tab === 'historique' && <HistoryTab rooms={rooms} people={people} />}

      {chore && <ChoreSheet key={chore.c.id} chore={chore.c} isNew={chore.isNew} onClose={() => setChore(null)} />}
      {product && <ProductSheet key={product.p.id} product={product.p} isNew={product.isNew} onClose={() => setProduct(null)} />}
      {shopping && <ShoppingSheet onClose={() => setShopping(false)} />}
    </>
  );
}
