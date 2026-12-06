import type { ReactNode } from 'react';
import { useFileUrl } from '../../core/files';
import type { Project } from '../../core/types';
import { coverStyle } from './logic';

export function ProjectCover({ project, className, children }: { project: Pick<Project, 'cover'>; className?: string; children?: ReactNode }) {
  const { url } = useFileUrl(project.cover.kind === 'image' ? project.cover.value : undefined);
  return (
    <div className={`cover ${className ?? ''}`} style={coverStyle(project, url)}>
      {children}
    </div>
  );
}
