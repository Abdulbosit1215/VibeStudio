/**
 * Words for what a coding agent does with each VibeStudio tool, shared by the
 * top-bar status pill (present tense) and the Inbox activity log (past tense).
 */

/** What the agent is doing, in words, for each VibeStudio tool. */
export const TOOL_VERBS: Record<string, string> = {
  vibestudio_status: 'checking the studio',
  vibestudio_open: 'opening a project',
  vibestudio_get_feedback: 'reading your notes',
  vibestudio_get_feedback_detail: 'reading a note',
  vibestudio_resolve_feedback: 'marking a fix done',
  vibestudio_get_visual_edits: 'reading your edits',
  vibestudio_get_timeline: 'reading the timeline',
  vibestudio_update_timeline_clip: 'editing the timeline',
  vibestudio_highlight_in_studio: 'pointing something out',
  vibestudio_pick_components: 'opening the component picker',
  vibestudio_get_picks: 'reading your picks',
  vibestudio_record_pick: 'saving your picks',
};

/** MCP clients report ids like "claude-code"; show the product name people know. */
export const CLIENT_NAMES: Record<string, string> = {
  'claude-code': 'Claude Code',
  'claude-ai': 'Claude',
  claude: 'Claude',
  cursor: 'Cursor',
  'cursor-vscode': 'Cursor',
  codex: 'Codex',
  'codex-mcp-client': 'Codex',
  antigravity: 'Antigravity',
  windsurf: 'Windsurf',
  'gemini-cli': 'Gemini CLI',
  cline: 'Cline',
  vscode: 'VS Code',
  'visual-studio-code': 'VS Code',
};

export function agentName(client: string | undefined): string {
  if (!client) return 'Your agent';
  const known = CLIENT_NAMES[client.toLowerCase().replace(/\s+/g, '-')];
  if (known) return known;
  // A display name ("My Agent") reads fine as is; a bare id ("mcp-client-x") does not.
  return /\s|[A-Z]/.test(client) ? client : 'Your agent';
}

/** What the agent did, for the activity log. */
export const TOOL_DONE: Record<string, string> = {
  vibestudio_status: 'checked the studio',
  vibestudio_open: 'opened a project',
  vibestudio_get_feedback: 'read your notes',
  vibestudio_get_feedback_detail: 'read a note',
  vibestudio_resolve_feedback: 'marked a fix done',
  vibestudio_get_visual_edits: 'read your visual edits',
  vibestudio_get_timeline: 'read the timeline',
  vibestudio_update_timeline_clip: 'edited the timeline',
  vibestudio_highlight_in_studio: 'pointed something out',
  vibestudio_pick_components: 'opened the component picker',
  vibestudio_get_picks: 'read your picks',
  vibestudio_record_pick: 'saved your picks',
};

/** A tool name the maps do not know yet, as words: vibestudio_get_assets -> "used get assets". */
export function describeTool(tool: string): string {
  return TOOL_DONE[tool] ?? `used ${tool.replace(/^vibestudio_/, '').replace(/_/g, ' ')}`;
}
