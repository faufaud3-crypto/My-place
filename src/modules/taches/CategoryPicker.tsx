import { Link } from 'react-router-dom';
import { Chip } from '../../components/Form';
import { useCategories } from './logic';

export function CategoryPicker({ value, onChange }: { value: string | null | undefined; onChange: (id: string | null) => void }) {
  const cats = useCategories();
  return (
    <div className="chips">
      <Chip active={!value} onClick={() => onChange(null)}>
        Aucune
      </Chip>
      {cats.map((c) => (
        <Chip key={c.id} active={value === c.id} color={c.color} onClick={() => onChange(c.id)}>
          {c.name}
        </Chip>
      ))}
      <Link to="/reglages/categories" className="chip chip-link">
        Modifier…
      </Link>
    </div>
  );
}
