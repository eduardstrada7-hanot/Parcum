import { useState } from 'react';
import { avatarsIn, type AvatarCategory } from '../../shared/avatars.ts';
import { AvatarPortrait } from './AvatarPortrait.tsx';

const TABS: Array<{ id: AvatarCategory; label: string }> = [
  { id: 'human', label: '7 Human' },
  { id: 'alien', label: '7 Alien' },
  { id: 'robot', label: 'Robot' },
  { id: 'animal', label: '20 Animals' },
];

export function AvatarPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [tab, setTab] = useState<AvatarCategory>('human');
  return (
    <div className="rounded-2xl border border-[var(--line)] p-2">
      <p className="text-sm text-[var(--gold)]">Choose your character</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button key={item.id} className={`chip ${tab === item.id ? 'active' : ''}`} onClick={() => setTab(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-4 gap-2">
        {avatarsIn(tab).map((avatar) => (
          <button
            key={avatar.id}
            className={`rounded-2xl border p-1 ${value === avatar.id ? 'border-[var(--gold)]' : 'border-[var(--line)]'}`}
            onClick={() => onChange(avatar.id)}
            title={avatar.name}
          >
            <AvatarPortrait id={avatar.id} size={52} />
            <span className="mt-1 block text-[10px] text-[var(--muted)]">{avatar.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
