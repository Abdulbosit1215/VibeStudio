import React from 'react';

/**
 * What kind of thinking the orb shows. Each one moves differently so the motion itself
 * says what the agent is doing, without reading the label.
 *  - reading:  a band of light sweeps down, like scanning a page
 *  - editing:  the orb slowly reshapes
 *  - pointing: a ring ripples outward, like a pin dropping
 *  - thinking: two points of light circle inside
 *  - idle:     still
 */
export type AgentOrbMood = 'reading' | 'editing' | 'pointing' | 'thinking' | 'idle';

/** Which mood fits each VibeStudio MCP tool. */
export function moodForTool(tool: string | undefined): AgentOrbMood {
  switch (tool) {
    case 'vibestudio_resolve_feedback':
    case 'vibestudio_update_timeline_clip':
    case 'vibestudio_open':
    case 'vibestudio_record_pick':
      return 'editing';
    case 'vibestudio_highlight_in_studio':
    case 'vibestudio_pick_components':
      return 'pointing';
    case undefined:
      return 'idle';
    default:
      return 'reading';
  }
}

interface AgentOrbProps {
  mood: AgentOrbMood;
  /** Diameter in pixels. */
  size?: number;
  className?: string;
}

/** A small glass orb that shows an AI agent at work. Decorative: pair it with text. */
export const AgentOrb: React.FC<AgentOrbProps> = ({ mood, size = 16, className = '' }) => (
  <span
    className={`vs-orb is-${mood} ${className}`}
    style={{ '--orb-size': `${size}px` } as React.CSSProperties}
    aria-hidden="true"
  >
    <span className="vs-orb-core">
      <span className="vs-orb-sheen" />
      {mood === 'reading' && <span className="vs-orb-scan" />}
      {mood === 'thinking' && (
        <span className="vs-orb-orbit">
          <span />
          <span />
        </span>
      )}
    </span>
  </span>
);
