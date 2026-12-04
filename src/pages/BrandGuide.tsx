import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo, Mark, Tagline } from '../brand/Mark';
import { Sparkle } from '../brand/Sparkle';
import { AlfieAvatar, AlfieFigure } from '../brand/Alfie';
import { Composer } from '../components/composer/Composer';
import { BlockView, Sources } from '../components/answer/blocks';
import { sampleAnswer } from '../fixtures/sample-answer';
import type { Source } from '../../shared/answer';
import './brand-guide.css';

/**
 * mark-it ai brand guidelines. Internal resource (noindex), not linked from the
 * product navigation. Every example uses the real assets and components.
 */

const SECTIONS: [string, string][] = [
  ['positioning', 'Positioning'], ['identities', 'Separate Identities'], ['personality', 'Personality'], ['architecture', 'Architecture'], ['logo', 'Logo'], ['tagline', 'Tagline'],
  ['icons', 'App Icons'], ['color', 'Color'], ['type', 'Typography'], ['iconography', 'Iconography'], ['alfie', 'Alfie'],
  ['illustration', 'Illustration'], ['dataviz', 'Data Visualization'], ['motion', 'Motion'], ['composer', 'Prompt Composer'],
  ['conversation', 'Conversation'], ['answers', 'Answer Components'], ['research', 'Research'], ['navigation', 'Navigation'],
  ['forms', 'Forms and Controls'], ['states', 'States'], ['account', 'Account'], ['responsive', 'Responsive'],
  ['homepage', 'Homepage Hierarchy'], ['voice', 'Voice and Tone'], ['accessibility', 'Accessibility'], ['responsible', 'Responsible AI'], ['applications', 'Applications'], ['downloads', 'Downloads'],
];

function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section id={id} className="bg-sec" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="bg-h2">{title}</h2>
      {intro && <p className="bg-intro">{intro}</p>}
      {children}
    </section>
  );
}

function Rule({ t, children }: { t: string; children: ReactNode }) {
  return (
    <div className="bg-rule">
      <p className="bg-rule__t">{t}</p>
      <p>{children}</p>
    </div>
  );
}

function DoDont({ good, bad, goodNote, badNote }: { good: ReactNode; bad: ReactNode; goodNote: string; badNote: string }) {
  return (
    <div className="bg-dd">
      <figure className="bg-dd__item bg-dd__item--do"><div className="bg-dd__art">{good}</div><figcaption><strong>Do.</strong> {goodNote}</figcaption></figure>
      <figure className="bg-dd__item bg-dd__item--dont"><div className="bg-dd__art">{bad}</div><figcaption><strong>Don’t.</strong> {badNote}</figcaption></figure>
    </div>
  );
}

function Swatch({ name, hex, role }: { name: string; hex: string; role: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="bg-swatch">
      <span className="bg-swatch__chip" style={{ background: hex }} />
      <p className="bg-swatch__name">{name}</p>
      <button
        type="button"
        className="bg-swatch__hex"
        onClick={() => {
          void navigator.clipboard?.writeText(hex);
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        }}
        aria-label={`Copy ${name} ${hex}`}
      >
        {copied ? 'Copied' : hex}
      </button>
      <p className="bg-swatch__role">{role}</p>
    </div>
  );
}

const SCALES: [string, string[]][] = [
  ['Teal', ['#EBF8F8', '#D6F1F0', '#A9E2E0', '#6CCDCA', '#01A9A3', '#037D79', '#045D5A']],
  ['Lavender', ['#FAF7FE', '#F6F0FD', '#EBDEFA', '#DDC7F7', '#C59FF1', '#8276AB']],
  ['Deep Teal', ['#EBF0F0', '#D8E1E1', '#ACBFBF', '#719391', '#0B4442', '#093B3A', '#083534']],
  ['Aqua', ['#F0FCFB', '#E0F9F7', '#BDF3EF', '#8FEAE4', '#3EDBD0', '#2A9D96']],
];

const SPECIMEN_SOURCE: Source[] = [
  { id: 'spec', title: 'Source title appears here', publisher: 'Publisher', url: 'https://example.com', published: 'YYYY-MM', origin: 'web', context: { geography: 'Region', industry: 'Industry', sample: 'Sample size', period: 'Reporting period' }, limitations: 'What the source does not cover.' },
];

