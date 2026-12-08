import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Ready-to-run app templates (single HTML files, no dependencies) that the user can preview
 * and copy into their project. Files live in server/data/templates and ship with the build.
 */
export interface AppTemplate {
  id: string;
  file: string;
  title: string;
  summary: string;
  views: string[];
  features: string[];
  tags: string[];
}

export const APP_TEMPLATES: AppTemplate[] = [
  {
    id: 'relay-crm',
    file: 'crm-app.html',
    title: 'Relay CRM',
    summary: 'Sales and support CRM for a small team: pipeline, contacts, dashboard, tasks and a shared inbox.',
    views: ['Dashboard', 'Deals', 'Contacts', 'Tasks', 'Inbox'],
    features: [
      'Drag deals between stages, or move them with the arrow keys',
      'Dashboard with revenue chart, weighted forecast and win rate',
      'Sortable contacts with CSV import and export',
      'Overdue, today and upcoming task groups',
      'Ticket threads with status, assignee and replies',
      'Light and dark themes, saved locally',
    ],
    tags: ['crm', 'sales', 'support', 'kanban'],
  },
  {
    id: 'ledger-crm',
    file: 'studio-crm.html',
    title: 'Ledger',
    summary: 'Client desk for freelancers and studios: clients, projects, a time tracker and invoices you can print.',
    views: ['Overview', 'Clients', 'Projects', 'Time', 'Invoices'],
    features: [
      'Project board with hour budgets and over-budget warnings',
      'Start/stop timer that survives a reload',
      'Turns unbilled time into draft invoices per client',
      'Editable invoice with tax and a print or PDF layout',
      'Outstanding, overdue and six-month paid totals',
      'Light and dark themes, saved locally',
    ],
    tags: ['crm', 'freelance', 'invoices', 'time tracking'],
  },
];

function templatesDir(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  for (const p of [path.join(here, 'data', 'templates'), path.join(here, '..', '..', 'src', 'server', 'data', 'templates')]) {
    if (fs.existsSync(p)) return p;
  }
  return path.join(here, 'data', 'templates');
}

export function getAppTemplate(id: string): AppTemplate | undefined {
  return APP_TEMPLATES.find((t) => t.id === id);
}

export function readAppTemplate(id: string): string | null {
  const t = getAppTemplate(id);
  if (!t) return null;
  const file = path.join(templatesDir(), t.file);
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
}

/** Copy a template into <root>/<id>[-n]/index.html without overwriting anything. */
export function installAppTemplate(id: string, rootDir: string): { folder: string; relFolder: string; file: string } {
  const html = readAppTemplate(id);
  if (html === null) throw new Error('Unknown template');
  let name = id;
  for (let n = 2; fs.existsSync(path.join(rootDir, name)); n++) name = `${id}-${n}`;
  const folder = path.join(rootDir, name);
  fs.mkdirSync(folder, { recursive: true });
  const file = path.join(folder, 'index.html');
  fs.writeFileSync(file, html, 'utf8');
  return { folder, relFolder: name, file };
}
