import { db, newId, nowIso } from '../../core/db';
import type { Idea } from '../../core/types';

export async function addIdea(text: string, fileIds: string[]): Promise<Idea> {
  const now = nowIso();
  const idea: Idea = { id: newId(), text: text.trim(), fileIds, status: 'inbox', createdAt: now, updatedAt: now };
  await db.ideas.add(idea);
  return idea;
}

export async function saveIdea(i: Idea): Promise<void> {
  await db.ideas.put({ ...i, updatedAt: nowIso() });
}

/** Titre court tiré du texte de l'idée. */
export function ideaTitle(i: Idea): string {
  const first = i.text.split('\n')[0].trim();
  if (!first) return i.fileIds.length ? 'Idée en image' : 'Idée';
  return first.length > 80 ? first.slice(0, 77) + '…' : first;
}
