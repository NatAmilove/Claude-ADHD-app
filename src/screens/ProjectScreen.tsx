import { useState } from 'react';
import { AutoTextarea } from '../components/AutoTextarea';
import { AreaPicker } from '../components/AreaPicker';
import { BackBar } from '../components/BackBar';
import { Icon } from '../components/Icon';
import { TaskRow } from '../components/TaskRow';
import { useToast } from '../components/Toast';
import type { Project } from '../data/types';
import { isPlannedOn } from '../store/selectors';
import { projectMinutes, projectProgress, projectStages } from '../store/projects';
import { clientNames, fmtHM, fmtMoney } from '../store/work';
import { useStore } from '../store/StoreContext';
import { navigate } from '../lib/router';

/** Projekt („Zjedz słonia po kawałku”): opis, obszary, etapy i czas. */
export function ProjectScreen({ id, today }: { id: string; today: string }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const project = (state.projects ?? []).find((p) => p.id === id);
  const [newStage, setNewStage] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!project) {
    return (
      <main className="screen">
        <BackBar />
        <p className="empty">Tego projektu już nie ma.</p>
        <a className="btn ghost" href="#/inbox">
          Wróć do Skrzynki
        </a>
      </main>
    );
  }

  const save = (patch: Partial<Project>) => dispatch({ type: 'upsert', entity: 'projects', record: { ...project, ...patch } });
  const stages = projectStages(state, id);
  const open = stages.filter((t) => t.status !== 'done');
  const done = stages.filter((t) => t.status === 'done');
  const prog = projectProgress(state, id);
  const minutes = projectMinutes(state, id);
  const closed = !!project.doneAt;

  const addStage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStage.trim()) return;
    // Bez znacznika #obszar w treści – etap dziedziczy obszary projektu.
    dispatch({ type: 'add', text: newStage, projectId: id, areas: project.areas });
    setNewStage('');
  };

  const toggle = (taskId: string, isDone: boolean) => {
    if (isDone) dispatch({ type: 'reopen', id: taskId });
    else {
      dispatch({ type: 'complete', id: taskId });
      toast({ text: 'Etap zrobiony. Kawałek mniej.', actionLabel: 'Cofnij', onAction: () => dispatch({ type: 'reopen', id: taskId }) });
    }
  };

  const remove = () => {
    const snapshot = project;
    const stageIds = state.tasks.filter((t) => t.projectId === id).map((t) => t.id);
    dispatch({ type: 'deleteProject', id });
    navigate({ name: 'inbox' }, { replace: true });
    toast({
      text: stageIds.length ? 'Projekt usunięty. Etapy zostały w Skrzynce jako zadania.' : 'Projekt usunięty.',
      actionLabel: 'Cofnij',
      onAction: () => {
        dispatch({ type: 'restoreProject', project: snapshot, stageIds });
        navigate({ name: 'project', id: snapshot.id });
      },
    });
  };

  return (
    <main className="screen task-screen">
      <BackBar />
      <p className="eyebrow">
        <Icon name="layers" size={14} /> Projekt
      </p>
      <textarea
        className="title-input"
        value={project.name}
        rows={1}
        aria-label="Nazwa projektu"
        onChange={(e) => save({ name: e.target.value.replace(/\n/g, ' ') })}
        onBlur={(e) => !e.target.value.trim() && save({ name: 'Projekt bez nazwy' })}
      />

      <label className="field">
        <span className="field-label">Opis i notatki</span>
        <AutoTextarea
          className="desc-input boxed"
          placeholder="Po co ten projekt, jak ma wyglądać efekt, linki…"
          value={project.description ?? ''}
          rows={3}
          onChange={(e) => save({ description: e.target.value || undefined })}
        />
      </label>

      <AreaPicker value={project.areas ?? []} onChange={(areas) => save({ areas: areas.length ? areas : undefined })} />

      <section className="section" aria-labelledby="stages-head">
        <div className="row between">
          <h2 id="stages-head">Etapy</h2>
          {prog.total > 0 && (
            <span className="muted small">
              {prog.done} z {prog.total}
            </span>
          )}
        </div>
        {prog.total > 0 && (
          <span className="project-bar big" role="progressbar" aria-label="Postęp projektu" aria-valuemin={0} aria-valuemax={prog.total} aria-valuenow={prog.done}>
            <span style={{ width: `${Math.round((prog.done / prog.total) * 100)}%` }} />
          </span>
        )}
        <p className="muted small">Etap to zwykłe zadanie: możesz go zaplanować na dziś, mierzyć mu czas i dodać kroki. Wystarczy myśleć o jednym naraz.</p>

        <div className="list">
          {open.map((t) => (
            <TaskRow
              key={t.id}
              task={t}
              today={today}
              showNextStep
              onToggleDone={() => toggle(t.id, false)}
              actions={
                !isPlannedOn(t, today) ? (
                  <button
                    className="icon-btn tiny"
                    aria-label={`Na dziś: ${t.title}`}
                    title="Na dziś"
                    onClick={() => {
                      dispatch({ type: 'plan', id: t.id, date: today, priority: false });
                      toast({ text: 'Dodane na dziś.', actionLabel: 'Cofnij', onAction: () => dispatch({ type: 'unplan', id: t.id }) });
                    }}
                  >
                    <Icon name="sun" size={18} />
                  </button>
                ) : undefined
              }
            />
          ))}
        </div>

        {!closed && (
          <form className="quick-add small" onSubmit={addStage}>
            <input value={newStage} maxLength={300} placeholder={stages.length ? 'Kolejny etap…' : 'Pierwszy etap, np. Zmierzyć łazienkę'} aria-label="Nowy etap" enterKeyHint="enter" onChange={(e) => setNewStage(e.target.value)} />
            <button type="submit" className="icon-btn primary" aria-label="Dodaj etap" disabled={!newStage.trim()}>
              <Icon name="plus" />
            </button>
          </form>
        )}

        {done.length > 0 && (
          <>
            <button className="link-like small" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)}>
              {showDone ? 'Ukryj zrobione etapy' : `Zrobione etapy (${done.length})`}
            </button>
            {showDone && (
              <div className="list">
                {done.map((t) => (
                  <TaskRow key={t.id} task={t} today={today} onToggleDone={() => toggle(t.id, true)} />
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <details className="section details">
        <summary>Termin, czas i rozliczenie</summary>
        <div className="details-body">
          <div className="field">
            <span className="field-label">Termin</span>
            <div className="row gap">
              <input type="date" className="date-input" aria-label="Termin projektu" value={project.due ?? ''} onChange={(e) => save({ due: e.target.value || undefined })} />
              {project.due && (
                <button className="link-like small" onClick={() => save({ due: undefined })}>
                  Bez terminu
                </button>
              )}
            </div>
          </div>
          <div className="field">
            <span className="field-label">Zmierzony czas</span>
            <p>
              <strong>{fmtHM(minutes)} h</strong>
              {project.rate && minutes > 0 ? <span className="muted"> · {fmtMoney((minutes / 60) * project.rate)}</span> : null}
            </p>
            <a className="small" href="#/time">
              Wpisy i podsumowania w Czasie pracy
            </a>
          </div>
          <ClientFields project={project} onSave={save} clients={clientNames(state)} />
        </div>
      </details>

      <section className="section actions-row">
        {closed ? (
          <button className="btn soft" onClick={() => save({ doneAt: undefined })}>
            Przywróć projekt
          </button>
        ) : (
          <button
            className="btn soft"
            onClick={() => {
              save({ doneAt: new Date().toISOString() });
              toast({ text: 'Projekt zakończony. Dobra robota, kawałek po kawałku.', actionLabel: 'Cofnij', onAction: () => save({ doneAt: undefined }) });
            }}
          >
            <Icon name="check" size={16} /> Projekt zakończony
          </button>
        )}
        {confirmDelete ? (
          <span className="row gap wrap-row">
            <span className="small">Usunąć projekt? Etapy zostaną jako zwykłe zadania, wpisy czasu też zostają.</span>
            <button className="btn ghost small" onClick={remove}>
              Tak, usuń
            </button>
            <button className="btn ghost small" onClick={() => setConfirmDelete(false)}>
              Anuluj
            </button>
          </span>
        ) : (
          <button className="btn ghost" onClick={() => setConfirmDelete(true)}>
            <Icon name="trash" size={16} /> Usuń projekt
          </button>
        )}
      </section>
    </main>
  );
}

function ClientFields({ project, onSave, clients }: { project: Project; onSave: (p: Partial<Project>) => void; clients: string[] }) {
  const [rate, setRate] = useState(project.rate ? String(project.rate).replace('.', ',') : '');
  return (
    <div className="field">
      <span className="field-label">Klient i stawka (opcjonalnie)</span>
      <div className="row gap wrap-row">
        <input
          className="text-input"
          list="project-clients"
          aria-label="Klient"
          placeholder="Klient"
          maxLength={120}
          value={project.client ?? ''}
          onChange={(e) => onSave({ client: e.target.value.trim() ? e.target.value : undefined })}
        />
        <datalist id="project-clients">
          {clients.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <input
          className="mini-input"
          inputMode="decimal"
          aria-label="Stawka za godzinę w złotych"
          placeholder="zł/h"
          value={rate}
          onChange={(e) => {
            setRate(e.target.value);
            const r = parseFloat(e.target.value.replace(',', '.'));
            onSave({ rate: isNaN(r) || r <= 0 ? undefined : r });
          }}
        />
      </div>
      <span className="muted small">Przydaje się przy pracy dla klientów – podsumowanie policzy kwotę.</span>
    </div>
  );
}
