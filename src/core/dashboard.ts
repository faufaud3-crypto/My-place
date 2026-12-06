import { useLiveQuery } from 'dexie-react-hooks';
import { db, getKV, setKV } from './db';
import type { WidgetDef } from './modules';

export interface DashboardLayout {
  order: string[];
  hidden: string[];
  simplified: boolean;
  options: Record<string, Record<string, boolean>>;
}

const KEY = 'dashboard';
const EMPTY: DashboardLayout = { order: [], hidden: [], simplified: false, options: {} };

export function useDashboard(): DashboardLayout | undefined {
  const r = useLiveQuery(async () => ({ row: await db.kv.get(KEY) }), []);
  if (!r) return undefined;
  return { ...EMPTY, ...((r.row?.value as Partial<DashboardLayout>) ?? {}) };
}

export async function updateDashboard(patch: Partial<DashboardLayout>): Promise<void> {
  const cur = await getKV<Partial<DashboardLayout>>(KEY, {});
  await setKV(KEY, { ...EMPTY, ...cur, ...patch });
}

/** Ordre complet des widgets : ceux choisis d'abord, puis les nouveaux (modules ajoutés plus tard). */
export function resolveLayout(all: WidgetDef[], layout: DashboardLayout) {
  const ids = all.map((w) => w.id);
  const order = [...layout.order.filter((id) => ids.includes(id)), ...ids.filter((id) => !layout.order.includes(id))];
  const isVisible = (w: WidgetDef) =>
    layout.order.includes(w.id) || layout.hidden.includes(w.id) ? !layout.hidden.includes(w.id) : w.defaultVisible;
  const options = (w: WidgetDef) =>
    Object.fromEntries((w.options ?? []).map((o) => [o.id, layout.options[w.id]?.[o.id] ?? o.default]));
  return {
    ordered: order.map((id) => all.find((w) => w.id === id)!),
    isVisible,
    options,
  };
}
