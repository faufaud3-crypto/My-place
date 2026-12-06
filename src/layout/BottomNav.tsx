import { NavLink } from 'react-router-dom';
import { LayoutGrid } from 'lucide-react';
import { MODULES } from '../modules';
import { useSettings } from '../core/settings';
import { ModuleIcon } from '../components/ModuleIcon';

const SHORT: Record<string, string> = {
  calendrier: 'Calendrier', idees: 'Idées', projets: 'Projets', maison: 'Maison', budget: 'Budget',
  reglages: 'Réglages', personnalisation: 'Style', claude: 'Claude',
};

export function BottomNav() {
  const { nav } = useSettings();
  const home = MODULES.find((m) => m.id === 'accueil')!;
  const middle = nav.map((id) => MODULES.find((m) => m.id === id && m.page)).filter((m) => !!m).slice(0, 3);
  return (
    <nav className="bottom-nav" aria-label="Navigation principale">
      <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : '')}>
        <ModuleIcon module={home} size={24} />
        <span>Aujourd'hui</span>
      </NavLink>
      {middle.map((m) => (
        <NavLink key={m!.id} to={m!.path} className={({ isActive }) => (isActive ? 'active' : '')}>
          <ModuleIcon module={m!} size={24} />
          <span>{SHORT[m!.id] ?? m!.title}</span>
        </NavLink>
      ))}
      <NavLink to="/menu" className={({ isActive }) => (isActive ? 'active' : '')}>
        <LayoutGrid size={24} strokeWidth={1.8} />
        <span>Menu</span>
      </NavLink>
    </nav>
  );
}
