import { useState } from 'react';
import { useStore } from '../../store';
import { cancelInvite, createTeam, invite, leaveTeam, makeOwner, myEmail, openTeam, removeMember, renameTeam, signInWithEmail, signInWithGoogle, signOut, useAccount } from '../../cloud/account';
import { useSync } from '../../cloud/sync';

const GOOGLE = (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

function NotConfigured() {
  return (
    <div className="panel" style={{ maxWidth: 640 }}>
      <b>Accounts aren’t switched on yet.</b>
      <p style={{ color: 'var(--body)', margin: '8px 0 0' }}>Your cards are saved in this browser. Once your GA Draw admin connects the account service, you can sign in here and your cards move to your staff’s account.</p>
    </div>
  );
}

export function SignIn() {
  const { configured, session } = useAccount();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  if (session) {
    location.hash = 'staff';
    return null;
  }
  return (
    <div style={{ maxWidth: 560, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 26 }}>
      <div>
        <div className="label">Account</div>
        <h1>
          Sign in to <i>your staff</i>
        </h1>
        <p className="lede">Your cards save to your staff’s account, so they’re on every computer and tablet, and the whole staff works on the same cards.</p>
      </div>
      {!configured ? (
        <NotConfigured />
      ) : sent ? (
        <div className="panel" style={{ border: '2px solid var(--green)' }}>
          <b style={{ fontSize: 18 }}>Check your email.</b>
          <p style={{ color: 'var(--body)', margin: '8px 0 0' }}>
            We sent a sign-in link to <b>{email.trim()}</b>. Open it on this device. It can take a minute; check spam if it doesn’t show up.
          </p>
          <button className="link" style={{ padding: '10px 0 0' }} onClick={() => setSent(false)}>
            Use a different email
          </button>
        </div>
      ) : (
        <>
          <button className="btn2" style={{ minHeight: 52, fontSize: 17, display: 'flex', gap: 12, justifyContent: 'center', alignItems: 'center', background: '#fff' }} onClick={() => signInWithGoogle()}>
            {GOOGLE} Continue with Google
          </button>
          <div className="row" style={{ alignItems: 'center', gap: 12 }}>
            <span style={{ flex: 1, borderTop: '1px solid var(--line)' }} />
            <span className="label">or get a link by email</span>
            <span style={{ flex: 1, borderTop: '1px solid var(--line)' }} />
          </div>
          <form
            className="row"
            style={{ gap: 10 }}
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              const ok = await signInWithEmail(email);
              setBusy(false);
              if (ok) setSent(true);
            }}
          >
            <label htmlFor="signin-email" className="sr-only">
              Email
            </label>
            <input type="text" inputMode="email" autoComplete="email" id="signin-email" placeholder="you@school.org" value={email} onChange={(e) => setEmail(e.target.value)} style={{ flex: '1 1 240px', width: 'auto' }} />
            <button className="cta" type="submit" disabled={busy || !/\S+@\S+\.\S+/.test(email)}>
              {busy ? 'Sending…' : 'Email me a link'}
            </button>
          </form>
          <p className="label" style={{ margin: 0 }}>
            No password. If your staff invited you, use the email they invited and you’ll join them when you sign in.
          </p>
        </>
      )}
    </div>
  );
}

