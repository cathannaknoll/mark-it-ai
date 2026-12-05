import { useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Logo } from '../brand/Mark';
import { AlfieFigure } from '../brand/Alfie';
import { Sparkle } from '../brand/Sparkle';
import { Composer, type ComposerHandle } from '../components/composer/Composer';
import { BuildArt, ChallengeArt, ModelArt, ProgressionPath, ResearchArt } from '../components/home/Illustrations';
import { PROMPT_LIBRARY, STARTERS } from '../lib/prompts';
import { conversations, newId, titleFrom } from '../lib/conversations';
import { useHealth } from '../lib/health';
import { CMO_QUESTION } from '../fixtures/sample-answer';

const STARTER_ICONS: Record<string, string> = {
  strategy: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z',
  market: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14zM20 20l-4-4',
  performance: 'M4 20V10M10 20V4M16 20v-7M2 20h20',
  roadmap: 'M4 6h10M4 12h16M4 18h7',
  roi: 'M12 3v18M16.5 7H10a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6H7',
  customers: 'M9 4.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2A6.5 6.5 0 0 1 21.5 20',
  challenge: 'M13 2L4 14h7l-1 8 9-12h-7z',
};

const CAPABILITIES = [
  {
    verb: 'Research it.',
    title: 'Research with confidence',
    text: 'Understand markets, competitors, customer needs and growth opportunities through relevant research and evidence.',
    deliverables: ['Market assessments', 'Competitive intelligence', 'Customer segmentation', 'Research briefs', 'Industry benchmarks'],
    Art: ResearchArt,
  },
  {
    verb: 'Challenge it.',
    title: 'Build better strategies',
    text: 'Evaluate your assumptions, identify strategic alternatives and decide where to focus your effort.',
    deliverables: ['Marketing strategies', 'Go-to-market plans', 'Positioning frameworks', 'Digital product roadmaps', 'Product-led growth strategies'],
    Art: ChallengeArt,
  },
  {
    verb: 'Model it.',
    title: 'Make the numbers work',
    text: 'Understand the commercial and financial implications of your decisions before you make them.',
    deliverables: ['Marketing ROI models', 'Budget allocation scenarios', 'Customer acquisition economics', 'Customer lifetime value models', 'Commercial business cases'],
    Art: ModelArt,
  },
  {
    verb: 'Build it.',
    title: 'Turn thinking into action',
    text: 'Translate strategic recommendations into practical execution plans your team can run.',
    deliverables: ['90-day plans', 'Implementation roadmaps', 'Operating models', 'Measurement frameworks', 'Prioritization plans'],
    Art: BuildArt,
  },
];

