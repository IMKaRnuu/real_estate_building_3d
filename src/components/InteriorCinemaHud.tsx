import React, { useEffect, useRef, useState } from 'react';
import type { GajvakraScene } from '../three/GajvakraScene';
import type { InteriorPresentation, CinemaState } from '../three/cinema/InteriorPresentation';
import { RoomViews, type RoomView } from './RoomViews';
import { moods, shots, type Mood } from '../three/cinema/cameraShots';

export function InteriorCinemaHud({ scene, onClose, onRoomView }: { scene: GajvakraScene; onClose: () => void; onRoomView: (view: RoomView) => void }) {
  const rig = useRef<InteriorPresentation | null>(null);
  const [state, setState] = useState<CinemaState | null>(null);
  const [failed, setFailed] = useState(false);
  const exit = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let live = true;
    exit.current?.focus({ preventScroll: true });
    scene
      .openCinema((next) => {
        if (live) setState(next);
      })
      .then((result) => {
        if (live) rig.current = result;
      })
      .catch((error) => {
        if (live) {
          console.error(error);
          setFailed(true);
        }
      });
    return () => {
      live = false;
      scene.closeCinema();
      rig.current = null;
    };
  }, [scene]);
  return (
    <section className="cinema-hud" aria-label="Interior cinema">
      <header>
        <div>
          <strong>Gajvakra Heights</strong>
          <span>Flat 1001 · Living &amp; dining</span>
        </div>
        <button type="button" ref={exit} onClick={onClose}>
          Exit cinema <span aria-hidden="true">×</span>
        </button>
      </header>
      {state && <div className="cinema-room-views"><RoomViews onSelect={onRoomView} /></div>}
      {failed || !state ? (
        <p role="status">
          {failed ? 'The interior renderer could not start.' : 'Preparing the apartment…'}
        </p>
      ) : (
        <nav aria-label="Interior presentation controls">
          <label>
            Camera
            <select
              aria-label="Camera"
              value={state.shot}
              onChange={(e) => rig.current?.selectShot(Number(e.target.value))}
            >
              {shots.map((shot, i) => (
                <option key={shot.label} value={i}>
                  {shot.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Lighting
            <select
              aria-label="Lighting"
              value={state.mood}
              onChange={(e) => rig.current?.setMood(e.target.value as Mood)}
            >
              {Object.entries(moods).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {state.shot === 3 && (
            <button type="button" aria-pressed={state.focus} onClick={() => rig.current?.toggleFocus()}>
              Depth of field
            </button>
          )}
          <button
            type="button"
            className="cinema-play"
            aria-pressed={state.playing}
            onClick={() => rig.current?.toggleTour()}
          >
            <span aria-hidden="true">{state.playing ? 'Ⅱ' : '▶'}</span>{' '}
            {state.playing ? 'Pause tour' : 'Play tour'}
          </button>
        </nav>
      )}
    </section>
  );
}
