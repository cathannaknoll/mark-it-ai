import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../brand/Mark';
import { getAllowance } from '../lib/api';
import { conversations } from '../lib/conversations';
import { useHealth } from '../lib/health';
import type { Allowance } from '../../shared/answer';

const PLANS = [
  { id: 'visitor', name: 'Visitor', who: 'Try Alfie without an account.', items: ['A small introductory allowance', 'Standard strategic assistance', 'History kept in this browser only'] },
  { id: 'free', name: 'Free', who: 'For marketers getting started.', items: ['A monthly request allowance', 'Saved conversation history', 'Standard strategic assistance'] },
  { id: 'paid', name: 'Paid', who: 'For leaders who use Alfie every week.', items: ['Higher allowances', 'Research mode with live sources', 'Interactive models and exports'] },
  { id: 'team', name: 'Team', who: 'Coming later.', items: ['Shared projects', 'Collaboration', 'Admin controls'] },
] as const;

function Meter({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const pct = limit ? Math.min(100, (used / limit) * 100) : 0;
  return (
    <div className="mk-meter">
      <div className="mk-meter__row">
        <span>{label}</span>
        <span className="mk-num">{limit === null ? `${used} used` : `${used} of ${limit}`}</span>
      </div>
      {limit !== null && <div className="mk-meter__track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used}><span style={{ width: `${pct}%` }} /></div>}
    </div>
  );
}

export default function Account() {
  const health = useHealth();
  const [allowance, setAllowance] = useState<Allowance | null>(null);
  const [improve, setImprove] = useState(() => localStorage.getItem('markit.improve') === 'on');
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    getAllowance().then(setAllowance);
  }, []);

  return (
    <div className="mk-account">
      <header className="mk-account__top">
        <Link to="/" aria-label="mark-it ai home"><Logo size={20} /></Link>
        <Link to="/app" className="mk-link">Back to conversations</Link>
      </header>
      <main className="mk-account__main">
        <h1 className="mk-serif-h">Account and usage</h1>

        <section className="mk-panel" aria-labelledby="signin-h">
          <h2 id="signin-h" className="mk-panel__h">Sign in</h2>
          {health.accounts ? (
            <p>Sign in with your email to keep your conversations across devices.</p>
          ) : (
            <p>Accounts open with the controlled beta. Until then, Alfie works without signing in and your history stays in this browser.</p>
          )}
          <div className="mk-row">
            <button type="button" className="mk-btn" disabled={!health.accounts}>Sign in</button>
            <button type="button" className="mk-btn mk-btn--quiet" disabled={!health.accounts}>Create account</button>
          </div>
        </section>

        <section className="mk-panel" aria-labelledby="usage-h">
          <h2 id="usage-h" className="mk-panel__h">Usage this month</h2>
          {allowance ? (
            <>
              <Meter label="Requests" used={allowance.requestsUsed} limit={allowance.requestsLimit} />
              <Meter label="Research" used={allowance.researchUsed} limit={allowance.researchLimit} />
              {allowance.resetsAt && <p className="mk-meta">Resets {new Date(allowance.resetsAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}</p>}
            </>
          ) : (
            <p className="mk-meta">Usage appears here once Alfie’s live answers are switched on. Allowances are counted and enforced on the server.</p>
          )}
        </section>

        <section className="mk-panel" aria-labelledby="plans-h">
          <h2 id="plans-h" className="mk-panel__h">Plans</h2>
          <p className="mk-meta">Pricing and allowances are not set yet. Nothing here can be purchased.</p>
          <div className="mk-plans">
            {PLANS.map((p) => (
              <div key={p.id} className={`mk-plan${allowance?.plan === p.id ? ' is-current' : ''}`}>
                <p className="mk-plan__name">{p.name}{allowance?.plan === p.id && <span className="mk-badge">Current</span>}</p>
                <p className="mk-plan__who">{p.who}</p>
                <ul>{p.items.map((i) => <li key={i}>{i}</li>)}</ul>
                {p.id === 'paid' && <button type="button" className="mk-btn mk-btn--quiet" disabled>{health.billing ? 'Upgrade' : 'Upgrades open at launch'}</button>}
              </div>
            ))}
          </div>
        </section>

        <section className="mk-panel" aria-labelledby="privacy-h">
          <h2 id="privacy-h" className="mk-panel__h">Privacy</h2>
          <label className="mk-switch">
            <input
              type="checkbox"
              checked={improve}
              onChange={(e) => {
                setImprove(e.target.checked);
                localStorage.setItem('markit.improve', e.target.checked ? 'on' : 'off');
              }}
            />
            <span>
              <strong>Share conversations to help improve Alfie</strong>
              <span className="mk-meta">Off by default. Separate from your own conversation history. Operational data such as request counts is always recorded to run the service, without conversation content.</span>
            </span>
          </label>
          <div className="mk-row">
            <button
              type="button"
              className="mk-btn mk-btn--danger"
              onClick={() => {
                conversations.clear();
                setCleared(true);
              }}
            >
              Delete conversation history in this browser
            </button>
            {cleared && <span role="status" className="mk-meta">Deleted.</span>}
          </div>
          <p className="mk-meta">Account data deletion becomes available with accounts.</p>
        </section>
      </main>
    </div>
  );
}
