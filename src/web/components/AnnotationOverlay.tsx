import React, { useRef, useState } from 'react';
import type { AnnotationMark } from '../../shared/types';

export type AnnotationTool = 'off' | 'pin' | 'rect' | 'arrow';

interface AnnotationOverlayProps {
  tool: AnnotationTool;
  marks: AnnotationMark[];
  onChangeMarks: (marks: AnnotationMark[]) => void;
  color?: string;
}

export const AnnotationOverlay: React.FC<AnnotationOverlayProps> = ({
  tool,
  marks,
  onChangeMarks,
  color = '#ef4444',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [draft, setDraft] = useState<AnnotationMark | null>(null);

  const getNormalized = (e: React.MouseEvent): { x: number; y: number } => {
    const rect = containerRef.current!.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return { x, y };
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (tool === 'off') return;
    e.preventDefault();
    e.stopPropagation();
    const pt = getNormalized(e);
    const id = `mk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    if (tool === 'pin') {
      onChangeMarks([...marks, { id, kind: 'pin', x: pt.x, y: pt.y, color }]);
      return;
    }

    if (tool === 'rect') {
      setDraft({ id, kind: 'rect', x: pt.x, y: pt.y, width: 0, height: 0, color });
    } else if (tool === 'arrow') {
      setDraft({ id, kind: 'arrow', x: pt.x, y: pt.y, x2: pt.x, y2: pt.y, color });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draft) return;
    const pt = getNormalized(e);
    if (draft.kind === 'rect') {
      setDraft({
        ...draft,
        width: pt.x - draft.x,
        height: pt.y - draft.y,
      });
    } else if (draft.kind === 'arrow') {
      setDraft({
        ...draft,
        x2: pt.x,
        y2: pt.y,
      });
    }
  };

  const handleMouseUp = () => {
    if (!draft) return;
    let finalized = draft;
    if (draft.kind === 'rect') {
      const w = draft.width || 0;
      const h = draft.height || 0;
      const x = w < 0 ? draft.x + w : draft.x;
      const y = h < 0 ? draft.y + h : draft.y;
      finalized = {
        ...draft,
        x,
        y,
        width: Math.max(0.015, Math.abs(w)),
        height: Math.max(0.015, Math.abs(h)),
      };
    }
    onChangeMarks([...marks, finalized]);
    setDraft(null);
  };

  const allMarks = draft ? [...marks, draft] : marks;
  const active = tool !== 'off';

  if (!active && marks.length === 0) return null;

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 25,
        pointerEvents: active ? 'auto' : 'none',
        cursor: active ? 'crosshair' : 'default',
      }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        style={{ position: 'absolute', inset: 0, overflow: 'visible' }}
      >
        <defs>
          <marker
            id="vs-arrowhead"
            markerWidth="10"
            markerHeight="7"
            refX="8"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0, 10 3.5, 0 7" fill={color} />
          </marker>
        </defs>
        {allMarks.map((m) => {
          if (m.kind === 'rect') {
            const rawW = m.width || 0;
            const rawH = m.height || 0;
            const x = (rawW < 0 ? m.x + rawW : m.x) * 1000;
            const y = (rawH < 0 ? m.y + rawH : m.y) * 1000;
            const w = Math.abs(rawW) * 1000;
            const h = Math.abs(rawH) * 1000;
            return (
              <rect
                key={m.id}
                x={x}
                y={y}
                width={w}
                height={h}
                fill="rgba(239, 68, 68, 0.14)"
                stroke={m.color || color}
                strokeWidth={3.5}
                vectorEffect="non-scaling-stroke"
              />
            );
          }
          if (m.kind === 'arrow') {
            return (
              <line
                key={m.id}
                x1={m.x * 1000}
                y1={m.y * 1000}
                x2={(m.x2 ?? m.x) * 1000}
                y2={(m.y2 ?? m.y) * 1000}
                stroke={m.color || color}
                strokeWidth={3.5}
                markerEnd="url(#vs-arrowhead)"
                vectorEffect="non-scaling-stroke"
              />
            );
          }
          return null;
        })}
      </svg>

      {marks.map((m, idx) => (
        <div
          key={m.id}
          title="Click to remove mark"
          onClick={(e) => {
            if (!active) return;
            e.stopPropagation();
            onChangeMarks(marks.filter((x) => x.id !== m.id));
          }}
          style={{
            position: 'absolute',
            left: `${m.x * 100}%`,
            top: `${m.y * 100}%`,
            transform: m.kind === 'pin' ? 'translate(-50%, -50%)' : 'translate(0, -100%)',
            background: m.color || color,
            color: '#fff',
            fontWeight: 700,
            fontSize: 11,
            width: m.kind === 'pin' ? 24 : 'auto',
            height: m.kind === 'pin' ? 24 : 20,
            padding: m.kind === 'pin' ? 0 : '0 6px',
            borderRadius: m.kind === 'pin' ? '999px' : 4,
            border: '2px solid #fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 3px 10px rgba(0,0,0,0.45)',
            pointerEvents: active ? 'auto' : 'none',
            cursor: active ? 'pointer' : 'default',
          }}
        >
          {m.kind === 'pin' ? idx + 1 : `#${idx + 1}`}
        </div>
      ))}
    </div>
  );
};
