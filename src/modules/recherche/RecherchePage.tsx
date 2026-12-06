import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Search } from 'lucide-react';
import { MODULES } from '..';
import { normalize, type SearchResult } from '../../core/modules';
import { BackLink } from '../../components/BackLink';

/** Recherche dans tous les modules (tâches, rendez-vous, idées… et les suivants). */
export default function RecherchePage() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<{ label: string; items: SearchResult[] }[]>([]);
  useEffect(() => {
    const n = normalize(q.trim());
    if (n.length < 2) {
      setResults([]);
      return;
    }
    let alive = true;
    const t = setTimeout(async () => {
      const providers = MODULES.flatMap((m) => m.search ?? []);
      const res = await Promise.all(providers.map(async (p) => ({ label: p.label, items: await p.search(n) })));
      if (alive) setResults(res.filter((r) => r.items.length));
    }, 150);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]);
  const tooShort = q.trim().length < 2;
  return (
    <>
      <BackLink to="/" label="Aujourd'hui" />
      <h1 className="page-title">Rechercher</h1>
      <div className="search-box">
        <Search size={20} />
        <input
          className="input input-plain"
          type="search"
          autoFocus
          placeholder="Tâche, rendez-vous, idée…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      {!tooShort && results.length === 0 && <p className="empty">Rien trouvé pour « {q.trim()} ».</p>}
      {results.map((g) => (
        <section key={g.label}>
          <h2 className="section-title">{g.label}</h2>
          <div className="list">
            {g.items.map((r) => (
              <Link key={r.id} to={r.to} className="list-item">
                <span className="grow">
                  {r.title}
                  {r.subtitle && <div className="hint">{r.subtitle}</div>}
                </span>
                <ChevronRight size={18} className="chev" />
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
