import { useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Logo } from '../brand/Mark';
import { AlfieAvatar } from '../brand/Alfie';
import { Sparkle } from '../brand/Sparkle';
import { Composer, type ComposerHandle } from '../components/composer/Composer';
import { STARTERS } from '../lib/prompts';
import { conversations, newId, titleFrom } from '../lib/conversations';
import { useHealth } from '../lib/health';
import { SAMPLE_QUESTION } from '../fixtures/sample-answer';

export function Home() {
  const nav = useNavigate();
  const composer = useRef<ComposerHandle>(null);
  const health = useHealth();

  const start = (question: string, mode: 'standard' | 'research', sample = false) => {
    const id = newId();
    conversations.save({
      id,
      title: titleFrom(question),
      updatedAt: new Date().toISOString(),
      turns: [{ id: newId(), question, mode, state: 'pending' }],
    });
    nav(`/app/${id}`, { state: { run: true, sample } });
  };

  return (
    <div className="mk-home">
      <section className="mk-home__top">
        <header className="mk-nav">
          <Link to="/" className="mk-nav__brand" aria-label="mark-it ai home">
            <Logo size={22} tone="dark" />
          </Link>
          <nav aria-label="Primary" className="mk-nav__links">
            <Link to="/app">Conversations</Link>
            <Link to="/account" className="mk-nav__account">
              {health.accounts ? 'Sign in' : 'Account'}
            </Link>
          </nav>
        </header>

        <div className="mk-home__intro">
          <p className="mk-home__position">Strategic marketing intelligence, built for better business decisions.</p>
          <h1 className="mk-home__h1">Make your mark.</h1>
          <p className="mk-home__desc">Research your market, challenge your strategy, evaluate your investments and turn insights into action with Alfie.</p>
        </div>

        <div className="mk-home__composer">
          <Composer ref={composer} variant="hero" onSubmit={(q, m) => start(q, m)} researchAvailable={health.research} />
          <div className="mk-starters" role="group" aria-label="Strategic starting points">
            {STARTERS.map((s) => (
              <button key={s.id} type="button" className="mk-starter" onClick={() => composer.current?.fill(s.prompt)}>
                {s.label}
              </button>
            ))}
          </div>
          {health.loaded && !health.live && (
            <p className="mk-home__status" role="status">
              <span className="mk-dot" aria-hidden="true" /> Preview: Alfie’s live answers are not switched on yet.{' '}
              <button type="button" className="mk-link-btn mk-link-btn--on-dark" onClick={() => start(SAMPLE_QUESTION, 'standard', true)}>
                See a sample answer
              </button>
            </p>
          )}
        </div>
      </section>

      <main className="mk-home__below">
        <section className="mk-meet" aria-labelledby="meet-h">
          <AlfieAvatar size={64} />
          <div>
            <h2 id="meet-h" className="mk-serif-h mk-serif-h--md">Meet Alfie, your strategic marketing agent.</h2>
            <p>
              Alfie works like an advisor, researcher and analyst in one workspace. He connects marketing decisions to commercial outcomes, shows his
              evidence, and tells you when an idea is weak and what would make it stronger.
            </p>
          </div>
        </section>

        <section className="mk-capabilities" aria-label="What Alfie helps with">
          {[
            ['Strategy', 'Marketing, growth and go-to-market plans grounded in how your business makes money.'],
            ['Research', 'Market and competitive research with sources, dates and limits shown next to each claim.'],
            ['Investment', 'Budget and ROI models you can adjust, with every assumption labeled.'],
            ['Decisions', 'Clear recommendations, the trade-offs behind them and what would change them.'],
          ].map(([t, d]) => (
            <div key={t} className="mk-capability">
              <p className="mk-capability__t"><Sparkle size={12} /> {t}</p>
              <p>{d}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="mk-footer">
        <Logo size={16} />
        <p>Alfie supports professional judgment. Research and models do not guarantee business outcomes.</p>
        <p className="mk-footer__links">
          <span>© {new Date().getFullYear()} mark-it ai</span>
        </p>
      </footer>
    </div>
  );
}
