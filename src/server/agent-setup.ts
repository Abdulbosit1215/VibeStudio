import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AgentClientStatus } from '../shared/types.js';

const SERVER_NAME = 'vibestudio';

interface ClientSpec {
  id: string;
  display: string;
  configPath: string;
  markers: string[];
  format: 'json' | 'toml';
  tableKey: string;
  shape: 'plain' | 'localArray' | 'stdio' | 'codex';
  skillsDir: string;
}

function getPackageRoot(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  // Works from both src/server and dist/server
  return path.resolve(here, '..', '..');
}

export function getCliEntryPath(): string {
  return path.join(getPackageRoot(), 'dist', 'cli.js');
}

export function getBundledSkillPath(): string {
  return path.join(getPackageRoot(), 'skills', 'vibestudio', 'SKILL.md');
}

/** Every folder under skills/ that has a SKILL.md (vibestudio, design-reasoning, design-quality, ...). */
export function listBundledSkills(): Array<{ name: string; dir: string }> {
  const root = path.join(getPackageRoot(), 'skills');
  if (!fs.existsSync(root)) return [];
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(root, d.name, 'SKILL.md')))
    .map((d) => ({ name: d.name, dir: path.join(root, d.name) }));
}

/**
 * A skill folder at the destination may be overwritten only when it is ours: the vibestudio skill
 * (installed by every earlier version), a folder that does not exist yet, or one whose SKILL.md
 * carries `source: vibestudio` in its frontmatter. Someone else's skill with the same name is left alone.
 */
function canWriteSkill(name: string, dstDir: string): boolean {
  if (name === 'vibestudio') return true;
  const file = path.join(dstDir, 'SKILL.md');
  if (!fs.existsSync(file)) return true;
  try {
    return /^\s*source:\s*vibestudio\s*$/m.test(fs.readFileSync(file, 'utf8'));
  } catch {
    return false;
  }
}

function installSkills(skillsDir: string): { installed: string[]; skipped: string[] } {
  const installed: string[] = [];
  const skipped: string[] = [];
  for (const skill of listBundledSkills()) {
    const dst = path.join(skillsDir, skill.name);
    if (!canWriteSkill(skill.name, dst)) {
      skipped.push(dst);
      continue;
    }
    fs.mkdirSync(dst, { recursive: true });
    fs.cpSync(skill.dir, dst, { recursive: true, force: true });
    installed.push(path.join(dst, 'SKILL.md'));
  }
  return { installed, skipped };
}

function getClients(): ClientSpec[] {
  const home = os.homedir();
  const appData =
    process.platform === 'win32'
      ? process.env.APPDATA || path.join(home, 'AppData', 'Roaming')
      : process.platform === 'darwin'
        ? path.join(home, 'Library', 'Application Support')
        : process.env.XDG_CONFIG_HOME || path.join(home, '.config');
  const xdg = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
  const sharedSkills = path.join(home, '.agents', 'skills');

  return [
    {
      id: 'antigravity',
      display: 'Antigravity',
      configPath: path.join(home, '.gemini', 'config', 'mcp_config.json'),
      markers: [path.join(home, '.gemini', 'config')],
      format: 'json',
      tableKey: 'mcpServers',
      shape: 'plain',
      skillsDir: path.join(home, '.gemini', 'config', 'skills'),
    },
    {
      id: 'claude_code',
      display: 'Claude Code',
      configPath: path.join(home, '.claude.json'),
      markers: [path.join(home, '.claude')],
      format: 'json',
      tableKey: 'mcpServers',
      shape: 'plain',
      skillsDir: path.join(home, '.claude', 'skills'),
    },
    {
      id: 'codex',
      display: 'Codex',
      configPath: path.join(home, '.codex', 'config.toml'),
      markers: [path.join(home, '.codex')],
      format: 'toml',
      tableKey: 'mcp_servers',
      shape: 'codex',
      skillsDir: path.join(home, '.codex', 'skills'),
    },
    {
      id: 'opencode',
      display: 'OpenCode',
      configPath: path.join(xdg, 'opencode', 'opencode.json'),
      markers: [path.join(xdg, 'opencode')],
      format: 'json',
      tableKey: 'mcp',
      shape: 'localArray',
      skillsDir: sharedSkills,
    },
    {
      id: 'gemini_cli',
      display: 'Gemini CLI',
      configPath: path.join(home, '.gemini', 'settings.json'),
      markers: [path.join(home, '.gemini')],
      format: 'json',
      tableKey: 'mcpServers',
      shape: 'plain',
      skillsDir: sharedSkills,
    },
    {
      id: 'cursor',
      display: 'Cursor',
      configPath: path.join(home, '.cursor', 'mcp.json'),
      markers: [path.join(home, '.cursor')],
      format: 'json',
      tableKey: 'mcpServers',
      shape: 'plain',
      skillsDir: path.join(home, '.cursor', 'skills'),
    },
    {
      id: 'vscode',
      display: 'VS Code',
      configPath: path.join(appData, 'Code', 'User', 'mcp.json'),
      markers: [path.join(appData, 'Code', 'User')],
      format: 'json',
      tableKey: 'servers',
      shape: 'stdio',
      skillsDir: sharedSkills,
    },
  ];
}

function isRegistered(spec: ClientSpec): boolean {
  if (!fs.existsSync(spec.configPath)) return false;
  try {
    const raw = fs.readFileSync(spec.configPath, 'utf8');
    if (spec.format === 'toml') {
      return raw.includes(`[mcp_servers.${SERVER_NAME}]`) || raw.includes(`[mcp_servers."${SERVER_NAME}"]`);
    }
    const parsed = JSON.parse(raw);
    return Boolean(parsed?.[spec.tableKey]?.[SERVER_NAME]);
  } catch {
    return false;
  }
}

