import { Link } from 'react-router-dom';
import { Sheet } from '../../components/Sheet';
import { ShoppingList } from '../repas/ShoppingList';

/** La liste de courses complète (prix, total estimé, ticket), ouverte depuis la Maison. */
export function ShoppingSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Liste de courses" onClose={onClose}>
      <ShoppingList />
      <p className="hint small" style={{ marginTop: 14, textAlign: 'center' }}>
        <Link to="/repas?courses=1" onClick={onClose}>Ouvrir dans Repas & Courses</Link>
      </p>
    </Sheet>
  );
}
