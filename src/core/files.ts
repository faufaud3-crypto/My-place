import { useEffect, useState } from 'react';
import { db } from './db';

/** Adresse temporaire pour afficher un fichier stocké localement. */
export function useFileUrl(id: string | undefined): { url: string | null; type: string; name?: string } {
  const [state, setState] = useState<{ url: string | null; type: string; name?: string }>({ url: null, type: '' });
  useEffect(() => {
    if (!id) return;
    let url: string | null = null;
    let alive = true;
    db.files.get(id).then((f) => {
      if (!f || !alive) return;
      url = URL.createObjectURL(f.blob);
      setState({ url, type: f.type, name: f.name });
    });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);
  return state;
}

/** Supprime les fichiers qui ne sont plus utilisés par aucune tâche, idée ni démarche. */
export async function deleteFilesIfUnused(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const used = new Set<string>();
  await db.tasks.each((t) => t.fileIds?.forEach((f) => used.add(f)));
  await db.ideas.each((i) => i.fileIds.forEach((f) => used.add(f)));
  await db.adProcedures.each((a) => {
    a.fileIds.forEach((f) => used.add(f));
    a.docs.forEach((d) => d.fileId && used.add(d.fileId));
  });
  await db.media.each((m) => m.posterId && used.add(m.posterId));
  const toDelete = ids.filter((id) => !used.has(id));
  if (toDelete.length) await db.files.bulkDelete(toDelete);
}
