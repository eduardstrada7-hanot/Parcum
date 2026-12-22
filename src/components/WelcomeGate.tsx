import { useState } from 'react';
import { AvatarPicker } from './AvatarPicker.tsx';
import { useParcumStore } from '../store/useParcumStore.ts';

export function WelcomeGate() {
  const authUser = useParcumStore((s) => s.authUser);
  const profile = useParcumStore((s) => s.profile);
  const updateProfile = useParcumStore((s) => s.updateProfile);
  const continueAsGuest = useParcumStore((s) => s.continueAsGuest);
  const continueWithGoogle = useParcumStore((s) => s.continueWithGoogle);
  const signIn = useParcumStore((s) => s.signIn);
  const signUp = useParcumStore((s) => s.signUp);
  const authError = useParcumStore((s) => s.authError);
  const [mode, setMode] = useState<'guest' | 'signin' | 'signup'>('guest');
  const [name, setName] = useState(profile.name);
  const [login, setLogin] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  if (authUser) return null;

  return (
    <aside className="panel absolute right-3 top-20 z-40 max-h-[calc(100%-9.5rem)] w-[min(92vw,340px)] overflow-auto rounded-3xl p-4 pb-6">
      <p className="display text-xs tracking-[0.3em] text-[var(--gold)]">PARCUM</p>
      <h2 className="display mt-1 text-2xl">Start on the living globe</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">Sign in, create an account, or continue as a guest. The map stays live behind this card.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className={`chip ${mode === 'guest' ? 'active' : ''}`} onClick={() => setMode('guest')}>Continue as Guest</button>
        <button className={`chip ${mode === 'signin' ? 'active' : ''}`} onClick={() => setMode('signin')}>Sign In</button>
        <button className={`chip ${mode === 'signup' ? 'active' : ''}`} onClick={() => setMode('signup')}>Create Account</button>
      </div>
      {mode === 'guest' && (
        <div className="mt-3 grid gap-2">
          <input className="rounded-xl border border-[var(--line)] bg-transparent px-3 py-2" value={name} onChange={(e) => setName(e.target.value)} placeholder="Guest name" />
          <button
            className="gold-btn"
            onClick={() => {
              updateProfile({ name, avatarId: profile.avatarId });
              void continueAsGuest(name);
            }}
          >
            Enter as {name || 'Guest'}
          </button>
          <AvatarPicker value={profile.avatarId} onChange={(avatarId) => updateProfile({ avatarId, name })} />
        </div>
      )}
      {mode !== 'guest' && (
        <div className="mt-3 grid gap-2">
          <button className="gold-btn" onClick={() => void continueWithGoogle()}>Continue with Google</button>
          {mode === 'signup' && (
            <>
              <input className="rounded-xl border border-[var(--line)] bg-transparent px-3 py-2" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
              <input className="rounded-xl border border-[var(--line)] bg-transparent px-3 py-2" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </>
          )}
          {mode === 'signin' && (
            <input className="rounded-xl border border-[var(--line)] bg-transparent px-3 py-2" placeholder="Username or email" value={login} onChange={(e) => setLogin(e.target.value)} />
          )}
          <input className="rounded-xl border border-[var(--line)] bg-transparent px-3 py-2" placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {authError && <p className="text-sm text-[var(--danger)]">{authError}</p>}
          <button
            className="gold-btn"
            onClick={() => {
              if (mode === 'signin') void signIn(login, password);
              else void signUp({ username, email, password, displayName: name || username });
            }}
          >
            {mode === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        </div>
      )}
    </aside>
  );
}
