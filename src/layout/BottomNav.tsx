import { NavLink } from 'react-router-dom';
import { Sun, CalendarDays, FolderHeart, LayoutGrid } from 'lucide-react';

const ITEMS = [
  { to: '/', label: "Aujourd'hui", icon: Sun, end: true },
  { to: '/calendrier', label: 'Calendrier', icon: CalendarDays },
  { to: '/projets', label: 'Projets', icon: FolderHeart },
  { to: '/menu', label: 'Menu', icon: LayoutGrid },
];

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Navigation principale">
      {ITEMS.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
          <Icon size={24} strokeWidth={1.8} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
