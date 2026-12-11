import type { AppData, DateStr, Project, TimeEntry } from '../data/types';
import { addDays, toDateStr } from '../lib/date';
import { newId } from '../lib/id';

// Moduł Praca: wpisy czasu, projekty, klienci i podsumowania (na wzór Toggla).

/** „1:05” (godziny:minuty) – do list i podsumowań. */
export function fmtHM(min: number): string {
  const m = Math.max(0, Math.round(min));
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}

/** „0:12:34” – licznik stopera. */
export function fmtElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Godzina „HH:MM” z ISO, w czasie lokalnym. */
export const hhmm = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export const entryDay = (e: TimeEntry): DateStr => toDateStr(new Date(e.start));

export const activeProjects = (state: AppData): Project[] =>
  [...(state.projects ?? [])].filter((p) => !p.archived && !p.doneAt).sort((a, b) => (a.client ?? '').localeCompare(b.client ?? '', 'pl') || a.name.localeCompare(b.name, 'pl'));

export const projectLabel = (p: Project | undefined) => (p ? (p.client ? `${p.name} · ${p.client}` : p.name) : 'Bez projektu');

/** Klienci już wpisani w projektach – podpowiedzi przy dodawaniu kolejnego projektu. */
export const clientNames = (state: AppData): string[] =>
  [...new Set((state.projects ?? []).map((p) => p.client?.trim()).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b, 'pl'));

export function newProject(name: string, client?: string, rate?: number): Project {
  const at = new Date().toISOString();
  return { id: newId(), name: name.trim(), client: client?.trim() || undefined, rate: rate && rate > 0 ? rate : undefined, createdAt: at, updatedAt: at };
}

/** Wpis dodany ręcznie: dzień, godzina od–do (koniec po północy przechodzi na następny dzień). */
export function manualEntry(day: DateStr, from: string, to: string, text: string, projectId?: string, id = newId()): TimeEntry | null {
  const start = new Date(`${day}T${from}`);
  let end = new Date(`${day}T${to}`);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return null;
  if (end <= start) end = new Date(end.getTime() + 864e5);
  const minutes = Math.round((end.getTime() - start.getTime()) / 60_000);
  if (minutes < 1) return null;
  const at = new Date().toISOString();
  return { id, start: start.toISOString(), end: end.toISOString(), minutes, text: text.trim() || 'Praca', projectId, createdAt: at, updatedAt: at };
}

export type Period = 'week' | 'lastWeek' | 'month' | 'lastMonth';
export const PERIODS: { id: Period; label: string }[] = [
  { id: 'week', label: 'Ten tydzień' },
  { id: 'lastWeek', label: 'Poprzedni tydzień' },
  { id: 'month', label: 'Ten miesiąc' },
  { id: 'lastMonth', label: 'Poprzedni miesiąc' },
];

/** Zakres dni [od, do] włącznie. Tydzień zaczyna się w poniedziałek. */
export function periodRange(p: Period, today: DateStr): [DateStr, DateStr] {
  const d = new Date(`${today}T12:00`);
  if (p === 'week' || p === 'lastWeek') {
    const monday = addDays(today, -((d.getDay() + 6) % 7) - (p === 'lastWeek' ? 7 : 0));
    return [monday, addDays(monday, 6)];
  }
  const first = new Date(d.getFullYear(), d.getMonth() - (p === 'lastMonth' ? 1 : 0), 1, 12);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0, 12);
  return [toDateStr(first), toDateStr(last)];
}

export const inRange = (e: TimeEntry, [from, to]: [DateStr, DateStr]) => {
  const day = entryDay(e);
  return day >= from && day <= to;
};

export interface ProjectSum {
  project: Project | undefined;
  minutes: number;
  /** Kwota w zł, gdy projekt ma stawkę. */
  amount?: number;
}
export interface ClientSum {
  client: string;
  minutes: number;
  amount?: number;
  projects: ProjectSum[];
}

/** Podsumowanie: klient → projekty, z czasem i kwotą. */
export function summarize(state: AppData, entries: TimeEntry[]): { total: number; amount?: number; clients: ClientSum[] } {
  const projects = new Map((state.projects ?? []).map((p) => [p.id, p] as const));
  const byProject = new Map<string, ProjectSum>();
  for (const e of entries) {
    const p = e.projectId ? projects.get(e.projectId) : undefined;
    const key = p?.id ?? '';
    const cur = byProject.get(key) ?? { project: p, minutes: 0 };
    cur.minutes += e.minutes;
    byProject.set(key, cur);
  }
  const clients = new Map<string, ClientSum>();
  for (const ps of byProject.values()) {
    if (ps.project?.rate) ps.amount = round2((ps.minutes / 60) * ps.project.rate);
    const name = ps.project ? ps.project.client?.trim() || 'Bez klienta' : 'Bez projektu';
    const c = clients.get(name) ?? { client: name, minutes: 0, projects: [] };
    c.minutes += ps.minutes;
    if (ps.amount !== undefined) c.amount = round2((c.amount ?? 0) + ps.amount);
    c.projects.push(ps);
    clients.set(name, c);
  }
  const list = [...clients.values()].sort((a, b) => b.minutes - a.minutes);
  list.forEach((c) => c.projects.sort((a, b) => b.minutes - a.minutes));
  const amounts = list.filter((c) => c.amount !== undefined);
  return {
    total: list.reduce((n, c) => n + c.minutes, 0),
    amount: amounts.length ? round2(amounts.reduce((n, c) => n + (c.amount ?? 0), 0)) : undefined,
    clients: list,
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export const fmtMoney = (n: number) => `${n.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} zł`;

/** Plik CSV (średnik, przecinek dziesiętny – otwiera się poprawnie w polskim Excelu). */
export function entriesCsv(state: AppData, entries: TimeEntry[]): string {
  const projects = new Map((state.projects ?? []).map((p) => [p.id, p] as const));
  const q = (v: string) => (/[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const num = (n: number) => String(round2(n)).replace('.', ',');
  const rows = [['Data', 'Od', 'Do', 'Minuty', 'Godziny', 'Opis', 'Projekt', 'Klient', 'Stawka (zł/h)', 'Kwota (zł)']];
  for (const e of [...entries].sort((a, b) => a.start.localeCompare(b.start))) {
    const p = e.projectId ? projects.get(e.projectId) : undefined;
    rows.push([
      entryDay(e),
      hhmm(e.start),
      hhmm(e.end),
      String(e.minutes),
      num(e.minutes / 60),
      e.text,
      p?.name ?? '',
      p?.client ?? '',
      p?.rate ? num(p.rate) : '',
      p?.rate ? num((e.minutes / 60) * p.rate) : '',
    ]);
  }
  return '﻿' + rows.map((r) => r.map(q).join(';')).join('\r\n');
}

/** Krótkie podsumowanie do wklejenia w wiadomość lub fakturę. */
export function summaryText(sum: ReturnType<typeof summarize>, label: string): string {
  const lines = [`Czas pracy – ${label}: ${fmtHM(sum.total)} h${sum.amount !== undefined ? ` (${fmtMoney(sum.amount)})` : ''}`];
  for (const c of sum.clients) {
    lines.push('', `${c.client}: ${fmtHM(c.minutes)} h${c.amount !== undefined ? ` · ${fmtMoney(c.amount)}` : ''}`);
    for (const p of c.projects) lines.push(`– ${p.project?.name ?? 'Bez projektu'}: ${fmtHM(p.minutes)} h${p.amount !== undefined ? ` · ${fmtMoney(p.amount)}` : ''}`);
  }
  return lines.join('\n');
}
