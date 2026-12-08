import { useCallback, useRef, useState } from 'react';

const MAX_STEPS = 120;
/** Changes closer together than this (e.g. dragging a slider) collapse into one undo step. */
const COALESCE_MS = 600;

export interface UndoHistory<T> {
  /** Call BEFORE committing `next`, passing the value being replaced. */
  record: (previous: T) => void;
  undo: (current: T) => T | null;
  redo: (current: T) => T | null;
  reset: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

export function useUndoHistory<T>(): UndoHistory<T> {
  const past = useRef<T[]>([]);
  const future = useRef<T[]>([]);
  const lastRecordAt = useRef(0);
  const [, setVersion] = useState(0);
  const bump = () => setVersion((v) => v + 1);

  const record = useCallback((previous: T) => {
    const now = Date.now();
    if (now - lastRecordAt.current > COALESCE_MS || past.current.length === 0) {
      past.current = [...past.current.slice(-(MAX_STEPS - 1)), previous];
    }
    lastRecordAt.current = now;
    if (future.current.length) future.current = [];
    bump();
  }, []);

  const undo = useCallback((current: T) => {
    const prev = past.current[past.current.length - 1];
    if (prev === undefined) return null;
    past.current = past.current.slice(0, -1);
    future.current = [...future.current, current];
    lastRecordAt.current = 0;
    bump();
    return prev;
  }, []);

  const redo = useCallback((current: T) => {
    const next = future.current[future.current.length - 1];
    if (next === undefined) return null;
    future.current = future.current.slice(0, -1);
    past.current = [...past.current, current];
    lastRecordAt.current = 0;
    bump();
    return next;
  }, []);

  const reset = useCallback(() => {
    past.current = [];
    future.current = [];
    lastRecordAt.current = 0;
    bump();
  }, []);

  return {
    record,
    undo,
    redo,
    reset,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
  };
}

/** True when the keyboard event is aimed at a text field, so app shortcuts should stay out of the way. */
export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}
