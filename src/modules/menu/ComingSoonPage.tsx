import { Sprout } from 'lucide-react';
import type { ModuleDef } from '../../core/modules';
import { BackLink } from '../../components/BackLink';

export default function ComingSoonPage({ module }: { module: ModuleDef }) {
  return (
    <>
      <BackLink />
      <h1 className="page-title">{module.title}</h1>
      <div className="card">
        <div className="empty">
          <div className="big">
            <Sprout size={36} color="var(--primary)" />
          </div>
          <strong style={{ color: 'var(--text)' }}>Bientôt ici</strong>
          <p className="small" style={{ margin: '6px 0 0' }}>
            Cette section est en train de pousser tranquillement
            {module.plannedStep != null ? ` (étape ${module.plannedStep})` : ''}.
          </p>
        </div>
      </div>
    </>
  );
}