export default function BrandGuide() {
  useEffect(() => {
    const m = document.createElement('meta');
    m.name = 'robots';
    m.content = 'noindex';
    document.head.appendChild(m);
    document.title = 'mark-it ai Brand Guidelines';
    return () => m.remove();
  }, []);
  const sample = sampleAnswer();

  return (
    <div className="bg">
      <header className="bg-hero">
        <div className="bg-hero__in">
          <Link to="/" aria-label="mark-it ai home"><Logo size={44} tone="dark" tagline /></Link>
          <p className="bg-hero__k">Brand Guidelines v1 · Internal resource</p>
        </div>
      </header>
      <div className="bg-layout">
        <nav className="bg-toc" aria-label="Guidelines sections">
          {SECTIONS.map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}
        </nav>
        <main className="bg-main">
          <Section id="positioning" title="Brand Positioning" intro="mark-it ai is a strategic intelligence platform for marketing and digital product professionals, not another AI copywriting assistant. It connects decisions with commercial outcomes, customer intelligence, credible research and financial accountability.">
            <div className="bg-grid">
              <Rule t="What it is">An advisor, researcher and analyst in one workspace.</Rule>
              <Rule t="What it is not">A copywriting tool or a content generator.</Rule>
              <Rule t="Who it serves">Experienced CMOs and marketers building their strategic skills.</Rule>
            </div>
          </Section>

          <Section id="identities" title="Separate Identities" intro="mark-it ai and catherineknoll.com are two separate brands.">
            <div className="bg-grid">
              <Rule t="Borrow">Illustration geometry, analytical frameworks, editorial composition and interactive design principles.</Rule>
              <Rule t="Don’t borrow">The catherineknoll.com logo, its purple-led palette or its page layouts.</Rule>
              <Rule t="Never">Use catherineknoll.com or Knoll Digital as the product brand.</Rule>
            </div>
          </Section>

          <Section id="personality" title="Brand Personality">
            <div className="bg-grid">
              {[
                ['Commercially intelligent', 'Every recommendation ties back to revenue, margin or risk.'],
                ['Evidence-driven', 'Shows its sources and says what kind of number each figure is.'],
                ['Constructively challenging', 'Says when an idea is weak, and offers a stronger one.'],
                ['Approachable', 'Plain language for experienced CMOs and growing marketers alike.'],
                ['Practical', 'Ends with what to do next, not theory.'],
                ['Direct', 'Leads with the answer. Short when short is enough.'],
              ].map(([t, d]) => <Rule key={t} t={t}>{d}</Rule>)}
            </div>
          </Section>

          <Section id="architecture" title="Brand Architecture" intro="mark-it ai is the product. Alfie is the agent inside it. Keep them separate so new agents and workflows can join without a rebrand.">
            <div className="bg-arch">
              <div className="bg-arch__node bg-arch__node--main"><Logo size={22} /><span>Platform · mark-it.ai</span></div>
              <div className="bg-arch__row">
                <div className="bg-arch__node"><AlfieAvatar size={28} /><span><strong>Alfie</strong> · Strategic marketing agent</span></div>
                <div className="bg-arch__node"><Sparkle size={16} /><span><strong>Mark-It Intelligence</strong> · Research and intelligence</span></div>
                <div className="bg-arch__node bg-arch__node--future"><span>Future agents and workflows</span></div>
              </div>
              <p className="bg-note">Tagline: <em className="bg-serif">Make your mark.</em> · Domain: mark-it.ai · Never use catherineknoll.com or Knoll Digital as the product brand.</p>
            </div>
          </Section>

          <Section id="logo" title="Logo" intro="The mark is two rounded diagonal bars, lavender behind teal, with a four-point spark. The geometry is fixed. Use the asset files; never redraw it.">
            <div className="bg-grid bg-grid--2">
              <div className="bg-tile bg-tile--dark"><Logo size={40} tone="dark" tagline /></div>
              <div className="bg-tile"><Logo size={40} tagline /></div>
              <div className="bg-tile bg-tile--dark"><Logo size={30} tone="dark" /></div>
              <div className="bg-tile"><Mark size={88} /></div>
            </div>
            <div className="bg-grid">
              <Rule t="Anatomy">Lavender bar, teal bar in front, spark at upper right; then “mark-it” (Poppins Bold) and “ai” (Poppins Medium) with tight tracking (−4.5%).</Rule>
              <Rule t="Proportions">The mark is 1.8× the wordmark size. The tagline is 0.36× and sits under the wordmark, left-aligned.</Rule>
              <Rule t="Clear space">At least the height of the “m” on every side.</Rule>
              <Rule t="Minimum size">Full lockup 200 px wide; mark alone 16 px. Below 200 px, drop the wordmark.</Rule>
              <Rule t="Use the mark most">Favicon, app icon, avatars, navigation, footers. Use the full lockup sparingly: homepage, covers, first touch.</Rule>
              <Rule t="Hyphen and case">Always lowercase “mark-it ai”, always with the hyphen.</Rule>
            </div>
            <DoDont
              good={<Mark size={64} />}
              goodNote="Use the mark as supplied, on white or Deep Teal."
              bad={<span style={{ filter: 'drop-shadow(0 6px 6px rgba(0,0,0,.35))', transform: 'rotate(-18deg) scaleX(1.3)', display: 'inline-block' }}><Mark size={64} title={null} /></span>}
              badNote="Stretch, rotate, re-angle the bars, add shadows or gradients, or turn it into an M or ears."
            />
          </Section>

          <Section id="tagline" title="Tagline" intro="Instrument Serif, regular weight, only “mark.” in italic, letter-spacing −0.045em. On the homepage the lavender handwritten underline sits under “mark.”">
            <div className="bg-grid bg-grid--2">
              <div className="bg-tile bg-tile--dark"><p className="bg-tagline-demo"><Tagline /></p></div>
              <div className="bg-tile"><p className="bg-tagline-demo bg-tagline-demo--light"><Tagline /></p></div>
            </div>
            <DoDont
              good={<p className="bg-tagline-demo bg-tagline-demo--light"><Tagline /></p>}
              goodNote="Regular weight, italic only on “mark.”, tight tracking."
              bad={<p className="bg-tagline-demo bg-tagline-demo--light" style={{ fontWeight: 700, fontStyle: 'italic', letterSpacing: '0.08em' }}>Make your mark.</p>}
              badNote="Bold, all-italic or loosely tracked."
            />
          </Section>

          <Section id="icons" title="App Icons and Favicons">
            <div className="bg-icons">
              {[128, 64, 32, 16].map((s) => <img key={s} src="/brand/app-icon.svg" width={s} height={s} alt={`App icon ${s}px`} />)}
              {[128, 64, 32].map((s) => <img key={`l${s}`} src="/brand/app-icon-light.svg" width={s} height={s} alt={`Light app icon ${s}px`} />)}
            </div>
            <p className="bg-note">Rounded square, corner radius 22% of the width. The spark stays at every size.</p>
          </Section>

          <Section id="color" title="Color" intro="Teal-led. Deep Teal anchors the brand; Teal and Aqua signal action and progress; Mint and White carry reading and analysis. Lavender is reserved for the logo symbol, the four-point spark, the homepage underline and occasional intelligence accents. No purple backgrounds, buttons, text or gradients. Alfie’s purple and pink stay in his artwork.">
            <h3 className="bg-h3">Core</h3>
            <div className="bg-swatches">
              <Swatch name="Deep Teal" hex="#0B4442" role="Brand anchor, primary buttons, headlines" />
              <Swatch name="Lavender" hex="#C59FF1" role="Mark, spark, intelligence accents" />
              <Swatch name="Teal" hex="#01A9A3" role="Mark, progress, selected states" />
              <Swatch name="Aqua" hex="#3EDBD0" role="Actions and accents on dark" />
              <Swatch name="White" hex="#FFFFFF" role="Reading surface" />
              <Swatch name="Mint" hex="#EAF7F5" role="Soft background, your questions" />
              <Swatch name="Slate" hex="#3F5957" role="Body text, captions" />
              <Swatch name="Line" hex="#D6E9E6" role="Borders and dividers" />
              <Swatch name="Teal Ink" hex="#147C78" role="Links and teal text on light (accessible)" />
            </div>
            <h3 className="bg-h3">Tonal families</h3>
            {SCALES.map(([n, s]) => (
              <div key={n} className="bg-scale">
                <span className="bg-scale__n">{n}</span>
                {s.map((h) => <span key={h} className="bg-scale__c" style={{ background: h }} title={h}><span>{h}</span></span>)}
              </div>
            ))}
            <h3 className="bg-h3">Alfie only</h3>
            <div className="bg-swatches">
              <Swatch name="Alfie Purple" hex="#3D1456" role="His line work" />
              <Swatch name="Alfie White" hex="#F6F4FA" role="His coat" />
              <Swatch name="Ear Pink" hex="#FF7BBE" role="His ear lines" />
              <Swatch name="Tongue Rose" hex="#DE707A" role="His tongue" />
            </div>
            <p className="bg-note">System states (success, warning, error) use functional colors defined in the token file and only for status. Tokens: <code>src/styles/tokens.css</code>.</p>
          </Section>

          <Section id="type" title="Typography">
            <div className="bg-grid">
              <div className="bg-type"><p className="bg-serif bg-type__s"><Tagline /></p><p className="bg-rule__t">Instrument Serif</p><p>Editorial headlines, brand statements, the tagline, report covers, featured prompts. Regular weight only; never bolded. Not for long workspace text.</p></div>
              <div className="bg-type"><p className="bg-type__s mk-wordmark">mark-it<span className="mk-wordmark__ai"> ai</span></p><p className="bg-rule__t">Poppins</p><p>The wordmark only. Bold “mark-it”, Medium “ai”, −4.5% tracking.</p></div>
              <div className="bg-type"><p className="bg-type__s" style={{ fontWeight: 600 }}>Aa 0123</p><p className="bg-rule__t">Geist</p><p>Interface, answers, inputs, tables, charts, pricing. Numbers use tabular figures so columns line up.</p></div>
            </div>
            <div className="bg-grid">
              <Rule t="Case">Title Case for titles and navigation. Sentence case for conversation and descriptions. No all caps.</Rule>
              <Rule t="Tracking">Tight and intentional. No widely tracked labels.</Rule>
            </div>
          </Section>

          <Section id="iconography" title="Iconography" intro="Line icons on a 24 px grid, 2 px stroke, rounded ends, in Deep Teal or Slate. One accent per icon at most. The spark marks Alfie’s intelligence.">
            <div className="bg-iconrow">
              {[
                'M4 20V10M10 20V4M16 20v-7', 'M3 17l6-6 4 4 8-8M15 7h6v6', 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14zM20 20l-4-4',
                'M4 5h16v12H11l-5 4v-4H4z', 'M5 12.5l4.5 4.5L19 7', 'M12 3v18M16.5 7H10a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6H7',
              ].map((d) => (
                <svg key={d} width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#0B4442" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
              ))}
              <Sparkle size={28} />
            </div>
          </Section>

          <Section id="alfie" title="Alfie Illustration Standards" intro="Alfie is a West Highland White Terrier and the product’s agent. Use the approved original illustration only.">
            <div className="bg-alfie">
              <div className="bg-tile"><AlfieFigure width={180} /></div>
              <div className="bg-grid">
                <Rule t="Keep him whole">No changes to his face, fur outline, eyes, ears, collar, “A” tag or proportions. No new details.</Rule>
                <Rule t="Where he appears">Conversation avatar, agent introductions, welcome and empty states, onboarding, selected brand moments.</Rule>
                <Rule t="Where he doesn’t">Never inside the logo. Never repeated large across a page. Never animated while Alfie is working.</Rule>
                <Rule t="Avatar">Circle crop of his face, 24 to 32 px in the workspace.</Rule>
              </div>
            </div>
            <DoDont good={<AlfieAvatar size={48} />} goodNote="Use the approved avatar beside his answers." bad={<span style={{ filter: 'hue-rotate(140deg) saturate(2)', display: 'inline-block' }}><AlfieAvatar size={48} /></span>} badNote="Recolor, redraw or swap him for a generic mascot." />
          </Section>

          <Section id="illustration" title="Illustration Construction" intro="Build explanatory visuals from brand ingredients and only when they improve understanding.">
            <div className="bg-grid">
              <Rule t="Ingredients">Rounded diagonal bars, the four-point spark, simple geometric forms, purposeful analytical shapes, restrained speech elements, the original Alfie.</Rule>
              <Rule t="Forms">Connected frameworks, winding pathways, phase diagrams, interlocking shapes.</Rule>
              <Rule t="Never">Stock illustration, cartoon folders, floating microchips, people icons, contour-line wallpaper, gradients, 3D.</Rule>
            </div>
            <BlockView block={sample.blocks[2]} sources={[]} />
          </Section>

          <Section id="dataviz" title="Data Visualization and Financial Models" intro="Chart colors in order: Deep Teal, Teal, Lavender, Aqua, Deep Teal 300. Every number says what kind of number it is.">
            <div className="bg-evidence">
              {(['verified', 'benchmark', 'assumption', 'illustrative', 'modeled', 'forecast'] as const).map((k) => (
                <span key={k} className={`mk-evidence mk-evidence--${k}`}>{{ verified: 'Verified data', benchmark: 'Research benchmark', assumption: 'Your assumption', illustrative: 'Illustrative', modeled: 'Modeled', forecast: 'Forecast' }[k]}</span>
              ))}
            </div>
            <BlockView block={sample.blocks[3]} sources={[]} />
            <p className="bg-note">Calculations run in deterministic functions (<code>shared/models</code>), never in the language model. Modeled figures are never presented as guaranteed outcomes.</p>
          </Section>

          <Section id="motion" title="Motion" intro="Quiet and purposeful. The spark pulses while Alfie works and settles beside the first line of his answer. That is the signature moment.">
            <div className="bg-row"><span className="mk-working"><Sparkle size={20} state="working" /> Alfie is working on it</span><span className="bg-note">Respects reduced-motion: no pulse, no rotation.</span></div>
            <div className="bg-grid"><Rule t="Never">Spinning wheels as the brand moment, animated dogs, fake progress steps.</Rule><Rule t="Durations">120 ms for hover, 220 ms for transitions, 1.6 s spark pulse.</Rule></div>
          </Section>

          <Section id="composer" title="Prompt Composer">
            <Composer variant="hero" onSubmit={() => undefined} />
            <div className="bg-grid">
              <Rule t="Behavior">White composer on Deep Teal. Ask Alfie is the primary action. Enter sends, Shift+Enter adds a line. Placeholder questions rotate every 5 seconds only while the field is idle, stop on focus, typing or selecting a prompt, and never send themselves.</Rule>
              <Rule t="Controls">Show only what works. Add context, Connect data and Research mode appear only once they are connected.</Rule>
            </div>
          </Section>

          <Section id="conversation" title="Conversational Interface">
            <div className="bg-grid">
              <Rule t="Your question">Right-aligned on Mint.</Rule>
              <Rule t="Alfie’s answer">An editorial reading column, not a bubble. Avatar and spark at the top, then the recommendation first.</Rule>
              <Rule t="Follow-ups">The composer stays docked at the bottom. Nobody scrolls back up to ask the next question.</Rule>
            </div>
          </Section>

          <Section id="answers" title="Signature Answer Components" intro="Answers adapt to the question. Lead with the finding or recommendation; add structure only when it helps.">
            <div className="bg-answer">
              <BlockView block={sample.blocks[0]} sources={[]} />
              <BlockView block={{ type: 'stats', items: [{ label: 'Example metric', value: 0.32, unit: 'percent', period: 'Q3 2026', evidence: 'illustrative' }, { label: 'Example value', value: 125000, unit: 'currency', period: 'FY2026', evidence: 'illustrative' }] }} sources={[]} />
              <BlockView block={{ type: 'scenario', metrics: [{ label: 'Example revenue', baseline: { label: '', value: 800000, unit: 'currency', evidence: 'illustrative' }, proposed: { label: '', value: 920000, unit: 'currency', evidence: 'modeled' } }] }} sources={[]} />
              <BlockView block={{ type: 'journey', stages: [{ label: 'Awareness' }, { label: 'Consideration', friction: 'Example friction point' }, { label: 'Conversion' }, { label: 'Activation' }] }} sources={[]} />
              <BlockView block={sample.blocks[4]} sources={[]} />
              <BlockView block={sample.blocks[5]} sources={[]} />
              <BlockView block={sample.blocks[6]} sources={[]} />
            </div>
            <p className="bg-note">All figures above are illustrative specimens.</p>
          </Section>

          <Section id="research" title="Research Presentation" intro="Citations sit beside the claim they support. Every source shows its publisher, date and context. Research-backed findings are distinguished from reasoning.">
            <BlockView block={{ type: 'findings', items: [{ text: 'A research finding appears here with its citation.', sourceIds: ['spec'], date: 'YYYY-MM', conflict: 'Where research disagrees, say so.' }] }} sources={SPECIMEN_SOURCE} />
            <Sources sources={SPECIMEN_SOURCE} />
            <p className="bg-note">Specimen only. Never invent sources, links, findings or benchmarks. Dated findings say their date.</p>
          </Section>

          <Section id="navigation" title="Application Navigation">
            <div className="bg-grid"><Rule t="Sidebar">Collapsible. New conversation, history, saved, account and usage. Only working destinations appear.</Rule><Rule t="Mobile">The sidebar becomes a drawer; the composer stays reachable at the bottom.</Rule></div>
          </Section>

          <Section id="forms" title="Form Fields and Controls">
            <div className="bg-row">
              <button className="mk-btn" type="button">Primary</button>
              <button className="mk-btn mk-btn--quiet" type="button">Secondary</button>
              <button className="mk-btn" type="button" disabled>Disabled</button>
              <button className="mk-chip" type="button">Chip</button>
              <div className="mk-field"><label htmlFor="bg-f">Label</label><input id="bg-f" placeholder="Input" /></div>
            </div>
            <p className="bg-note">Touch targets at least 44 px. Focus is a two-ring teal outline. Text contrast at least 4.5:1.</p>
          </Section>

          <Section id="states" title="Loading, Empty and Error States">
            <div className="bg-grid">
              <div className="mk-working"><Sparkle size={18} state="working" /> Alfie is working on it</div>
              <div className="mk-notice"><p className="mk-notice__t">Alfie isn’t connected in this preview.</p><p>Say what happened and what the reader can do next.</p></div>
              <div className="mk-notice mk-notice--error"><p className="mk-notice__t">Something went wrong.</p><p>Offer a retry. Never blame the user.</p></div>
            </div>
            <p className="bg-note">Status messages are true. Show research steps only when they are really happening.</p>
          </Section>

          <Section id="account" title="Account and Subscription Interfaces">
            <div className="bg-grid"><Rule t="Usage">A discreet meter in the sidebar and account page. A short notice near the limit; a clear explanation and next step at the limit. Saved conversations stay visible.</Rule><Rule t="Plans">Visitor, Free, Paid, Team. No prices until approved. Limits are enforced on the server.</Rule></div>
          </Section>

          <Section id="responsive" title="Responsive Design">
            <div className="bg-grid"><Rule t="Mobile first-class">Composer immediately reachable, compact navigation, no horizontal scrolling, tables scroll inside their own box.</Rule><Rule t="Reading width">760 px column for answers on desktop.</Rule></div>
          </Section>

          <Section id="homepage" title="Homepage Hierarchy" intro="The prompt is the product. Nothing goes above the composer except the label, the headline and one supporting line.">
            <ol className="bg-steps">
              <li><strong>Experience the product.</strong> AI for Marketing &amp; Digital Product Strategy · Make your mark. · Better questions. Smarter strategies. Measurable growth. · Composer · Suggested prompts.</li>
              <li><strong>Understand the difference.</strong> AI can write your copy. But can it defend your strategy? · Research it. Challenge it. Model it. Build it. · Four capabilities and their deliverables.</li>
              <li><strong>Explore what is possible.</strong> What are you working on? · Featured CMO prompt in tonal teal · Strategic prompt library.</li>
              <li><strong>Meet Alfie.</strong> Original illustration and one short introduction.</li>
              <li><strong>Get started.</strong> Product-led call to action, account or beta access when available, privacy.</li>
            </ol>
            <div className="bg-screens">
              <figure><img src="/brand/screens/home-desktop.jpg" alt="Homepage on desktop: deep teal hero with the headline, composer and suggested prompts" width={1200} height={750} loading="lazy" /><figcaption>Homepage, desktop</figcaption></figure>
              <figure className="bg-screens__phone"><img src="/brand/screens/home-mobile.jpg" alt="Homepage on mobile" width={390} height={844} loading="lazy" /><figcaption>Homepage, mobile</figcaption></figure>
              <figure><img src="/brand/screens/answer-desktop.jpg" alt="Signature answer on desktop with Alfie's avatar, the spark and the recommendation" width={1200} height={750} loading="lazy" /><figcaption>Signature answer, desktop</figcaption></figure>
              <figure className="bg-screens__phone"><img src="/brand/screens/answer-mobile.jpg" alt="Signature answer on mobile" width={390} height={844} loading="lazy" /><figcaption>Signature answer, mobile</figcaption></figure>
            </div>
          </Section>

          <Section id="voice" title="Voice and Tone" intro="Commercially intelligent, financially literate, curious, direct, evidence-driven, constructively challenging, approachable, practical.">
            <DoDont
              good={<p className="bg-quote">This plan won’t hit the number: the funnel needs twice your current win rate. Here’s a version that can.</p>}
              goodNote="Disagree with evidence and offer a stronger alternative."
              bad={<p className="bg-quote">Great question! This is an amazing plan that will unlock incredible growth!</p>}
              badNote="Praise, hype and clichés."
            />
          </Section>

          <Section id="accessibility" title="Accessibility">
            <div className="bg-grid">
              <Rule t="Contrast">Text at least 4.5:1; large text 3:1. Teal text on white uses Teal Ink (#147C78), never Teal (#01A9A3).</Rule>
              <Rule t="Keyboard">Everything works with a keyboard. Enter sends, Shift+Enter adds a line. Focus is always visible.</Rule>
              <Rule t="Motion">Respect reduced motion: no rotating placeholders, no spark animation.</Rule>
              <Rule t="Labels">Every control has a visible or accessible label. Icon-only buttons have names.</Rule>
              <Rule t="Targets">Touch targets at least 44 px.</Rule>
              <Rule t="Meaning">Never rely on color alone: evidence labels use words and line styles.</Rule>
            </div>
          </Section>

          <Section id="responsible" title="Responsible AI">
            <div className="bg-grid">
              <Rule t="Support, not guarantee">Outputs support professional judgment. Models are not promises.</Rule>
              <Rule t="Privacy by default">Sharing conversations for improvement is off by default. Analytics never contain conversation content, financial assumptions or files.</Rule>
              <Rule t="Honest sources">No invented sources, URLs or benchmarks. Restricted research is never ingested.</Rule>
            </div>
          </Section>

          <Section id="applications" title="Brand Applications">
            <div className="bg-grid bg-grid--2">
              <div className="bg-tile"><img src="/brand/og-image.png" alt="Social preview image" width={600} height={315} loading="lazy" /></div>
              <div className="bg-tile bg-app-email"><Logo size={18} /><p className="bg-serif" style={{ fontSize: 28 }}>Your research brief is ready.</p><p className="bg-note">Email: logo top left, one serif line, Geist body.</p></div>
            </div>
          </Section>

          <Section id="downloads" title="Downloadable Assets">
            <ul className="bg-downloads">
              {[
                ['Logo on light (SVG)', '/brand/logo-on-light.svg'], ['Logo on dark (SVG)', '/brand/logo-on-dark.svg'], ['Logo on light (PNG)', '/brand/logo-on-light.png'],
                ['Logo on dark (PNG)', '/brand/logo-on-dark.png'], ['Mark (SVG)', '/brand/mark.svg'], ['App icon (SVG)', '/brand/app-icon.svg'],
                ['App icon 512 (PNG)', '/brand/app-icon-512.png'], ['Social preview (PNG)', '/brand/og-image.png'], ['Alfie (SVG)', '/brand/alfie.svg'], ['Alfie 512 (PNG)', '/brand/alfie-512.png'],
              ].map(([t, h]) => <li key={h}><a href={h} download>{t}</a></li>)}
            </ul>
            <p className="bg-note">Design tokens: <code>src/styles/tokens.css</code> in the repository.</p>
          </Section>
        </main>
      </div>
    </div>
  );
}
