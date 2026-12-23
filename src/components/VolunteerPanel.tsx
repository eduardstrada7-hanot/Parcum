import { useEffect, useState } from 'react';
import { VOLUNTEER_TASKS, volunteerRank } from '../../shared/volunteer.ts';
import { backend } from '../lib/backend.ts';
import { useParcumStore } from '../store/useParcumStore.ts';

export function VolunteerPanel() {
  const setPanel = useParcumStore((s) => s.setPanel);
  const parks = useParcumStore((s) => s.parks);
  const selectedParkId = useParcumStore((s) => s.selectedParkId);
  const authUser = useParcumStore((s) => s.authUser);
  const applyUser = useParcumStore((s) => s.applyUser);
  const continueAsGuest = useParcumStore((s) => s.continueAsGuest);
  const profile = useParcumStore((s) => s.profile);
  const refreshSocial = useParcumStore((s) => s.refreshSocial);
  const refreshLiveData = useParcumStore((s) => s.refreshLiveData);
  const setToast = useParcumStore((s) => s.setToast);
  const [parkId, setParkId] = useState(selectedParkId ?? parks[0]?.id ?? '');
  const [taskType, setTaskType] = useState<(typeof VOLUNTEER_TASKS)[number]>('Park Cleanup');
  const [hours, setHours] = useState(1);
  const [stats, setStats] = useState<{ points: number; hours: number; rank: string | null; logs: Array<{ id: string; parkName: string; taskType: string; hours: number; points: number }> } | null>(null);
  const park = parks.find((item) => item.id === parkId) ?? parks.find((item) => item.id === selectedParkId);

  useEffect(() => {
    if (!authUser) void continueAsGuest(profile.name);
    else void backend.volunteer().then(setStats).catch(() => undefined);
  }, [authUser, continueAsGuest, profile.name]);

  const submit = async () => {
    if (!park) return;
    try {
      const result = await backend.logVolunteer({ parkId: park.id, parkName: park.name, taskType, hours });
      if (result.user) applyUser(result.user);
      setStats(result.stats);
      await refreshSocial();
      await refreshLiveData();
      setToast(`Logged ${hours}h of ${taskType}. +${result.points} volunteer points.`);
      setPanel('chat');
      useParcumStore.getState().setChatChannel('global');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Could not log that session.');
    }
  };

  return (
    <aside className="panel absolute inset-x-3 bottom-24 top-28 z-20 overflow-auto rounded-3xl p-4 md:inset-auto md:right-4 md:top-24 md:h-[70vh] md:w-[400px]">
      <div className="flex items-center justify-between">
        <h3 className="display text-2xl">Volunteer in the Park</h3>
        <button className="ghost-btn !px-3 !py-1 text-sm" onClick={() => setPanel('none')}>Close</button>
      </div>
      <p className="mt-1 text-sm text-[var(--muted)]">Log a park shift for cleanup, garden care, trails, or community events. Points stay virtual and public in chat.</p>
      <div className="mt-3 rounded-2xl border border-[var(--line)] p-3">
        <p className="text-sm text-[var(--leaf)]">{stats?.rank ?? volunteerRank(stats?.points ?? 0) ?? 'Ready to steward'}</p>
        <p className="text-xs text-[var(--muted)]">{stats?.points ?? 0} volunteer points · {stats?.hours ?? 0} hours</p>
      </div>
      <div className="mt-3 grid gap-2">
        <select className="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2" value={parkId} onChange={(e) => setParkId(e.target.value)}>
          {parks.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
        <select className="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2" value={taskType} onChange={(e) => setTaskType(e.target.value as typeof taskType)}>
          {VOLUNTEER_TASKS.map((task) => (
            <option key={task}>{task}</option>
          ))}
        </select>
        <label className="text-xs text-[var(--muted)]">
          Hours
          <input type="number" min={0.5} max={8} step={0.5} className="mt-1 w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2" value={hours} onChange={(e) => setHours(Number(e.target.value))} />
        </label>
        <button className="emerald-btn" onClick={() => void submit()}>Log volunteer session</button>
      </div>
      <h4 className="mt-4 text-sm text-[var(--leaf)]">Recent contributions</h4>
      <ul className="mt-2 space-y-1 text-sm text-[var(--muted)]">
        {(stats?.logs ?? []).length === 0 && <li>No volunteer sessions yet.</li>}
        {(stats?.logs ?? []).map((log) => (
          <li key={log.id}>{log.taskType} · {log.parkName} · {log.hours}h · +{log.points} pts</li>
        ))}
      </ul>
    </aside>
  );
}
