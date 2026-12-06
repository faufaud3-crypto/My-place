import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';

export function BackLink({ to = '/menu', label = 'Menu' }: { to?: string; label?: string }) {
  return (
    <Link to={to} className="back">
      <ChevronLeft size={22} /> {label}
    </Link>
  );
}
