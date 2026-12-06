import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { MODULES } from '..';
import type { ModuleDef } from '../../core/modules';
import { ModuleIcon } from '../../components/ModuleIcon';

const GROUPS: ModuleDef['group'][] = ['Quotidien', 'Création', 'Foyer', 'Moi', 'App'];

export default function MenuPage() {
  return (
    <>
      <h1 className="page-title">Menu</h1>
      {GROUPS.map((g) => (
        <section key={g}>
          <h2 className="section-title">{g}</h2>
          <div className="list">
            {MODULES.filter((m) => m.group === g).map((m, i) => (
              <Link key={m.id} to={m.path} className="list-item">
                <span className={`list-icon ${i % 2 ? 'alt' : ''}`}>
                  <ModuleIcon module={m} size={20} />
                </span>
                <span className="grow">
                  {m.title}
                  {!m.page && <div className="hint">Bientôt</div>}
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
