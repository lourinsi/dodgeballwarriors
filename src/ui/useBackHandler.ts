import { useEffect, useRef } from 'react';
import { pushBackHandler } from '../game/backStack';

/** While `open`, Escape and Android's Back button run `onClose` instead of reaching the screen behind */
export function useBackHandler(open: boolean, onClose: () => void): void {
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  }, [onClose]);
  useEffect(() => (open ? pushBackHandler(() => latest.current()) : undefined), [open]);
}
