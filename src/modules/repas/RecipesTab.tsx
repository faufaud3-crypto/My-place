import { useState } from 'react';
import { ChefHat, Clock, Search } from 'lucide-react';
import { useFileUrl } from '../../core/files';
import { normalize } from '../../core/modules';
import type { Recipe } from '../../core/types';
import { Chip } from '../../components/Form';
import { formatMinutes } from '../taches/logic';
import { money } from '../budget/logic';
import { STORES, recipeCost, useFoods, useRecipes, useRepasPrefs } from './logic';

export function RecipeThumb({ recipe, size = 52 }: { recipe: Pick<Recipe, 'emoji' | 'photoId'>; size?: number }) {
  const { url } = useFileUrl(recipe.photoId ?? undefined);
  return (
    <div className="recipe-thumb" style={{ width: size, height: size, fontSize: size * 0.5 }}>
      {url ? <img src={url} alt="" /> : recipe.emoji}
    </div>
  );
}

export function RecipesTab({ onOpen, onNew, onCook }: { onOpen: (r: Recipe) => void; onNew: () => void; onCook: () => void }) {
  const recipes = useRecipes();
  const foods = useFoods() ?? [];
  const prefs = useRepasPrefs();
  const [q, setQ] = useState('');
  const [tag, setTag] = useState<string>('toutes');
  if (!recipes) return null;
  const tags = [...new Set(recipes.flatMap((r) => r.tags))].sort();
  const shown = recipes
    .filter((r) => (tag === 'toutes' ? true : tag === 'favorites' ? r.favorite : r.tags.includes(tag)))
    .filter((r) => !q || normalize([r.name, ...r.tags, ...r.ingredients.map((i) => i.name)].join(' ')).includes(normalize(q)))
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name));
  const cur = STORES[prefs.store].currency;

  return (
    <>
      <button className="card card-soft cook-card" onClick={onCook}>
        <ChefHat size={22} />
        <div className="grow">
          <strong>Que puis-je cuisiner ?</strong>
          <div className="hint small">Selon ce qu’il y a dans tes placards, ton frigo et ton congélateur.</div>
        </div>
      </button>

      {recipes.length === 0 ? (
        <div className="empty">
          <div className="big">🍲</div>
          <p>Ta bibliothèque de recettes est vide.</p>
          <button className="btn" onClick={onNew}>Ajouter ma première recette</button>
          <p className="hint small" style={{ marginTop: 12 }}>
            Astuce : Claude peut aussi t’écrire une recette au format My Place (Menu → Échanger avec Claude).
          </p>
        </div>
      ) : (
        <>
          <div className="search-box" style={{ marginBottom: 10 }}>
            <Search size={18} />
            <input className="input input-plain grow" placeholder="Chercher une recette, un ingrédient…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="chips chips-scroll" style={{ marginBottom: 12 }}>
            <Chip active={tag === 'toutes'} onClick={() => setTag('toutes')}>Toutes</Chip>
            <Chip active={tag === 'favorites'} onClick={() => setTag('favorites')}>★ Favorites</Chip>
            {tags.map((t) => <Chip key={t} active={tag === t} onClick={() => setTag(t)}>{t}</Chip>)}
          </div>
          {shown.length === 0 && <p className="empty">Aucune recette ne correspond.</p>}
          <div className="list">
            {shown.map((r) => {
              const time = (r.prepMin ?? 0) + (r.cookMin ?? 0);
              const c = recipeCost(r, r.servings, foods, prefs.store, prefs.staples);
              return (
                <button key={r.id} className="list-item" onClick={() => onOpen(r)}>
                  <RecipeThumb recipe={r} />
                  <div className="grow">
                    <div className="task-title">{r.name}{r.favorite && <span className="fav"> ★</span>}</div>
                    <div className="task-meta">
                      {time > 0 && <span><Clock size={13} /> {formatMinutes(time)}</span>}
                      <span>{r.servings} pers.</span>
                      {c.total > 0 && <span>≈ {money(c.total / r.servings, cur)} / pers.</span>}
                      {r.tags.slice(0, 2).map((t) => <span key={t}>{t}</span>)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
