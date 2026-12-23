import { useEffect, useRef, useState } from 'react';
import { parkById } from '../../shared/parks.ts';

import { BADGES } from '../../shared/badges.ts';
import { ACTIVITY_INTERESTS } from '../../shared/interests.ts';
import { remainingSlots, slotsLabel } from '../../shared/schedule.ts';
import { levelFromXp } from '../../shared/levels.ts';
import { ACTIVITY_CATEGORIES, ARCHETYPES } from '../../shared/types.ts';
import { volunteerRank } from '../../shared/volunteer.ts';
import { AvatarPicker } from './AvatarPicker.tsx';
import { AvatarPortrait } from './AvatarPortrait.tsx';
import { parkNativeUri, parkQrDataUrl, parkQrSvg, parkWebUrl, parseParkTarget } from '../lib/qr.ts';
import { passkeySupported } from '../lib/midnight/identity.ts';
import { backend } from '../lib/backend.ts';
import { useParcumStore } from '../store/useParcumStore.ts';

function ChatAuthor({ name, rank }: { name: string; rank?: string }) {
  return (
    <p className="text-xs text-[var(--cyan)]">
      {name}
      {rank && <span className="volunteer-badge">{rank}</span>}
    </p>
  );
}

function ChessProfileCard() {
  const [stats, setStats] = useState<{ rank: number; elo: number; wins: number; losses: number; draws: number; streak: number } | null>(null);
  useEffect(() => {
    void backend.chessLeaderboard().then((data) => setStats(data.you)).catch(() => undefined);
  }, []);
  return (
    <div className="mt-4 rounded-2xl border border-[var(--line)] p-3">
      <h4 className="text-sm text-[var(--gold-2)]">Park Chess</h4>
      <p className="mt-1 text-sm">ELO {stats?.elo ?? 1200} · Rank #{stats?.rank ?? '—'}</p>
      <p className="text-xs text-[var(--muted)]">{stats?.wins ?? 0} wins · {stats?.losses ?? 0} losses · {stats?.draws ?? 0} draws · streak {stats?.streak ?? 0}</p>
    </div>
  );
}

function VolunteerProfileCard() {
  const setPanel = useParcumStore((s) => s.setPanel);
  const authUser = useParcumStore((s) => s.authUser);
  const [stats, setStats] = useState<{ points: number; hours: number; rank: string | null; logs: Array<{ id: string; parkName: string; taskType: string; hours: number; points: number }> } | null>(null);
  useEffect(() => {
    if (!authUser) return;
    void backend.volunteer().then(setStats).catch(() => undefined);
  }, [authUser]);
  const rank = stats?.rank ?? volunteerRank(authUser?.volunteerPoints ?? 0);
  return (
    <div className="mt-4 rounded-2xl border border-[var(--line)] p-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm text-[var(--leaf)]">Park Volunteering</h4>
        <button className="emerald-btn !px-3 !py-1 text-xs" onClick={() => setPanel('volunteer')}>Volunteer in the Park</button>
      </div>
      <p className="mt-2 text-sm">{rank ?? 'No steward rank yet'}</p>
      <p className="text-xs text-[var(--muted)]">{stats?.points ?? authUser?.volunteerPoints ?? 0} volunteer points · {stats?.hours ?? authUser?.volunteerHours ?? 0} hours</p>
      <ul className="mt-2 space-y-1 text-xs text-[var(--muted)]">
        {(stats?.logs ?? []).slice(0, 3).map((log) => (
          <li key={log.id}>{log.taskType} · {log.parkName} · +{log.points}</li>
        ))}
      </ul>
    </div>
  );
}

