import React from 'react';

export type RoomView = 'living' | 'bedroom' | 'overview';
const views: { id: RoomView; label: string }[] = [
  { id: 'living', label: 'Living Room (Wide)' },
  { id: 'bedroom', label: 'Bedroom (Wide)' },
  { id: 'overview', label: 'Overview / Dollhouse View' },
];

interface RoomViewsProps {
  onSelect: (view: RoomView) => void;
  onOrbit?: () => void;
  orbitActive?: boolean;
}

export function RoomViews({ onSelect, onOrbit, orbitActive }: RoomViewsProps) {
  return (
    <div className="room-views" role="group" aria-label="Apartment camera presets">
      {views.map(view => (
        <button key={view.id} type="button" onClick={() => onSelect(view.id)}>{view.label}</button>
      ))}
      <select aria-label="Room views" value="" onChange={e => {
        if (e.target.value === 'orbit') onOrbit?.();
        else onSelect(e.target.value as RoomView);
      }}>
        <option value="" disabled>Room views</option>
        {onOrbit && <option value="orbit">{orbitActive ? 'Reset orbit' : 'Orbit room'}</option>}
        {views.map(view => <option key={view.id} value={view.id}>{view.label}</option>)}
      </select>
    </div>
  );
}