const Arrow = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export function Home() {
  const nav = useNavigate();
  const composer = useRef<ComposerHandle>(null);
  const composerWrap = useRef<HTMLDivElement>(null);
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

  const fillFromLibrary = (q: string) => {
    composerWrap.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    composer.current?.fill(q);
  };

  return (
    <div className="mk-home">
      {/* Section one: experience the product */}
      <section className="mk-home__top" aria-labelledby="home-h1">
        <header className="mk-nav">
          <Link to="/" className="mk-nav__brand" aria-label="mark-it ai home">
            <Logo size={22} tone="dark" />
          </Link>
          <nav aria-label="Primary" className="mk-nav__links">
            <Link to="/app">Conversations</Link>
            <Link to="/account" className="mk-nav__account">{health.accounts ? 'Sign in' : 'Account'}</Link>
          </nav>
        </header>

        <div className="mk-home__intro">
          <p className="mk-home__label">AI for Marketing &amp; Digital Product Strategy</p>
          <h1 id="home-h1" className="mk-home__h1 mk-tagline">
            Make your{' '}
            <em className="mk-underline">
              mark.
              <svg aria-hidden="true" viewBox="0 0 200 18" preserveAspectRatio="none">
                <path d="M3 12 C 50 5, 120 3, 197 9" stroke="#C59EF1" strokeWidth="5" fill="none" strokeLinecap="round" />
              </svg>
            </em>
          </h1>
          <p className="mk-home__statement">Better questions. Smarter strategies. Measurable growth.</p>
        </div>

        <div className="mk-home__composer" ref={composerWrap}>
          <Composer ref={composer} variant="hero" onSubmit={(q, m) => start(q, m)} researchAvailable={health.research} />
          <div className="mk-starters" role="group" aria-label="Suggested prompts">
            {STARTERS.map((s) => (
              <button key={s.id} type="button" className="mk-starter" onClick={() => composer.current?.fill(s.prompt)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={STARTER_ICONS[s.id]} /></svg>
                {s.label}
              </button>
            ))}
          </div>
          {health.loaded && !health.live && (
            <p className="mk-home__status" role="status">
              <Sparkle size={12} /> Preview: Alfie’s live answers are not switched on yet.{' '}
              <button type="button" className="mk-link-btn mk-link-btn--on-dark" onClick={() => start(CMO_QUESTION, 'standard', true)}>
                See a sample answer
              </button>
            </p>
          )}
        </div>
      </section>

      <main>
        {/* Section two: the differentiation */}
        <section className="mk-why" aria-labelledby="why-h">
          <div className="mk-why__head">
            <h2 id="why-h" className="mk-why__h">
              AI can write your copy.
              <br />
              But can it defend <em>your strategy?</em>
            </h2>
            <div className="mk-why__copy">
              <p className="mk-why__lead">Meet Alfie, your AI strategic intelligence partner for marketing, digital product strategy and commercial growth.</p>
              <p>
                Most AI tools can help you create content. mark-it ai is designed to help you make the decisions behind it: understanding your
                market, challenging assumptions, evaluating investments and building strategies that connect to measurable business outcomes.
              </p>
            </div>
          </div>

          <div className="mk-progression">
            <ProgressionPath />
            <ol className="mk-progression__steps">
              {CAPABILITIES.map((c, i) => (
                <li key={c.verb} className={`mk-progression__step mk-progression__step--${i + 1}`}>
                  <span className="mk-progression__num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  <span className="mk-progression__verb">{c.verb}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="mk-caps">
            {CAPABILITIES.map(({ verb, title, text, deliverables, Art }) => (
              <article key={verb} className="mk-cap">
                <Art />
                <p className="mk-cap__verb">{verb}</p>
                <h3 className="mk-cap__title">{title}</h3>
                <p className="mk-cap__text">{text}</p>
                <ul className="mk-cap__list" aria-label={`${title}: example deliverables`}>
                  {deliverables.map((d) => <li key={d}>{d}</li>)}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* Section three: explore what is possible */}
        <section className="mk-library" aria-labelledby="lib-h">
          <div className="mk-library__head">
            <h2 id="lib-h" className="mk-library__h">What are you working on?</h2>
            <p>Pick a starting point. Alfie asks for what he needs.</p>
          </div>

          <button
            type="button"
            className="mk-feature"
            onClick={() => (health.live ? start(CMO_QUESTION, 'standard') : start(CMO_QUESTION, 'standard', true))}
          >
            <span className="mk-feature__text">
              <span className="mk-feature__label"><Sparkle size={14} /> Signature · Alfie as your CMO</span>
              <span className="mk-feature__q">{CMO_QUESTION}</span>
              <span className="mk-feature__d">A candid operating plan: what to keep, what to stop and what to build in your first 90 days.</span>
            </span>
            <span className="mk-feature__cta">{health.live ? 'Ask this' : 'See the sample answer'} <Arrow /></span>
            <span className="mk-feature__bars" aria-hidden="true"><span /><span /><span /></span>
          </button>

          <div className="mk-prompts">
            {PROMPT_LIBRARY.map((p) => (
              <button key={p.id} type="button" className="mk-prompt" onClick={() => fillFromLibrary(p.question)}>
                <span className="mk-prompt__cat">{p.category}</span>
                <span className="mk-prompt__q">{p.question}</span>
                <span className="mk-prompt__use">Use this prompt <Arrow /></span>
              </button>
            ))}
          </div>
        </section>

        {/* Section four: meet Alfie */}
        <section className="mk-alfie-intro" aria-labelledby="alfie-h">
          <AlfieFigure width={84} />
          <p>
            <strong id="alfie-h">Meet the little guy behind the big thinking.</strong>
            Inspired by a real Westie. Curious by nature. Strategic by design.
          </p>
        </section>

        {/* Section five: get started */}
        <section className="mk-start" aria-labelledby="start-h">
          <h2 id="start-h" className="mk-start__h">Built for people who make decisions.</h2>
          <div className="mk-start__actions">
            <button type="button" className="mk-btn mk-btn--on-dark" onClick={() => { composerWrap.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); composer.current?.focus(); }}>
              Ask Alfie <Arrow />
            </button>
            <p>{health.accounts ? 'Create a free account to keep your conversations.' : 'No account needed to start. Accounts open with the controlled beta.'}</p>
          </div>
        </section>
      </main>

      <footer className="mk-footer">
        <Logo size={16} />
        <p>Alfie supports professional judgment. Research and models do not guarantee business outcomes.</p>
        <nav aria-label="Footer" className="mk-footer__links">
          <Link to="/privacy">Privacy</Link>
          <Link to="/account">Account</Link>
          <span>© {new Date().getFullYear()} mark-it ai</span>
        </nav>
      </footer>
    </div>
  );
}
