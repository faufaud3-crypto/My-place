import type { ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../core/db';
import { ProjectsCtx, projectColor, type ProjectLite } from './logic';

export function ProjectsProvider({ children }: { children: ReactNode }) {
  const list: ProjectLite[] =
    useLiveQuery(async () => (await db.projects.toArray()).map((p) => ({ id: p.id, name: p.name, color: projectColor(p), status: p.status })), []) ?? [];
  return <ProjectsCtx.Provider value={list}>{children}</ProjectsCtx.Provider>;
}