export function Staff() {
  const { configured, ready, session, teams, teamId, members, invites, busy } = useAccount();
  const sync = useSync();
  const staffName = useStore((s) => s.team.staff);
  const [name, setName] = useState(staffName);
  const [email, setEmail] = useState('');
  if (!configured) {
    return (
      <>
        <div className="label">Account</div>
        <h1>Your staff</h1>
        <NotConfigured />
      </>
    );
  }
  if (!ready) return <p className="label">Checking your account…</p>;
  if (!session) {
    location.hash = 'sign-in';
    return null;
  }
  const me = members.find((m) => m.user_id === session.user.id);
  const owner = me?.role === 'owner';
  const team = teams.find((t) => t.id === teamId);

  if (!teamId) {
    return (
      <div style={{ maxWidth: 720, display: 'flex', flexDirection: 'column', gap: 26 }}>
        <div>
          <div className="label">Signed in as {myEmail()}</div>
          <h1>
            Set up <i>your staff</i>
          </h1>
          <p className="lede">Start a staff and the cards in this browser move to it. Then invite the rest of your coaches.</p>
        </div>
        {teams.length > 0 && (
          <section>
            <div className="sect">
              <h2>Your staffs</h2>
            </div>
            {teams.map((t) => (
              <div key={t.id} className="row" style={{ alignItems: 'center', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
                <b>{t.name || 'Unnamed staff'}</b>
                <button className="btn2" disabled={busy} onClick={() => openTeam(t.id)}>
                  Open
                </button>
              </div>
            ))}
          </section>
        )}
        <section>
          <div className="sect">
            <h2>Start a new staff</h2>
          </div>
          <form
            className="row"
            style={{ gap: 10, paddingTop: 14 }}
            onSubmit={(e) => {
              e.preventDefault();
              void createTeam(name);
            }}
          >
            <label htmlFor="team-name" className="sr-only">
              Staff or school name
            </label>
            <input type="text" id="team-name" placeholder="e.g. Grady Football" value={name} onChange={(e) => setName(e.target.value)} style={{ flex: '1 1 260px', width: 'auto' }} />
            <button className="cta" type="submit" disabled={busy}>
              {busy ? 'Setting up…' : 'Start the staff'}
            </button>
          </form>
          <p className="label">Waiting on an invite? Ask a coach on your staff to invite {myEmail()}, then sign in again.</p>
        </section>
        <button className="link" style={{ alignSelf: 'flex-start', padding: 0 }} onClick={() => signOut()}>
          Sign out
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="label">Signed in as {myEmail()}</div>
      <h1>{team?.name || 'Your staff'}</h1>
      <p className="lede">Everyone here works on the same cards. Changes show up for the others within a few seconds.</p>
      <div className="row" style={{ gap: 48, alignItems: 'flex-start', marginTop: 32 }}>
        <section style={{ flex: '2 1 460px' }}>
          <div className="sect">
            <h2>Coaches</h2>
            <span className="label">{members.length}</span>
          </div>
          {members.map((m) => (
            <div key={m.user_id} className="row" style={{ alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
              <div style={{ flex: '1 1 220px' }}>
                <b>{m.name || m.email}</b> {m.user_id === session.user.id && <span className="label">(you)</span>}
                <br />
                <span className="label">{m.email}</span>
              </div>
              <span className="tag">{m.role === 'owner' ? 'Owner' : 'Coach'}</span>
              {owner && m.user_id !== session.user.id && (
                <>
                  {m.role !== 'owner' && (
                    <button className="link" style={{ padding: 0 }} onClick={() => makeOwner(m.user_id)}>
                      Make owner
                    </button>
                  )}
                  <button
                    className="link"
                    style={{ padding: 0 }}
                    onClick={() => {
                      if (confirm(`Remove ${m.name || m.email} from the staff? They lose access to its cards.`)) void removeMember(m.user_id);
                    }}
                  >
                    Remove
                  </button>
                </>
              )}
            </div>
          ))}
          {invites.map((i) => (
            <div key={i.email} className="row" style={{ alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
              <div style={{ flex: '1 1 220px' }}>
                <b>{i.email}</b>
                <br />
                <span className="label">Invited. They join when they sign in with this email.</span>
              </div>
              <button className="link" style={{ padding: 0 }} onClick={() => cancelInvite(i.email)}>
                Cancel
              </button>
            </div>
          ))}
          <form
            className="row"
            style={{ gap: 10, paddingTop: 16 }}
            onSubmit={async (e) => {
              e.preventDefault();
              if (await invite(email)) {
                useStore.getState().toast(`Invited ${email.trim()}. Tell them to sign in at this site with that email.`, 'good');
                setEmail('');
              }
            }}
          >
            <label htmlFor="invite-email" className="sr-only">
              Coach’s email
            </label>
            <input type="text" inputMode="email" id="invite-email" placeholder="Coach’s email" value={email} onChange={(e) => setEmail(e.target.value)} style={{ flex: '1 1 240px', width: 'auto' }} />
            <button className="cta" type="submit" disabled={!email.trim()}>
              Invite
            </button>
          </form>
          <p className="label">We don’t email them yet: send them this site’s address and the email you used.</p>
        </section>
        <aside className="side" style={{ flex: '1 1 260px' }}>
          <section>
            <div className="sect">
              <h2>Saving</h2>
            </div>
            <p style={{ color: 'var(--body)', margin: '10px 0 0' }}>{SYNC_TEXT[sync.status]}</p>
            {sync.status === 'error' && <p className="label">{sync.detail}</p>}
          </section>
          {owner && (
            <section>
              <div className="sect">
                <h2>Staff name</h2>
              </div>
              <RenameTeam key={team?.id} current={team?.name ?? ''} />
            </section>
          )}
          <section style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-start' }}>
            <div className="sect" style={{ alignSelf: 'stretch' }}>
              <h2>Account</h2>
            </div>
            {teams.length > 1 && (
              <select aria-label="Switch staff" value={teamId} onChange={(e) => openTeam(e.target.value)}>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name || 'Unnamed staff'}
                  </option>
                ))}
              </select>
            )}
            <button className="link" style={{ padding: 0 }} onClick={() => signOut()}>
              Sign out
            </button>
            <button
              className="link"
              style={{ padding: 0, color: 'var(--muted)' }}
              onClick={() => {
                if (confirm('Leave this staff? You lose access to its cards until someone invites you again.')) void leaveTeam();
              }}
            >
              Leave this staff
            </button>
          </section>
        </aside>
      </div>
    </>
  );
}

export const SYNC_TEXT: Record<string, string> = {
  off: 'Saved in this browser only.',
  loading: 'Loading your staff’s cards…',
  saving: 'Saving…',
  saved: 'All changes saved to your staff.',
  offline: 'You’re offline. Changes save here and send when you’re back online.',
  error: 'Couldn’t save to your staff just now. Changes are kept here and will retry.',
};

function RenameTeam({ current }: { current: string }) {
  const [name, setName] = useState(current);
  return (
    <form
      className="row"
      style={{ gap: 8, paddingTop: 12 }}
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        void renameTeam(name.trim());
        useStore.getState().setTeam({ staff: name.trim() });
      }}
    >
      <input type="text" aria-label="Staff name" value={name} onChange={(e) => setName(e.target.value)} style={{ flex: 1 }} />
      <button className="btn2" type="submit">
        Save
      </button>
    </form>
  );
}
