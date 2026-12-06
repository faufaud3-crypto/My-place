import { Link } from 'react-router-dom';
import { Heart, Quote as QuoteIcon, Shuffle } from 'lucide-react';
import type { WidgetDef } from '../../core/modules';
import { drawAnother, quoteOfDay, quoteSource, updateQuotePrefs, useQuotes } from './logic';

function QuoteWidget() {
  const data = useQuotes();
  if (!data) return null;
  const q = quoteOfDay(data.list, data.prefs);
  if (!q) return null;
  const fav = data.prefs.favs.includes(q.id);
  return (
    <section className="widget card qt-widget">
      <div className="widget-head">
        <QuoteIcon size={18} />
        <h2>Citation du jour</h2>
        <Link className="link-btn" to="/citations">Toutes</Link>
      </div>
      <blockquote className="qt-text">« {q.text} »</blockquote>
      <div className="row-inline" style={{ gap: 4 }}>
        <span className="hint small grow">{quoteSource(q)}</span>
        <button className="icon-btn" aria-label={fav ? 'Retirer des favorites' : 'Ajouter aux favorites'} aria-pressed={fav} onClick={() => updateQuotePrefs((p) => ({ favs: fav ? p.favs.filter((x) => x !== q.id) : [...p.favs, q.id] }))}>
          <Heart size={18} fill={fav ? 'currentColor' : 'none'} />
        </button>
        <button className="icon-btn" aria-label="Une autre citation" onClick={() => drawAnother(data.list, q)}><Shuffle size={18} /></button>
      </div>
    </section>
  );
}

export const QUOTE_WIDGETS: WidgetDef[] = [
  { id: 'citation-jour', title: 'Citation du jour', description: 'Une réplique de film différente chaque jour.', component: QuoteWidget, defaultVisible: true, essential: true },
];
