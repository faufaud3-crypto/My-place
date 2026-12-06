import { useLiveQuery } from 'dexie-react-hooks';
import { db, newId, nowIso } from '../../core/db';
import type { ShoppingItem } from '../../core/types';

/**
 * Liste de courses partagée par les modules (Maison aujourd'hui, Repas & Courses
 * plus tard, qui y ajoutera magasins et prix).
 */
export function useShopping(): ShoppingItem[] | undefined {
  return useLiveQuery(() => db.shopping.orderBy('createdAt').toArray(), []);
}

/** Ajoute un article (sans doublon : un article encore à acheter n'est pas ajouté deux fois). */
export async function addToShopping(name: string, opts: Partial<ShoppingItem> = {}): Promise<boolean> {
  const clean = name.trim();
  if (!clean) return false;
  const all = (await db.shopping.toArray()).filter((i) => !i.done);
  const dup = all.find((i) => (opts.productId && i.productId === opts.productId) || i.name.toLowerCase() === clean.toLowerCase());
  if (dup) return false;
  await db.shopping.add({ id: newId(), name: clean, done: false, createdAt: nowIso(), ...opts });
  return true;
}

export async function setShoppingDone(item: ShoppingItem, done: boolean): Promise<void> {
  await db.shopping.update(item.id, { done });
}

export async function removeShopping(item: ShoppingItem): Promise<void> {
  await db.shopping.delete(item.id);
}

export async function clearDoneShopping(): Promise<ShoppingItem[]> {
  const done = (await db.shopping.toArray()).filter((i) => i.done);
  await db.shopping.bulkDelete(done.map((i) => i.id));
  return done;
}
