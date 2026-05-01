import { useEffect, useRef } from 'react';
import type { AppMode } from '../stores/presentationStore';

export function usePresentationNavigationControls(
  appMode: AppMode,
  onNavigate: (direction: 'next' | 'prev') => void | Promise<void>,
) {
  const wheelLockRef = useRef(false);

  useEffect(() => {
    if (appMode !== 'present') return;

    const shouldIgnoreTarget = (eventTarget: EventTarget | null) => {
      if (!(eventTarget instanceof HTMLElement)) return false;
      const tag = eventTarget.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || eventTarget.isContentEditable;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (shouldIgnoreTarget(event.target)) return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        void onNavigate('next');
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        void onNavigate('prev');
      }
    };

    const onWheel = (event: WheelEvent) => {
      if (shouldIgnoreTarget(event.target)) return;
      if (Math.abs(event.deltaY) < 24) return;
      if (wheelLockRef.current) {
        event.preventDefault();
        return;
      }

      wheelLockRef.current = true;
      window.setTimeout(() => {
        wheelLockRef.current = false;
      }, 420);

      event.preventDefault();
      void onNavigate(event.deltaY > 0 ? 'next' : 'prev');
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', onWheel);
    };
  }, [appMode, onNavigate]);
}