function FriendsBlock() {
  const friends = useParcumStore((s) => s.friends);
  const incoming = useParcumStore((s) => s.incomingFriends);
  const addFriend = useParcumStore((s) => s.addFriend);
  const acceptFriend = useParcumStore((s) => s.acceptFriend);
  const removeFriend = useParcumStore((s) => s.removeFriend);
  const openDm = useParcumStore((s) => s.openDm);
  const sendInvite = useParcumStore((s) => s.sendInvite);
  const activities = useParcumStore((s) => s.activities);
  const parkId = useParcumStore((s) => s.selectedParkId);
  const [username, setUsername] = useState('');
  const inviteActivity = activities.find((activity) => activity.parkId === parkId);
  return (
    <div className="mt-3 rounded-2xl border border-[var(--line)] p-2">
      <p className="text-sm text-[var(--gold)]">Friends</p>
      <div className="mt-2 flex gap-2">
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Add friend by @username"
          className="flex-1 rounded-full border border-[var(--line)] bg-transparent px-3 py-1 text-sm"
        />
        <button className="gold-btn !px-3 !py-1 text-sm" onClick={() => void addFriend(username)}>Add</button>
      </div>
      {incoming.map((request) => (
        <div key={request.id} className="mt-2 flex items-center justify-between text-sm">
          <span>@{request.username} wants to be friends</span>
          <button className="chip" onClick={() => void acceptFriend(request.id)}>Accept</button>
        </div>
      ))}
      {friends.map((friend) => (
        <div key={friend.id} className="mt-2 flex items-center justify-between gap-2 text-sm">
          <span>@{friend.username}</span>
          <div className="flex gap-1">
            <button className="chip" onClick={() => openDm(friend.id)}>DM</button>
            {inviteActivity && (
              <button className="chip" onClick={() => sendInvite(friend.id, inviteActivity.id)}>Invite</button>
            )}
            <button className="chip" onClick={() => void removeFriend(friend.id)}>Remove</button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ChatPanel() {
  const chat = useParcumStore((s) => s.chat);
  const channel = useParcumStore((s) => s.chatChannel);
  const setChatChannel = useParcumStore((s) => s.setChatChannel);
  const parties = useParcumStore((s) => s.parties);
  const partyInvites = useParcumStore((s) => s.partyInvites);
  const partyMessages = useParcumStore((s) => s.partyMessages);
  const activePartyId = useParcumStore((s) => s.activePartyId);
  const refreshParties = useParcumStore((s) => s.refreshParties);
  const createParty = useParcumStore((s) => s.createParty);
  const openParty = useParcumStore((s) => s.openParty);
  const inviteToParty = useParcumStore((s) => s.inviteToParty);
  const respondPartyInvite = useParcumStore((s) => s.respondPartyInvite);
  const sendPartyMessage = useParcumStore((s) => s.sendPartyMessage);
  const leaveParty = useParcumStore((s) => s.leaveParty);
  const [chatTab, setChatTab] = useState<'global' | 'private' | 'party' | 'park'>('global');
  const [partyName, setPartyName] = useState('Sunday Park Hangout');
  const [inviteName, setInviteName] = useState('');
  const activeParty = parties.find((party) => party.id === activePartyId);
  const sendChat = useParcumStore((s) => s.sendChat);
  const sendKudos = useParcumStore((s) => s.sendKudos);
  const enterPark = useParcumStore((s) => s.enterPark);
  const joinActivity = useParcumStore((s) => s.joinActivity);
  const activities = useParcumStore((s) => s.activities);
  const parkId = useParcumStore((s) => s.selectedParkId);
  const friends = useParcumStore((s) => s.friends);
  const muteParkChat = useParcumStore((s) => s.muteParkChat);
  const mutedParks = useParcumStore((s) => s.mutedParks);
  const toggleParkChatMute = useParcumStore((s) => s.toggleParkChatMute);
  const [text, setText] = useState('');
  const parkMuted = Boolean(parkId && (muteParkChat || mutedParks.includes(parkId)));
  const messages = chatTab === 'party'
    ? []
    : chat.filter((message) => message.channel === channel && !(parkMuted && message.channel.startsWith('park:')));
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [channel, messages.length, partyMessages.length]);
  useEffect(() => {
    void refreshParties();
  }, [refreshParties]);

  return (
    <aside className="panel absolute inset-x-3 bottom-24 top-28 z-20 flex flex-col overflow-hidden rounded-3xl p-3 md:inset-auto md:right-4 md:top-24 md:h-[70vh] md:w-[420px]">
      <div className="mb-2 flex flex-wrap gap-2">
        <button className={`chip ${chatTab === 'global' ? 'active' : ''}`} onClick={() => { setChatTab('global'); setChatChannel('global'); }}>Global</button>
        <button className={`chip ${chatTab === 'private' ? 'active' : ''}`} onClick={() => setChatTab('private')}>Private</button>
        <button className={`chip ${chatTab === 'party' ? 'active' : ''}`} onClick={() => { setChatTab('party'); void refreshParties(); }}>Party</button>
        {parkId && (
          <button className={`chip ${chatTab === 'park' ? 'active' : ''}`} onClick={() => { setChatTab('park'); setChatChannel(`park:${parkId}`); }}>Park</button>
        )}
      </div>
      {chatTab === 'private' && (
        <div className="mb-2 flex flex-wrap gap-2">
          {friends.map((friend) => (
            <button key={friend.id} className={`chip ${channel.startsWith('dm:') ? 'active' : ''}`} onClick={() => useParcumStore.getState().openDm(friend.id)}>
              @{friend.username}
            </button>
          ))}
          {friends.length === 0 && <p className="text-xs text-[var(--muted)]">Add a friend by @username, or message someone in your park.</p>}
        </div>
      )}
      {chatTab === 'party' && (
        <div className="mb-2 grid gap-2">
          {partyInvites.map((invite) => (
            <div key={invite.id} className="rounded-2xl border border-[var(--line)] p-2 text-sm">
              <p>{invite.fromName} invited you to {invite.partyName}</p>
              <div className="mt-2 flex gap-2">
                <button className="gold-btn !py-1 text-xs" onClick={() => void respondPartyInvite(invite.partyId, invite.id, true)}>Join Party</button>
                <button className="ghost-btn !py-1 text-xs" onClick={() => void respondPartyInvite(invite.partyId, invite.id, false)}>Decline</button>
              </div>
            </div>
          ))}
          <div className="flex gap-2">
            <input className="flex-1 rounded-full border border-[var(--line)] bg-transparent px-3 py-1 text-sm" value={partyName} onChange={(e) => setPartyName(e.target.value)} />
            <button className="gold-btn !px-3 !py-1 text-xs" onClick={() => void createParty(partyName)}>Create Party</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {parties.map((party) => (
              <button key={party.id} className={`chip ${activePartyId === party.id ? 'active' : ''}`} onClick={() => void openParty(party.id)}>{party.name}</button>
            ))}
          </div>
          {activeParty && (
            <div className="rounded-2xl border border-[var(--line)] p-2">
              <p className="text-xs text-[var(--muted)]">In the party: {activeParty.members.map((member) => member.displayName).join(', ')}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {friends.map((friend) => (
                  <button key={friend.id} className="chip" onClick={() => void inviteToParty(activeParty.id, friend.username)}>Invite @{friend.username}</button>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <input className="flex-1 rounded-full border border-[var(--line)] bg-transparent px-3 py-1 text-sm" placeholder="@username" value={inviteName} onChange={(e) => setInviteName(e.target.value)} />
                <button className="chip" onClick={() => void inviteToParty(activeParty.id, inviteName)}>Invite</button>
                <button className="chip" onClick={() => void leaveParty(activeParty.id)}>Leave</button>
              </div>
              <div className="mt-2 max-h-40 space-y-1 overflow-auto">
                {partyMessages.map((message) => (
                  <p key={message.id} className="text-sm">
                    <span className="text-[var(--cyan)]">{message.authorName}</span>
                    {message.meta?.volunteerRank && <span className="volunteer-badge">{message.meta.volunteerRank}</span>}
                    <span>: {message.text}</span>
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {parkId && (
        <button className="ghost-btn mb-2 w-full !py-1 text-sm" onClick={() => void toggleParkChatMute(parkId)}>
          {muteParkChat || mutedParks.includes(parkId) ? 'Turn park chat back on' : 'Mute park chat'}
        </button>
      )}
      <button className="ghost-btn mb-2 w-full !py-1 text-sm" onClick={() => void toggleParkChatMute()}>
        {muteParkChat ? 'Unmute all park chats' : 'Turn off park chat'}
      </button>
      {(muteParkChat || (parkId && mutedParks.includes(parkId) && channel.startsWith('park:'))) && channel.startsWith('park:') && (
        <p className="mb-2 text-xs text-[var(--muted)]">Park chat is muted. Your walk stays quiet until you turn it back on.</p>
      )}
      <div ref={listRef} className="min-h-0 flex-1 space-y-2 overflow-auto pr-1">
        {messages.map((message) => (
          <div key={message.id} className="flex gap-2 rounded-2xl bg-white/4 p-2">
            <AvatarPortrait id={message.authorId === useParcumStore.getState().authUser?.id ? useParcumStore.getState().profile.avatarId : 'human-meadow'} size={28} />
            <div>
            <ChatAuthor name={message.authorName} rank={message.meta?.volunteerRank} />
            {message.kind === 'announcement' && (
              <div className="announce-card mt-1">
                <p className="text-sm text-[var(--gold-2)]">{message.text}</p>
                {message.meta?.celebrateName && (
                  <button className="emerald-btn mt-2 !px-3 !py-1 text-xs" onClick={() => sendKudos(message.meta?.celebrateName ?? message.authorName)}>
                    Send Kudos 👏
                  </button>
                )}
              </div>
            )}
            {message.kind === 'badge' && (
              <p className="display text-sm text-[var(--leaf)]">Recognition · {message.text}</p>
            )}
            {message.kind === 'kudos' && <p className="text-sm text-[var(--gold-2)]">{message.text}</p>}
            {message.kind === 'invite' && (
              <div className="mt-1 rounded-xl border border-[var(--line)] p-2">
                <p className="text-sm">{message.text}</p>
                <div className="mt-2 flex gap-2">
                  <button
                    className="gold-btn !py-1 !text-sm"
                    onClick={() => {
                      const activity = activities.find((item) => item.id === message.meta?.activityId);
                      if (activity) void joinActivity(activity.id, activity.inviteCode);
                    }}
                  >
                    Join
                  </button>
                  <button
                    className="ghost-btn !py-1 !text-sm"
                    onClick={() => message.meta?.parkSlug && enterPark(message.meta.parkSlug)}
                  >
                    Navigate
                  </button>
                </div>
              </div>
            )}
            {(message.kind === 'text' || message.kind === 'system') && <p className="text-sm">{message.text}</p>}
            </div>
          </div>
        ))}
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (chatTab === 'party' && activePartyId) void sendPartyMessage(activePartyId, text);
          else sendChat(text);
          setText('');
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="flex-1 rounded-full border border-[var(--line)] bg-transparent px-3 py-2 outline-none"
          placeholder="Speak to the commons"
        />
        <button className="gold-btn !px-4" type="submit">
          Send
        </button>
      </form>
      {chatTab !== 'party' && (
        <button className="ghost-btn mt-2" onClick={() => sendKudos('the park circle')}>
          Send kudos
        </button>
      )}
      {chatTab === 'party' && activePartyId && (
        <button className="ghost-btn mt-2" onClick={() => void sendPartyMessage(activePartyId, 'Park invite from the party', 'invite')}>
          Share a park invite
        </button>
      )}
      <FriendsBlock />
    </aside>
  );
}

export function ProfilePanel() {
  const profile = useParcumStore((s) => s.profile);
  const updateProfile = useParcumStore((s) => s.updateProfile);
  const discloseOwnedBadge = useParcumStore((s) => s.discloseOwnedBadge);
  const rewards = useParcumStore((s) => s.rewards);
  const authUser = useParcumStore((s) => s.authUser);
  const authError = useParcumStore((s) => s.authError);
  const signUp = useParcumStore((s) => s.signUp);
  const signIn = useParcumStore((s) => s.signIn);
  const signOut = useParcumStore((s) => s.signOut);
  const upgradeGuest = useParcumStore((s) => s.upgradeGuest);
  const continueAsGuest = useParcumStore((s) => s.continueAsGuest);
  const friends = useParcumStore((s) => s.friends);
  const parks = useParcumStore((s) => s.parks);
  const enterPark = useParcumStore((s) => s.enterPark);
  const rewardsStats = useParcumStore((s) => s.rewards);
  const activities = useParcumStore((s) => s.activities);
  const continueWithGoogle = useParcumStore((s) => s.continueWithGoogle);
  const checkUsername = useParcumStore((s) => s.checkUsername);
  const usernameSuggestions = useParcumStore((s) => s.usernameSuggestions);
  const level = levelFromXp(profile.xp);
  const refreshSocial = useParcumStore((s) => s.refreshSocial);
  useEffect(() => {
    void refreshSocial();
  }, [refreshSocial]);
  const [mode, setMode] = useState<'signin' | 'signup'>('signup');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [login, setLogin] = useState('');
  const [guestName, setGuestName] = useState(profile.name);

  useEffect(() => {
    if (mode !== 'signup' || username.trim().length < 3) return;
    const handle = window.setTimeout(() => void checkUsername(username), 280);
    return () => window.clearTimeout(handle);
  }, [username, mode, checkUsername]);

  return (
    <aside className="panel absolute inset-x-3 bottom-24 top-28 z-20 overflow-auto rounded-3xl p-4 md:inset-auto md:right-4 md:top-24 md:h-[70vh] md:w-[380px]">
      <p className="display text-xs tracking-[0.35em] text-[var(--gold)]">EXPLORER</p>
      {!authUser || authUser.guest ? (
        <div className="mb-4 rounded-2xl border border-[var(--line)] p-3">
          <h3 className="display text-xl">{authUser?.guest ? 'Save your XP & Badges' : 'Sign Up / Sign In'}</h3>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {authUser?.guest ? 'Create an account to keep this guest progress.' : 'Use email and a password, continue with Google, or walk in as a guest.'}
          </p>
          <div className="mt-2 grid gap-2">
            <button className="gold-btn" onClick={() => void continueWithGoogle()}>Continue with Google</button>
            {!authUser && (
              <>
                <input className="rounded-xl border border-[var(--line)] bg-transparent px-3 py-2" placeholder="Guest nickname" value={guestName} onChange={(e) => setGuestName(e.target.value)} />
                <button className="ghost-btn" onClick={() => void continueAsGuest(guestName)}>Continue as Guest</button>
              </>
            )}
          </div>
          <div className="mt-2 flex gap-2">
            <button className={`chip ${mode === 'signup' ? 'active' : ''}`} onClick={() => setMode('signup')}>Sign Up</button>
            <button className={`chip ${mode === 'signin' ? 'active' : ''}`} onClick={() => setMode('signin')}>Sign In</button>
          </div>
          <div className="mt-2 grid gap-2">
            {mode === 'signup' && (
              <>
                <input className="rounded-xl border border-[var(--line)] bg-transparent px-3 py-2" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
                {usernameSuggestions.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {usernameSuggestions.map((suggestion) => (
                      <button key={suggestion} className="chip" onClick={() => setUsername(suggestion)}>
                        @{suggestion}
                      </button>
                    ))}
                  </div>
                )}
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
                else if (authUser?.guest) void upgradeGuest({ displayName: profile.name, username, email, password, archetype: profile.archetype });
                else void signUp({ username, email, password, displayName: profile.name });
              }}
            >
              {mode === 'signin' ? 'Sign In' : authUser?.guest ? 'Create Account' : 'Sign Up'}
            </button>
          </div>
        </div>
      ) : (
        <button className="ghost-btn mb-3" onClick={() => void signOut()}>Sign out</button>
      )}
      <div className="flex items-center gap-3">
        <AvatarPortrait id={profile.avatarId} size={64} />
        <div>
          <h3 className="display text-2xl">{profile.name}</h3>
          <p className="text-sm text-[var(--muted)]">
            {authUser?.username ? `@${authUser.username} · ` : ''}Level {level.level} · {profile.xp} XP
          </p>
        </div>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-[var(--gold)]" style={{ width: `${Math.round(level.progress * 100)}%` }} />
      </div>
      <div className="mt-4 grid gap-2">
        <input
          className="rounded-xl border border-[var(--line)] bg-transparent px-3 py-2"
          value={profile.name}
          onChange={(e) => updateProfile({ name: e.target.value })}
        />
        {authUser && !authUser.guest && (
          <input
            className="rounded-xl border border-[var(--line)] bg-transparent px-3 py-2"
            defaultValue={authUser.username ?? ''}
            placeholder="@username"
            onBlur={(e) => {
              if (e.target.value.trim()) {
                void backend.updateProfile({ username: e.target.value.trim() }).then((result) => useParcumStore.getState().applyUser(result.user));
              }
            }}
          />
        )}
        <AvatarPicker value={profile.avatarId} onChange={(avatarId) => updateProfile({ avatarId })} />
        <div className="grid grid-cols-2 gap-2 text-xs text-[var(--muted)]">
          <p>Arcade chips: {profile.chips}</p>
          <p>Check-ins: {profile.history.length}</p>
          <p>Friends: {friends.length}</p>
          <p>Badges: {profile.badges.length}</p>
          <p>Hosted: {rewardsStats.filter((badge) => badge.id === 'first-host' && badge.unlocked).length ? 'Yes' : 'See badges'}</p>
          <p>Level {level.level}</p>
        </div>
        <p className="text-sm text-[var(--gold)]">Activity Interests</p>
        <div className="flex flex-wrap gap-2">
          {ACTIVITY_INTERESTS.map((interest) => (
            <button
              key={interest}
              className={`chip ${profile.interests.includes(interest) ? 'active' : ''}`}
              onClick={() => updateProfile({
                interests: profile.interests.includes(interest)
                  ? profile.interests.filter((item) => item !== interest)
                  : [...profile.interests, interest],
              })}
            >
              {interest}
            </button>
          ))}
        </div>
        <p className="text-sm text-[var(--gold)]">Favorite Parks</p>
        {profile.favoriteParks.length === 0 && <p className="text-xs text-[var(--muted)]">Heart a park from the map preview or inside the park.</p>}
        {profile.favoriteParks.map((parkId) => {
          const park = parks.find((item) => item.id === parkId) ?? parkById(parkId);
          return (
            <button key={parkId} className="ghost-btn w-full !py-1 text-left text-sm" onClick={() => park && enterPark(park.slug)}>
              {park?.name ?? parkId} →
            </button>
          );
        })}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={authUser?.notifyInterests ?? true}
            onChange={(e) => {
              if (!authUser) return;
              void import('../lib/backend.ts').then(({ backend }) =>
                backend.updateProfile({ notifyInterests: e.target.checked }).then((result) => useParcumStore.getState().applyUser(result.user)),
              );
            }}
          />
          Notify me when a new activity matches my interests
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={authUser?.notifyFavorites ?? true}
            onChange={(e) => {
              if (!authUser) return;
              void import('../lib/backend.ts').then(({ backend }) =>
                backend.updateProfile({ notifyFavorites: e.target.checked }).then((result) => useParcumStore.getState().applyUser(result.user)),
              );
            }}
          />
          Notify me for new activities in my Favorite Parks
        </label>
        <div className="flex gap-2">
          <button
            className={`chip ${(authUser?.notifyInterestScope ?? 'selected') === 'selected' ? 'active' : ''}`}
            onClick={() => authUser && void import('../lib/backend.ts').then(({ backend }) => backend.updateProfile({ notifyInterestScope: 'selected' }).then((result) => useParcumStore.getState().applyUser(result.user)))}
          >
            Only selected interests
          </button>
          <button
            className={`chip ${authUser?.notifyInterestScope === 'all' ? 'active' : ''}`}
            onClick={() => authUser && void import('../lib/backend.ts').then(({ backend }) => backend.updateProfile({ notifyInterestScope: 'all' }).then((result) => useParcumStore.getState().applyUser(result.user)))}
          >
            All activities
          </button>
        </div>
        <button
          className="ghost-btn !py-1 text-sm"
          onClick={() => {
            if (typeof Notification !== 'undefined') void Notification.requestPermission();
          }}
        >
          Enable browser notifications
        </button>
        <select
          className="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2"
          value={profile.archetype}
          onChange={(e) => updateProfile({ archetype: e.target.value as typeof profile.archetype })}
        >
          {ARCHETYPES.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <textarea
          className="rounded-xl border border-[var(--line)] bg-transparent px-3 py-2"
          value={profile.bio}
          onChange={(e) => updateProfile({ bio: e.target.value })}
        />
        <label className="text-sm text-[var(--muted)]">
          Avatar hue
          <input
            type="range"
            min={0}
            max={360}
            value={profile.avatarHue}
            onChange={(e) => updateProfile({ avatarHue: Number(e.target.value) })}
            className="w-full"
          />
        </label>
      </div>
      <VolunteerProfileCard />
      <ChessProfileCard />
      <h4 className="mt-4 text-sm text-[var(--gold-2)]">Badges & Achievements</h4>
      <p className="mt-1 text-xs text-[var(--muted)]">Trophy case</p>
      <div className="mt-2 grid gap-2">
        {(rewards.length ? rewards : BADGES.map((badge) => ({
          ...badge,
          unlocked: profile.badges.includes(badge.id),
          earnedAt: null,
          progress: { current: profile.badges.includes(badge.id) ? 1 : 0, goal: badge.goal ?? 1 },
        }))).filter((badge) => badge.unlocked).map((badge) => (
          <div key={badge.id} className="trophy-card unlocked">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-[var(--gold-2)]">{badge.name}</strong>
              <span className={`text-[10px] uppercase rarity-${badge.rarity ?? 'common'}`}>{badge.rarity ?? 'common'}</span>
            </div>
            <p className="text-xs text-[var(--muted)]">{badge.description}</p>
            <p className="mt-1 text-[10px] text-[var(--cyan)]">+{badge.xp ?? 25} XP{badge.earnedAt ? ` · Unlocked ${new Date(badge.earnedAt).toLocaleString()}` : ''}</p>
            <button className="chip mt-2" onClick={() => void discloseOwnedBadge(badge.id)}>Disclose</button>
          </div>
        ))}
        {(rewards.length ? rewards : []).every((badge) => !badge.unlocked) && profile.badges.length === 0 && (
          <p className="text-xs text-[var(--muted)]">Unlock your first badge by visiting a park, hosting, or volunteering.</p>
        )}
      </div>
      <p className="mt-3 text-xs text-[var(--muted)]">Achievements in progress</p>
      <div className="mt-2 grid gap-2">
        {(rewards.length ? rewards : BADGES.map((badge) => ({
          ...badge,
          unlocked: profile.badges.includes(badge.id),
          earnedAt: null,
          progress: { current: profile.badges.includes(badge.id) ? 1 : 0, goal: badge.goal ?? 1 },
        }))).filter((badge) => !badge.unlocked).map((badge) => (
          <div key={badge.id} className="trophy-card">
            <div className="flex items-center justify-between">
              <strong className="text-[var(--muted)]">{badge.name}</strong>
              <span className={`text-[10px] uppercase rarity-${badge.rarity ?? 'common'}`}>{badge.rarity ?? 'common'}</span>
            </div>
            <p className="text-xs text-[var(--muted)]">{badge.description}</p>
            <div className="mt-1">
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-[var(--emerald)]" style={{ width: `${Math.round((badge.progress.current / Math.max(1, badge.progress.goal)) * 100)}%` }} />
              </div>
              <p className="mt-1 text-[10px] text-[var(--muted)]">{badge.progress.current}/{badge.progress.goal}</p>
            </div>
          </div>
        ))}
      </div>
      <FriendsBlock />
      <h4 className="mt-4 text-sm text-[var(--gold)]">Your scheduled activities</h4>
      <ul className="mt-2 space-y-1 text-sm text-[var(--muted)]">
        {activities.filter((activity) => activity.hostId === (authUser?.id ?? profile.id)).slice(0, 6).map((activity) => (
          <li key={activity.id}>{activity.title} · {new Date(activity.startsAt).toLocaleString()} · {slotsLabel(activity)}</li>
        ))}
      </ul>
      <h4 className="mt-4 text-sm text-[var(--gold)]">Activity history</h4>
      <ul className="mt-2 space-y-1 text-sm text-[var(--muted)]">
        {profile.history.length === 0 && <li>No check-ins yet.</li>}
        {profile.history.map((item) => (
          <li key={`${item.activityId}-${item.at}`}>{item.title}</li>
        ))}
      </ul>
    </aside>
  );
}

export function PrivacyPanel() {
  const profile = useParcumStore((s) => s.profile);
  const togglePrivacy = useParcumStore((s) => s.togglePrivacy);
  const generatePresenceProof = useParcumStore((s) => s.generatePresenceProof);
  const backupPasskey = useParcumStore((s) => s.backupPasskey);
  const lastProof = useParcumStore((s) => s.lastProof);
  const midnight = useParcumStore((s) => s.midnight);
  const [inspect, setInspect] = useState(false);

  return (
    <aside className="panel absolute inset-x-3 bottom-24 top-28 z-20 overflow-auto rounded-3xl p-4 md:inset-auto md:right-4 md:top-24 md:h-[70vh] md:w-[420px]">
      <p className="display text-xs tracking-[0.35em] text-[var(--gold)]">PARCUM PRIVACY</p>
      <h3 className="display text-2xl">Privacy Shield: {profile.privacyShield ? 'Active' : 'Paused'}</h3>
      <p className="mt-2 text-sm text-[var(--muted)]">
        Your exact GPS stays on your phone. Parcum only verifies you're inside the park.
      </p>
      <p className="mt-2 text-sm text-[var(--leaf)]">Protected & Free (Sponsored by Parcum)</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="gold-btn" onClick={() => void generatePresenceProof()}>
          Confirm I'm in this park
        </button>
        <button className="ghost-btn" onClick={togglePrivacy}>
          {profile.privacyShield ? 'Pause shield' : 'Turn shield on'}
        </button>
      </div>
      {midnight?.identityId && (
        <p className="mt-3 text-xs text-[var(--muted)]">This phone already holds your private park identity.</p>
      )}
      <button className="ghost-btn mt-3" onClick={() => setInspect((value) => !value)}>
        {inspect ? 'Hide Midnight ZK Proof' : 'Inspect Midnight ZK Proof'}
      </button>
      {inspect && lastProof && (
        <div className="mt-4 space-y-2">
          <p className="text-sm">
            Circuit <strong>{lastProof.circuit}</strong> · {lastProof.verified ? 'verified' : 'rejected'}
          </p>
          {lastProof.fields.map((field) => (
            <div key={field.label} className="rounded-xl border border-[var(--line)] p-2">
              <p className="text-[10px] uppercase tracking-widest text-[var(--gold)]">
                {field.visibility === 'private-witness'
                  ? 'Private Witness (never leaves device)'
                  : field.visibility === 'public-ledger'
                    ? 'Public Disclosed State'
                    : 'Proof'}
              </p>
              <p className="text-sm">{field.label}</p>
              <p className="break-all text-xs text-[var(--muted)]">{field.value}</p>
            </div>
          ))}
          {lastProof.receipt && (
            <div className="rounded-xl border border-[var(--line)] p-2">
              <p className="text-[10px] uppercase tracking-widest text-[var(--gold)]">DUST Sponsor Receipt</p>
              <p className="text-sm">You paid 0. Parcum sponsored the network fee.</p>
              <p className="break-all text-xs text-[var(--muted)]">{lastProof.receipt.feeOfferId}</p>
            </div>
          )}
          {passkeySupported() && (
            <button className="ghost-btn" onClick={() => void backupPasskey()}>
              Back up with Face ID / Passkey
            </button>
          )}
        </div>
      )}
      {inspect && !lastProof && (
        <p className="mt-3 text-sm text-[var(--muted)]">Confirm a park visit to inspect the proof.</p>
      )}
    </aside>
  );
}

export function QrPanel() {
  const parkId = useParcumStore((s) => s.selectedParkId);
  const parks = useParcumStore((s) => s.parks);
  const park = parkById(parkId ?? '') ?? parks[0];
  const [dataUrl, setDataUrl] = useState<string>('');
  const web = parkWebUrl(park.slug);
  const native = parkNativeUri(park.slug);

  useEffect(() => {
    void parkQrDataUrl(park.slug).then(setDataUrl);
  }, [park.slug]);

  const download = async (kind: 'png' | 'svg') => {
    if (kind === 'png') {
      const url = dataUrl || (await parkQrDataUrl(park.slug));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${park.slug}-parcum.png`;
      a.click();
      return;
    }
    const svg = await parkQrSvg(park.slug);
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${park.slug}-parcum.svg`;
    a.click();
  };

  return (
    <aside className="panel absolute inset-x-3 bottom-24 top-28 z-20 overflow-auto rounded-3xl p-4 md:inset-auto md:right-4 md:top-24 md:w-[380px]">
      <p className="display text-xs tracking-[0.35em] text-[var(--gold)]">PARK SHARE KIT</p>
      <h3 className="display text-2xl">{park.name}</h3>
      {dataUrl && <img src={dataUrl} alt={`QR for ${park.name}`} className="mx-auto mt-3 w-52 rounded-2xl bg-[#f4efe4] p-2" />}
      <p className="mt-3 break-all text-xs text-[var(--muted)]">{web}</p>
      <p className="break-all text-xs text-[var(--leaf)]">{native}</p>
      <div className="mt-3 flex gap-2">
        <button className="gold-btn" onClick={() => void download('png')}>
          PNG
        </button>
        <button className="ghost-btn" onClick={() => void download('svg')}>
          SVG
        </button>
      </div>
      <div className="mt-4 rounded-2xl border border-dashed border-[var(--gold)] p-4 text-center">
        <p className="display text-lg">Printable park flyer</p>
        <p className="text-sm text-[var(--muted)]">Scan to enter {park.name} and see live activities.</p>
      </div>
    </aside>
  );
}

export function ScanPanel() {
  const enterPark = useParcumStore((s) => s.enterPark);
  const setToast = useParcumStore((s) => s.setToast);
  const [value, setValue] = useState('');
  return (
    <aside className="panel absolute inset-x-3 bottom-24 top-28 z-20 rounded-3xl p-4 md:inset-auto md:right-4 md:top-24 md:w-[380px]">
      <h3 className="display text-2xl">QR link simulator</h3>
      <p className="mt-2 text-sm text-[var(--muted)]">Paste a park URL, native URI, or slug to land inside that ARPG world.</p>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="mt-3 w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2"
        placeholder="parcum://park/central-park"
      />
      <button
        className="gold-btn mt-3"
        onClick={() => {
          const slug = parseParkTarget(value);
          if (!slug) setToast('Could not read a park code.');
          else enterPark(slug);
        }}
      >
        Enter park
      </button>
    </aside>
  );
}

export function ActivityPanel() {
  const id = useParcumStore((s) => s.selectedActivityId);
  const activity = useParcumStore((s) => s.activities.find((item) => item.id === id));
  const joinActivity = useParcumStore((s) => s.joinActivity);
  const guestCheckIn = useParcumStore((s) => s.guestCheckIn);
  const authUser = useParcumStore((s) => s.authUser);
  const setPanel = useParcumStore((s) => s.setPanel);
  const player = useParcumStore((s) => s.player);
  const [guest, setGuest] = useState('Guest Explorer');
  const [code, setCode] = useState('');
  if (!activity) return null;
  const park = parkById(activity.parkId);
  const dist = Math.round(Math.hypot(activity.x - player.x, activity.y - player.y));

  return (
    <aside className="panel absolute inset-x-3 bottom-24 z-20 max-h-[55vh] overflow-auto rounded-3xl p-4 md:left-auto md:right-4 md:w-[420px]">
      <p className="text-xs text-[var(--gold)]">{activity.category}</p>
      <h3 className="display text-2xl">{activity.title}</h3>
      <p className="text-sm text-[var(--muted)]">
        {park?.name} · host {activity.hostName} · {slotsLabel(activity)} · {dist}m
      </p>
      <p className="mt-1 text-xs text-[var(--muted)]">
        {new Date(activity.startsAt).toLocaleString()} – {new Date(activity.endsAt).toLocaleTimeString()}
      </p>
      <p className="mt-2 text-sm">{activity.description}</p>
      <p className="mt-2 text-xs text-[var(--leaf)]">Protected & Free (Sponsored by Parcum)</p>
      {activity.visibility === 'private' && (
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Invite code"
          className="mt-3 w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2"
        />
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="gold-btn" disabled={remainingSlots(activity) <= 0} onClick={() => void joinActivity(activity.id, code || activity.inviteCode)}>
          {remainingSlots(activity) <= 0 ? 'Full' : authUser ? 'Join / Sign in' : 'Sign in to join'}
        </button>
        <button className="ghost-btn" onClick={() => setPanel('none')}>
          Close
        </button>
        {authUser && activity.hostId === authUser.id && (
          <button
            className="ghost-btn"
            onClick={() => {
              void fetch(`/api/activities/${activity.id}/cancel`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: '{}' });
              setPanel('none');
            }}
          >
            Cancel activity
          </button>
        )}
      </div>
      <div className="mt-3 grid gap-2">
        <input
          value={guest}
          onChange={(e) => setGuest(e.target.value)}
          className="w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2"
        />
        <button className="ghost-btn w-full" onClick={() => guestCheckIn(guest, activity.id)}>
          Guest check-in
        </button>
      </div>
    </aside>
  );
}

export function CreatePanel() {
  const parks = useParcumStore((s) => s.parks);
  const nearbyParks = useParcumStore((s) => s.nearbyParks);
  const selectedParkId = useParcumStore((s) => s.selectedParkId);
  const player = useParcumStore((s) => s.player);
  const activities = useParcumStore((s) => s.activities);
  const createActivity = useParcumStore((s) => s.createActivity);
  const enterPark = useParcumStore((s) => s.enterPark);
  const exploreState = useParcumStore((s) => s.exploreState);
  const searchRemoteParks = useParcumStore((s) => s.searchRemoteParks);
  const setQuery = useParcumStore((s) => s.setQuery);
  const [search, setSearch] = useState('');
  const [chosenId, setChosenId] = useState(selectedParkId ?? '');
  const [title, setTitle] = useState('Lantern circle');
  const [category, setCategory] = useState<(typeof ACTIVITY_CATEGORIES)[number]>('Social');
  const [description, setDescription] = useState('A small gathering on the lawn.');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [capacity, setCapacity] = useState(10);
  const [day, setDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState(() => new Date().toTimeString().slice(0, 5));
  const [endTime, setEndTime] = useState(() => new Date(Date.now() + 2 * 60 * 60_000).toTimeString().slice(0, 5));
  useEffect(() => {
    if (selectedParkId) setChosenId(selectedParkId);
  }, [selectedParkId]);
  const chosen = parks.find((park) => park.id === chosenId || park.slug === chosenId);
  const matches = parks
    .filter((park) => !search || park.name.toLowerCase().includes(search.toLowerCase()) || park.city.toLowerCase().includes(search.toLowerCase()))
    .slice(0, 8);
  const mapParks = nearbyParks.length ? nearbyParks : parks.slice(0, 12);

  return (
    <section className="panel absolute inset-x-3 bottom-24 top-20 z-20 overflow-auto rounded-3xl p-4 pb-24 md:inset-x-8 md:bottom-24 md:top-20">
      <h3 className="display text-3xl">Create your activity in the park</h3>
      <p className="mt-1 text-sm text-[var(--muted)]">Pick a park from the map or search by name, then place the gathering.</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <div>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Pick a state" className="rounded-full border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2 text-sm" defaultValue="" onChange={(e) => void exploreState(e.target.value)}>
              <option value="">Pick from the map</option>
              {['PA', 'FL', 'TX', 'NY', 'CA', 'DC'].map((code) => (
                <option key={code} value={code}>{code}</option>
              ))}
            </select>
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setQuery(e.target.value);
              }}
              placeholder="Search by park name"
              className="min-w-[12rem] flex-1 rounded-full border border-[var(--line)] bg-transparent px-3 py-2 text-sm"
            />
            <button className="ghost-btn !py-1 text-sm" onClick={() => void searchRemoteParks()}>Search</button>
          </div>
          <div className="mt-3 grid max-h-56 gap-2 overflow-auto">
            {(search ? matches : mapParks).map((park) => (
              <button key={park.id} className={`rounded-2xl border p-2 text-left ${chosen?.id === park.id ? 'border-[var(--gold)]' : 'border-[var(--line)]'}`} onClick={() => setChosenId(park.id)}>
                <strong>{park.name}</strong>
                <p className="text-xs text-[var(--muted)]">{park.city}, {park.state}</p>
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-2">
          <input className="rounded-xl border border-[var(--line)] bg-transparent px-3 py-2" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" />
          <select className="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2" value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
            {ACTIVITY_CATEGORIES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <textarea className="rounded-xl border border-[var(--line)] bg-transparent px-3 py-2" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" />
          <label className="text-xs text-[var(--muted)]">Day<input type="date" className="mt-1 w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2" value={day} onChange={(e) => setDay(e.target.value)} /></label>
          <label className="text-xs text-[var(--muted)]">Start time<input type="time" className="mt-1 w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2" value={startTime} onChange={(e) => setStartTime(e.target.value)} /></label>
          <label className="text-xs text-[var(--muted)]">End time<input type="time" className="mt-1 w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2" value={endTime} onChange={(e) => setEndTime(e.target.value)} /></label>
          <label className="text-xs text-[var(--muted)]">Number of open slots<input type="number" min={2} className="mt-1 w-full rounded-xl border border-[var(--line)] bg-transparent px-3 py-2" value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} /></label>
          <p className="text-xs text-[var(--gold)]">Visible on the park map from 10 min before start until 5 min after end.</p>
          <select className="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2" value={visibility} onChange={(e) => setVisibility(e.target.value as typeof visibility)}>
            <option value="public">Public</option>
            <option value="private">Private</option>
          </select>
          <button
            className="gold-btn"
            onClick={() => {
              if (!chosen) return;
              createActivity({
                parkId: chosen.id,
                title,
                category,
                description,
                startsAt: new Date(`${day}T${startTime}`).getTime(),
                endsAt: new Date(`${day}T${endTime}`).getTime(),
                capacity,
                visibility,
                inviteCode: visibility === 'private' ? `PARC-${Math.floor(1000 + Math.random() * 9000)}` : undefined,
                zkGate: visibility === 'private',
                x: player.x + (activities.filter((item) => item.parkId === chosen.id).length % 5) * 36,
                y: player.y + Math.floor(activities.filter((item) => item.parkId === chosen.id).length / 5) * 28,
              });
              enterPark(chosen.slug);
            }}
          >
            Publish activity
          </button>
          <button className="ghost-btn" onClick={() => setChosenId(selectedParkId ?? chosenId)}>
            Use my current GPS spot
          </button>
        </div>
      </div>
    </section>
  );
}
