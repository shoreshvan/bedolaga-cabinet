import { useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

interface PullHandleOrbProps {
  expanded: boolean;
  hasSavedPick: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onClose: () => void;
  matchId: number;
  labelExpand: string;
  labelCollapse: string;
}

export default function PullHandleOrb({
  expanded,
  hasSavedPick,
  onToggle,
  onOpen,
  onClose,
  matchId,
  labelExpand,
  labelCollapse,
}: PullHandleOrbProps) {
  const dragStartY = useRef<number | null>(null);
  const handledDrag = useRef(false);

  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    dragStartY.current = e.clientY;
    handledDrag.current = false;
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragStartY.current === null || handledDrag.current) return;
    const deltaY = e.clientY - dragStartY.current;
    if (deltaY > 16) {
      handledDrag.current = true;
      onOpen();
    } else if (deltaY < -16) {
      handledDrag.current = true;
      onClose();
    }
  };

  const clearDrag = () => {
    dragStartY.current = null;
  };

  return (
    <button
      type="button"
      data-testid={`football-pull-handle-${matchId}`}
      className={`fb-pull-orb-hit ${expanded ? 'is-expanded' : ''} ${hasSavedPick ? 'has-saved-pick' : ''}`}
      aria-label={expanded ? labelCollapse : labelExpand}
      aria-expanded={expanded}
      aria-controls={`football-drawer-${matchId}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={clearDrag}
      onPointerCancel={clearDrag}
      onClick={() => {
        if (handledDrag.current) {
          handledDrag.current = false;
          return;
        }
        onToggle();
      }}
    >
      <span className="fb-pull-orb-halo" aria-hidden="true" />
      <span className="fb-pull-orb-ring" aria-hidden="true">
        <span className="fb-pull-orb-glass">
          <span className="fb-pull-orb-specular" />
          <svg
            className="fb-pull-orb-chevrons"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <g className="fb-chevron-wave fb-chevron-1">
              <path
                d="M7.5 6.8L12 10.6L16.5 6.8"
                stroke="#4BE2FF"
                strokeWidth="3.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.32"
              />
              <path
                d="M7.5 6.8L12 10.6L16.5 6.8"
                stroke="#4BE2FF"
                strokeWidth="1.65"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <g className="fb-chevron-wave fb-chevron-2">
              <path
                d="M7.5 11L12 14.8L16.5 11"
                stroke="#72FF3A"
                strokeWidth="3.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.32"
              />
              <path
                d="M7.5 11L12 14.8L16.5 11"
                stroke="#72FF3A"
                strokeWidth="1.65"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <g className="fb-chevron-wave fb-chevron-3">
              <path
                d="M7.5 15.2L12 19L16.5 15.2"
                stroke="#FCD34D"
                strokeWidth="3.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.32"
              />
              <path
                d="M7.5 15.2L12 19L16.5 15.2"
                stroke="#FCD34D"
                strokeWidth="1.65"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </svg>
        </span>
      </span>
    </button>
  );
}