export function getAgentStatuses(): AgentClientStatus[] {
  return getClients().map((spec) => {
    const detected =
      fs.existsSync(spec.configPath) || spec.markers.some((m) => fs.existsSync(m));
    const bundled = listBundledSkills();
    const skillNames = bundled.length > 0 ? bundled.map((s) => s.name) : ['vibestudio'];
    return {
      id: spec.id,
      display: spec.display,
      detected,
      configPath: spec.configPath,
      skillsDir: spec.skillsDir,
      mcpRegistered: isRegistered(spec),
      skillInstalled: skillNames.every((name) => fs.existsSync(path.join(spec.skillsDir, name, 'SKILL.md'))),
    };
  });
}

export interface SetupApplyResult {
  clientId: string;
  display: string;
  configPath: string;
  action: 'configured' | 'already_configured' | 'skipped' | 'error';
  skillPath?: string;
  /** Every SKILL.md written for this client. */
  skillPaths?: string[];
  /** Skill folders left alone because a different skill with the same name is already there. */
  skippedSkills?: string[];
  backupPath?: string;
  message?: string;
}

export function runAgentSetup(options: {
  allDetected?: boolean;
  clients?: string[];
  dryRun?: boolean;
}): SetupApplyResult[] {
  const cliEntry = getCliEntryPath();
  const nodeExec = process.execPath;

  const all = getClients();
  const targets = all.filter((spec) => {
    if (options.clients && options.clients.length > 0) {
      return options.clients.some(
        (c) => c.toLowerCase().replace(/-/g, '_') === spec.id,
      );
    }
    if (options.allDetected) {
      return fs.existsSync(spec.configPath) || spec.markers.some((m) => fs.existsSync(m));
    }
    return false;
  });

  const results: SetupApplyResult[] = [];

  for (const spec of targets) {
    const skillDst = path.join(spec.skillsDir, 'vibestudio', 'SKILL.md');
    if (options.dryRun) {
      results.push({
        clientId: spec.id,
        display: spec.display,
        configPath: spec.configPath,
        action: isRegistered(spec) ? 'already_configured' : 'configured',
        skillPath: skillDst,
        skillPaths: listBundledSkills().map((s) => path.join(spec.skillsDir, s.name, 'SKILL.md')),
        message: 'dry-run',
      });
      continue;
    }

    try {
      let backupPath: string | undefined;
      fs.mkdirSync(path.dirname(spec.configPath), { recursive: true });
      if (fs.existsSync(spec.configPath)) {
        backupPath = `${spec.configPath}.vibestudio.backup`;
        if (!fs.existsSync(backupPath)) {
          fs.copyFileSync(spec.configPath, backupPath);
        }
      }

      if (spec.format === 'json') {
        let obj: Record<string, any> = {};
        if (fs.existsSync(spec.configPath)) {
          const raw = fs.readFileSync(spec.configPath, 'utf8').trim();
          if (raw) obj = JSON.parse(raw);
        }
        if (!obj[spec.tableKey] || typeof obj[spec.tableKey] !== 'object') {
          obj[spec.tableKey] = {};
        }
        const entry =
          spec.shape === 'localArray'
            ? { type: 'local', command: [nodeExec, cliEntry, 'mcp'], enabled: true }
            : spec.shape === 'stdio'
              ? { type: 'stdio', command: nodeExec, args: [cliEntry, 'mcp'] }
              : { command: nodeExec, args: [cliEntry, 'mcp'] };

        obj[spec.tableKey][SERVER_NAME] = entry;
        fs.writeFileSync(spec.configPath, JSON.stringify(obj, null, 2) + '\n', 'utf8');
      } else {
        // Codex TOML append or replace section
        let raw = fs.existsSync(spec.configPath)
          ? fs.readFileSync(spec.configPath, 'utf8')
          : '';
        const sectionBlock = [
          `[mcp_servers.${SERVER_NAME}]`,
          `command = '${nodeExec}'`,
          `args = ['${cliEntry}', 'mcp']`,
          `startup_timeout_sec = 30`,
          '',
        ].join('\n');
        const sectionRe = /\[mcp_servers\.vibestudio\][\s\S]*?(?=\n\[|$)/;
        if (sectionRe.test(raw)) {
          raw = raw.replace(sectionRe, sectionBlock.trimEnd());
        } else {
          raw = `${raw.trimEnd()}\n\n${sectionBlock}`;
        }
        fs.writeFileSync(spec.configPath, raw, 'utf8');
      }

      // Install every bundled skill folder (tool guide, design reasoning, design quality)
      const skills = installSkills(spec.skillsDir);

      results.push({
        clientId: spec.id,
        display: spec.display,
        configPath: spec.configPath,
        action: 'configured',
        skillPath: skillDst,
        skillPaths: skills.installed,
        ...(skills.skipped.length > 0
          ? {
              skippedSkills: skills.skipped,
              message: `Left existing skills with the same name untouched: ${skills.skipped.join(', ')}`,
            }
          : {}),
        backupPath,
      });
    } catch (err) {
      results.push({
        clientId: spec.id,
        display: spec.display,
        configPath: spec.configPath,
        action: 'error',
        message: String(err),
      });
    }
  }

  return results;
}

export function getGenericMcpSnippet(): string {
  return JSON.stringify(
    {
      mcpServers: {
        vibestudio: {
          command: process.execPath,
          args: [getCliEntryPath(), 'mcp'],
        },
      },
    },
    null,
    2,
  );
}
