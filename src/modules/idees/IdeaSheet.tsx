import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { db as database, newId, nowIso } from '../../core/db';
import { blankProject, isActive, logProject, saveProject, useProjectList } from '../projets/logic';
import { Field } from '../../components/Form';
import { Archive, FolderHeart, Inbox, ListPlus, Trash2 } from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import { Attachments } from '../../components/Attachments';
import { useToast } from '../../components/Toast';
import { db } from '../../core/db';
import { deleteFilesIfUnused } from '../../core/files';
import { today } from '../../core/dates';
import type { Idea } from '../../core/types';
import { TaskSheet } from '../taches/TaskSheet';
import { blankTask } from '../taches/logic';
import { ideaTitle, saveIdea } from './logic';

/** Détail d'une idée : modifier, transformer en tâche, classer, supprimer. */
export function IdeaSheet({ idea, onClose }: { idea: Idea; onClose: () => void }) {
  const [d, setD] = useState<Idea>(() => structuredClone(idea));
  const [toTask, setToTask] = useState(false);
  const [toProject, setToProject] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();

  async function persist(patch: Partial<Idea> = {}) {
    const final = { ...d, ...patch };
    await saveIdea(final);
    const removed = idea.fileIds.filter((f) => !final.fileIds.includes(f));
    await deleteFilesIfUnused(removed);
  }

  if (toTask) {
    const lines = d.text.split('\n');
    return (
      <TaskSheet
        isNew
        task={blankTask({ title: ideaTitle(d), notes: lines.slice(1).join('\n').trim() || undefined, fileIds: d.fileIds, ideaId: d.id, date: today() })}
        onClose={onClose}
        onSaved={async (t) => {
          await saveIdea({ ...d, status: 'classee', taskId: t.id });
          toast('L’idée est devenue une tâche ✨');
        }}
      />
    );
  }

  if (toProject)
    return (
      <IdeaToProject
        idea={d}
        onClose={onClose}
        onDone={(projectId, msg) => {
          toast(msg);
          onClose();
          navigate(`/projets/${projectId}`);
        }}
      />
    );

  return (
    <Sheet
      title="Idée"
      onClose={async () => {
        await persist();
        onClose();
      }}
    >
      <textarea className="input" rows={4} value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })} />
      <div style={{ margin: '12px 0' }}>
        <Attachments ids={d.fileIds} onChange={(ids) => setD({ ...d, fileIds: ids })} />
      </div>
      <div className="list">
        <button className="list-item" onClick={() => setToTask(true)}>
          <span className="list-icon">
            <ListPlus size={20} />
          </span>
          <span className="grow">
            Transformer en tâche
            {d.taskId && <div className="hint">Déjà transformée une fois</div>}
          </span>
        </button>
        <button className="list-item" onClick={() => setToProject(true)}>
          <span className="list-icon alt">
            <FolderHeart size={20} />
          </span>
          <span className="grow">
            Transformer en projet ou l’associer à un projet
            {d.projectId && <div className="hint">Déjà associée à un projet</div>}
          </span>
        </button>
        <button
          className="list-item"
          onClick={async () => {
            const status = d.status === 'inbox' ? 'classee' : 'inbox';
            await persist({ status });
            toast(status === 'classee' ? 'Idée classée' : 'Idée remise dans la boîte');
            onClose();
          }}
        >
          <span className="list-icon">{d.status === 'inbox' ? <Archive size={20} /> : <Inbox size={20} />}</span>
          <span className="grow">{d.status === 'inbox' ? 'Classer (sortir de la boîte de réception)' : 'Remettre dans la boîte de réception'}</span>
        </button>
        <button
          className="list-item danger-text"
          onClick={async () => {
            const snap = structuredClone(idea);
            await db.ideas.delete(idea.id);
            toast('Idée supprimée', { label: 'Annuler', run: () => db.ideas.put(snap).then(() => {}) });
            onClose();
          }}
        >
          <span className="list-icon" style={{ color: 'var(--danger)' }}>
            <Trash2 size={20} />
          </span>
          <span className="grow">Supprimer</span>
        </button>
      </div>
      <button
        className="btn btn-block"
        style={{ marginTop: 16 }}
        onClick={async () => {
          await persist();
          onClose();
        }}
      >
        Enregistrer
      </button>
    </Sheet>
  );
}

/** Créer un projet à partir d'une idée, ou la ranger comme fiche dans un projet existant. */
function IdeaToProject({ idea, onClose, onDone }: { idea: Idea; onClose: () => void; onDone: (projectId: string, msg: string) => void }) {
  const projects = useProjectList().filter((p) => isActive(p.status));
  const [projectId, setProjectId] = useState(projects[0]?.id ?? '');
  const [sectionId, setSectionId] = useState('');
  const [sections, setSections] = useState<{ id: string; name: string }[]>([]);

  async function loadSections(pid: string) {
    setProjectId(pid);
    const p = await database.projects.get(pid);
    setSections(p?.sections ?? []);
    setSectionId(p?.sections[0]?.id ?? '');
  }
  useEffect(() => {
    if (projects[0]) loadSections(projects[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects.length]);

  async function createProject() {
    const lines = idea.text.split('\n');
    const p = blankProject({ name: ideaTitle(idea), description: lines.slice(1).join('\n').trim() || undefined, fileIds: idea.fileIds, status: 'idee' });
    await saveProject(p);
    await logProject(p.id, 'Créé à partir d’une idée');
    await saveIdea({ ...idea, status: 'classee', projectId: p.id });
    onDone(p.id, 'Ton idée est devenue un projet ✨');
  }
  async function attach() {
    if (!projectId || !sectionId) return;
    const now = nowIso();
    await database.projectEntries.add({
      id: newId(), projectId, sectionId, title: ideaTitle(idea), content: idea.text, fileIds: idea.fileIds, validated: false, createdAt: now, updatedAt: now,
    });
    await logProject(projectId, `Idée ajoutée : ${ideaTitle(idea)}`);
    await saveIdea({ ...idea, status: 'classee', projectId });
    onDone(projectId, 'Idée rangée dans le projet');
  }

  return (
    <Sheet title="Idée → projet" onClose={onClose}>
      <button className="btn btn-block" onClick={createProject}>
        Créer un nouveau projet avec cette idée
      </button>
      {projects.length > 0 && (
        <>
          <h3 className="section-title">Ou la ranger dans un projet</h3>
          <Field label="Projet">
            <select className="input" value={projectId} onChange={(e) => loadSections(e.target.value)}>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Section">
            <select className="input" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <button className="btn btn-soft btn-block" onClick={attach} disabled={!sectionId}>
            Ranger comme fiche dans ce projet
          </button>
        </>
      )}
    </Sheet>
  );
}
