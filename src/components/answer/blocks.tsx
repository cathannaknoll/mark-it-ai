import { useId, useMemo, useState } from 'react';
import type { Block, EvidenceKind, Figure, FunnelInputs, Source } from '../../../shared/answer';
import { computeFunnel, change } from '../../../shared/models/funnel';
import { EVIDENCE_LABEL, formatChange, formatFigure } from '../../lib/format';
import { Sparkle } from '../../brand/Sparkle';
import { track } from '../../lib/analytics';

/* ------------------------------------------------------------------ shared bits */

export function EvidenceTag({ kind }: { kind: EvidenceKind }) {
  return <span className={`mk-evidence mk-evidence--${kind}`}>{EVIDENCE_LABEL[kind]}</span>;
}

/** Inline citation chips placed right after the claim they support. */
export function Cite({ ids, sources }: { ids?: string[]; sources: Source[] }) {
  if (!ids?.length) return null;
  return (
    <span className="mk-cite-group">
      {ids.map((id) => {
        const n = sources.findIndex((s) => s.id === id);
        const s = sources[n];
        if (!s) return null;
        return (
          <a key={id} className="mk-cite" href={`#src-${id}`} title={`${s.publisher}, ${s.published}: ${s.title}`}>
            {n + 1}
          </a>
        );
      })}
    </span>
  );
}

function BlockHeading({ children }: { children?: string }) {
  return children ? <h3 className="mk-block__heading">{children}</h3> : null;
}

function FigureValue({ f }: { f: Figure }) {
  return <span className="mk-num">{formatFigure(f)}</span>;
}

/* ------------------------------------------------------------------ components */

export function Recommendation({ b }: { b: Extract<Block, { type: 'recommendation' }> }) {
  return (
    <section className="mk-rec" aria-label="Recommendation">
      <p className="mk-rec__eyebrow">
        <Sparkle size={14} /> Recommendation{b.confidence ? <span className="mk-rec__conf"> · {b.confidence} confidence</span> : null}
      </p>
      <p className="mk-rec__headline">{b.headline}</p>
      <p className="mk-rec__why">{b.rationale}</p>
    </section>
  );
}

export function Prose({ b, sources }: { b: Extract<Block, { type: 'prose' }>; sources: Source[] }) {
  return (
    <section className="mk-block">
      <BlockHeading>{b.heading}</BlockHeading>
      {b.text.split(/\n{2,}/).map((p, i, arr) => (
        <p key={i} className="mk-prose">
          {p}
          {i === arr.length - 1 && <Cite ids={b.sourceIds} sources={sources} />}
        </p>
      ))}
      {b.basis === 'reasoning' && <p className="mk-basis">Based on reasoning, not a research finding.</p>}
    </section>
  );
}

export function Findings({ b, sources }: { b: Extract<Block, { type: 'findings' }>; sources: Source[] }) {
  return (
    <section className="mk-block">
      <BlockHeading>{b.heading ?? 'Research findings'}</BlockHeading>
      <ol className="mk-findings">
        {b.items.map((it, i) => (
          <li key={i}>
            <p>
              {it.text}
              <Cite ids={it.sourceIds} sources={sources} />
            </p>
            {it.date && <p className="mk-meta">Published {it.date}</p>}
            {it.conflict && <p className="mk-conflict">Conflicting evidence: {it.conflict}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Stats({ b, sources }: { b: Extract<Block, { type: 'stats' }>; sources: Source[] }) {
  return (
    <section className="mk-block">
      <BlockHeading>{b.heading}</BlockHeading>
      <dl className="mk-stats">
        {b.items.map((f, i) => (
          <div key={i} className="mk-stat">
            <dt>{f.label}</dt>
            <dd>
              <span className="mk-stat__value"><FigureValue f={f} /></span>
              {f.period && <span className="mk-meta">{f.period}</span>}
              <span className="mk-stat__tags">
                <EvidenceTag kind={f.evidence} />
                <Cite ids={f.sourceId ? [f.sourceId] : undefined} sources={sources} />
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Scenario({ b }: { b: Extract<Block, { type: 'scenario' }> }) {
  return (
    <section className="mk-block">
      <BlockHeading>{b.heading ?? 'Baseline vs. proposed'}</BlockHeading>
      <div className="mk-table-wrap">
        <table className="mk-table">
          <thead>
            <tr><th scope="col">Metric</th><th scope="col">Baseline</th><th scope="col">Proposed</th><th scope="col">Change</th></tr>
          </thead>
          <tbody>
            {b.metrics.map((m, i) => {
              const c = change(m.baseline.value, m.proposed.value);
              return (
                <tr key={i}>
                  <th scope="row">{m.label}</th>
                  <td className="mk-num">{formatFigure(m.baseline)}</td>
                  <td className="mk-num">{formatFigure(m.proposed)}</td>
                  <td className={`mk-num ${c.absolute > 0 ? 'mk-up' : c.absolute < 0 ? 'mk-down' : ''}`}>{formatChange(c.absolute, c.relative, m.proposed.unit, m.proposed.currency)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mk-meta">Figures marked by type: <EvidenceTag kind={b.metrics[0]?.proposed.evidence ?? 'modeled'} /></p>
    </section>
  );
}

/** Connected framework: interlocking nodes on a path, built from brand shapes. */
export function Framework({ b }: { b: Extract<Block, { type: 'framework' }> }) {
  return (
    <section className="mk-block">
      <BlockHeading>{b.heading}</BlockHeading>
      <figure className="mk-framework" aria-label={b.title}>
        <figcaption className="mk-framework__title">{b.title}</figcaption>
        <ol className="mk-framework__path">
          {b.nodes.map((n, i) => {
            const edge = b.edges.find((e) => e.from === n.id);
            return (
              <li key={n.id} className="mk-framework__node">
                <span className="mk-framework__index" aria-hidden="true">{i + 1}</span>
                <span className="mk-framework__label">{n.label}</span>
                {n.detail && <span className="mk-framework__detail">{n.detail}</span>}
                {edge?.label && <span className="mk-framework__edge">{edge.label}</span>}
              </li>
            );
          })}
        </ol>
      </figure>
    </section>
  );
}

export function Journey({ b, sources }: { b: Extract<Block, { type: 'journey' }>; sources: Source[] }) {
  return (
    <section className="mk-block">
      <BlockHeading>{b.heading ?? 'Customer journey'}</BlockHeading>
      <ol className="mk-journey">
        {b.stages.map((s, i) => (
          <li key={i} className="mk-journey__stage">
            <span className="mk-journey__label">{s.label}</span>
            {s.metric && (
              <span className="mk-journey__metric">
                <FigureValue f={s.metric} /> <EvidenceTag kind={s.metric.evidence} />
                <Cite ids={s.metric.sourceId ? [s.metric.sourceId] : undefined} sources={sources} />
              </span>
            )}
            {s.friction && <span className="mk-journey__friction">Friction: {s.friction}</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

const FIELDS: { key: keyof FunnelInputs; label: string; unit: Figure['unit']; step: number; max?: number }[] = [
  { key: 'budget', label: 'Budget', unit: 'currency', step: 1000 },
  { key: 'costPerLead', label: 'Cost per lead', unit: 'currency', step: 5 },
  { key: 'leadToOpportunity', label: 'Lead to opportunity', unit: 'percent', step: 0.01, max: 1 },
  { key: 'winRate', label: 'Win rate', unit: 'percent', step: 0.01, max: 1 },
  { key: 'averageDealValue', label: 'Average deal value', unit: 'currency', step: 500 },
  { key: 'contributionMargin', label: 'Contribution margin', unit: 'percent', step: 0.01, max: 1 },
];

/** Interactive financial model. All arithmetic runs in computeFunnel (deterministic). */
export function FinancialModel({ b }: { b: Extract<Block, { type: 'financialModel' }> }) {
  const [inputs, setInputs] = useState<FunnelInputs>(b.inputs);
  const [touched, setTouched] = useState<Set<keyof FunnelInputs>>(new Set());
  const base = useMemo(() => computeFunnel(b.inputs), [b.inputs]);
  const now = useMemo(() => computeFunnel(inputs), [inputs]);
  const uid = useId();
  const set = (k: keyof FunnelInputs, raw: string, unit: Figure['unit']) => {
    const n = Number(raw);
    if (Number.isNaN(n)) return;
    setInputs((p) => ({ ...p, [k]: unit === 'percent' ? n / 100 : n }));
    setTouched((t) => new Set(t).add(k));
  };
  const rows: { label: string; v: number | null; unit: Figure['unit']; b: number | null }[] = [
    { label: 'Leads', v: now.leads, b: base.leads, unit: 'count' },
    { label: 'Opportunities', v: now.opportunities, b: base.opportunities, unit: 'count' },
    { label: 'Customers', v: now.customers, b: base.customers, unit: 'count' },
    { label: 'Revenue', v: now.revenue, b: base.revenue, unit: 'currency' },
    { label: 'Contribution', v: now.contribution, b: base.contribution, unit: 'currency' },
    { label: 'Return on spend (contribution ÷ budget)', v: now.roi, b: base.roi, unit: 'ratio' },
  ];
  return (
    <section className="mk-block mk-model">
      <BlockHeading>{b.heading ?? 'Financial model'}</BlockHeading>
      <div className="mk-model__grid">
        <fieldset className="mk-model__inputs">
          <legend>Assumptions</legend>
          {FIELDS.map((f) => (
            <div key={f.key} className="mk-field">
              <label htmlFor={`${uid}-${f.key}`}>
                {f.label} {f.unit === 'percent' ? '(%)' : f.unit === 'currency' ? '($)' : ''}
              </label>
              <input
                id={`${uid}-${f.key}`}
                type="number"
                inputMode="decimal"
                min={0}
                max={f.max !== undefined ? f.max * 100 : undefined}
                step={f.unit === 'percent' ? 1 : f.step}
                value={f.unit === 'percent' ? Math.round(inputs[f.key] * 1000) / 10 : inputs[f.key]}
                onChange={(e) => set(f.key, e.target.value, f.unit)}
              />
              <EvidenceTag kind={touched.has(f.key) ? 'assumption' : b.evidence[f.key]} />
            </div>
          ))}
        </fieldset>
        <div className="mk-model__out" aria-live="polite">
          <table className="mk-table">
            <thead><tr><th scope="col">Outcome</th><th scope="col">Starting case</th><th scope="col">Your case</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label}>
                  <th scope="row">{r.label}</th>
                  <td className="mk-num">{r.b === null ? '—' : formatFigure({ value: r.b, unit: r.unit })}</td>
                  <td className="mk-num mk-strong">{r.v === null ? '—' : formatFigure({ value: r.v, unit: r.unit })}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mk-meta"><EvidenceTag kind="modeled" /> Outputs are calculated from the assumptions on the left. They are a model, not a guaranteed outcome.</p>
        </div>
      </div>
    </section>
  );
}

export function Matrix({ b }: { b: Extract<Block, { type: 'matrix' }> }) {
  const total = (s: Record<string, number>) => b.criteria.reduce((sum, c) => sum + (s[c.id] ?? 0) * c.weight, 0);
  const ranked = [...b.options].sort((x, y) => total(y.scores) - total(x.scores));
  const max = b.criteria.reduce((s, c) => s + 5 * c.weight, 0);
  return (
    <section className="mk-block">
      <BlockHeading>{b.heading ?? 'Prioritization'}</BlockHeading>
      <div className="mk-table-wrap">
        <table className="mk-table mk-matrix">
          <thead>
            <tr>
              <th scope="col">Option</th>
              {b.criteria.map((c) => <th key={c.id} scope="col">{c.label}<span className="mk-meta"> ×{c.weight}</span></th>)}
              <th scope="col">Weighted score</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((o) => {
              const t = total(o.scores);
              return (
                <tr key={o.label}>
                  <th scope="row">{o.label}{o.note && <span className="mk-matrix__note">{o.note}</span>}</th>
                  {b.criteria.map((c) => <td key={c.id} className="mk-num">{o.scores[c.id] ?? '—'}</td>)}
                  <td><span className="mk-bar" style={{ ['--w' as string]: `${(t / max) * 100}%` }}><span className="mk-num">{t}</span></span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mk-meta">Scores 1 to 5, weighted. Ranked by weighted score.</p>
    </section>
  );
}

export function Roadmap({ b }: { b: Extract<Block, { type: 'roadmap' }> }) {
  return (
    <section className="mk-block">
      <BlockHeading>{b.heading ?? 'Execution roadmap'}</BlockHeading>
      <ol className="mk-roadmap">
        {b.phases.map((p, i) => (
          <li key={i} className="mk-roadmap__phase">
            <p className="mk-roadmap__window">{p.window}</p>
            <p className="mk-roadmap__label">{p.label}</p>
            <ul>{p.milestones.map((m, j) => <li key={j}>{m}</li>)}</ul>
            {(p.owner || p.dependsOn) && (
              <p className="mk-meta">{p.owner && <>Owner: {p.owner}</>}{p.owner && p.dependsOn && ' · '}{p.dependsOn && <>Depends on: {p.dependsOn}</>}</p>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Tradeoffs({ b }: { b: Extract<Block, { type: 'tradeoffs' }> }) {
  const col = (title: string, items: string[], tone: string) =>
    items.length ? (
      <div className={`mk-tradeoffs__col mk-tradeoffs__col--${tone}`}>
        <p className="mk-tradeoffs__title">{title}</p>
        <ul>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
      </div>
    ) : null;
  return (
    <section className="mk-block">
      <BlockHeading>{b.heading ?? 'Trade-offs'}</BlockHeading>
      <div className="mk-tradeoffs">
        {col('Advantages', b.advantages, 'plus')}
        {col('Limitations', b.limitations, 'minus')}
        {col('Assumptions', b.assumptions, 'assume')}
        {col('This changes if', b.wouldChangeIf, 'change')}
      </div>
    </section>
  );
}

export function NextSteps({ b }: { b: Extract<Block, { type: 'nextSteps' }> }) {
  return (
    <section className="mk-block">
      <BlockHeading>{b.heading ?? 'Recommended next steps'}</BlockHeading>
      <ol className="mk-steps">{b.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
    </section>
  );
}

export function FollowUps({ b, onAsk }: { b: Extract<Block, { type: 'followUps' }>; onAsk?: (q: string) => void }) {
  return (
    <section className="mk-block" aria-label="Follow-up questions">
      <p className="mk-block__heading">Ask next</p>
      <div className="mk-followups">
        {b.questions.map((q) => (
          <button key={q} type="button" className="mk-chip" onClick={() => onAsk?.(q)}>
            {q}
          </button>
        ))}
      </div>
    </section>
  );
}

export function Sources({ sources }: { sources: Source[] }) {
  const [open, setOpen] = useState(false);
  if (!sources.length) return null;
  const shown = open ? sources : sources.slice(0, 3);
  return (
    <section className="mk-block mk-sources" aria-label="Sources">
      <p className="mk-block__heading">Sources</p>
      <ol>
        {shown.map((s, i) => (
          <li key={s.id} id={`src-${s.id}`}>
            <span className="mk-sources__n">{i + 1}</span>
            <span>
              <span className={`mk-origin mk-origin--${s.origin}`}>{ORIGIN_LABEL[s.origin]}</span>{' '}
              {/^https?:\/\//.test(s.url) ? (
                <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" onClick={() => track('citation_click', { domain: domainOf(s.url), origin: s.origin })}>{s.title}</a>
              ) : (
                <span className="mk-sources__title">{s.title}</span>
              )}
              <span className="mk-meta"> · {s.publisher} · {s.published === 'undated' ? 'Undated' : s.published}</span>
              {s.excerpt && <span className="mk-sources__excerpt">“{s.excerpt}”</span>}
              {s.context && (
                <span className="mk-meta mk-sources__ctx">
                  {Object.entries(s.context).filter(([, v]) => v).map(([k, v]) => `${k === 'companySize' ? 'company size' : k}: ${v}`).join(' · ')}
                </span>
              )}
              {s.limitations && <span className="mk-sources__lim">Limitation: {s.limitations}</span>}
            </span>
          </li>
        ))}
      </ol>
      {sources.length > 3 && (
        <button type="button" className="mk-link-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? 'Show fewer sources' : `Show all ${sources.length} sources`}
        </button>
      )}
    </section>
  );
}

export function Questions({ b }: { b: Extract<Block, { type: 'questions' }> }) {
  return (
    <section className="mk-block">
      <h3 className="mk-block__heading mk-block__heading--icon">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01" /></svg>
        {b.heading ?? 'First, what I would need to know'}
      </h3>
      <ol className="mk-asks">{b.items.map((q, i) => <li key={i}>{q}</li>)}</ol>
    </section>
  );
}

export function KeepStop({ b }: { b: Extract<Block, { type: 'keepStop' }> }) {
  return (
    <section className="mk-keepstop">
      <div className="mk-keepstop__col mk-keepstop__col--stop">
        <h3 className="mk-block__heading">What I would stop</h3>
        <ul>{b.stop.map((x, i) => <li key={i}>{x}</li>)}</ul>
      </div>
      <div className="mk-keepstop__col mk-keepstop__col--keep">
        <h3 className="mk-block__heading">What I would protect</h3>
        <ul>{b.protect.map((x, i) => <li key={i}>{x}</li>)}</ul>
      </div>
    </section>
  );
}

const PRIORITY: Record<'now' | 'next' | 'later', string> = { now: 'Do now', next: 'Do next', later: 'Later' };

export function Impact({ b, sources }: { b: Extract<Block, { type: 'impact' }>; sources: Source[] }) {
  return (
    <section className="mk-block mk-impact" aria-label="Business impact">
      <BlockHeading>{b.heading ?? 'Why it matters to the business'}</BlockHeading>
      <dl className="mk-impact__grid">
        <div><dt>Objective</dt><dd>{b.objective}<Cite ids={b.sourceIds} sources={sources} /></dd></div>
        <div><dt>Financial impact</dt><dd>{b.financialImpact}</dd></div>
        <div><dt>Priority</dt><dd><span className={`mk-priority mk-priority--${b.priority}`}>{PRIORITY[b.priority]}</span></dd></div>
      </dl>
      {b.kpis.length > 0 && (
        <table className="mk-impact__kpis">
          <thead><tr><th scope="col">KPI</th><th scope="col">Target</th><th scope="col">Evidence</th></tr></thead>
          <tbody>
            {b.kpis.map((k, i) => (
              <tr key={i}>
                <td>{k.name}</td>
                <td>{k.target ?? 'To set'}</td>
                <td><EvidenceTag kind={k.evidence} /><Cite ids={k.sourceId ? [k.sourceId] : undefined} sources={sources} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

const ORIGIN_LABEL: Record<Source['origin'], string> = { web: 'Live research', library: 'Stored knowledge', user: 'Your file' };

function domainOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

export function Caveat({ b }: { b: Extract<Block, { type: 'caveat' }> }) {
  return (
    <section className="mk-caveat">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l9 16H3z" /><path d="M12 10v4M12 17h.01" /></svg>
      <div>
        <h3 className="mk-block__heading">{b.heading ?? 'Where I could be wrong'}</h3>
        <p>{b.text}</p>
      </div>
    </section>
  );
}

/** Render any block. Unknown block types are skipped, never shown raw. */
export function BlockView({ block, sources, onAsk }: { block: Block; sources: Source[]; onAsk?: (q: string) => void }) {
  switch (block.type) {
    case 'recommendation': return <Recommendation b={block} />;
    case 'prose': return <Prose b={block} sources={sources} />;
    case 'findings': return <Findings b={block} sources={sources} />;
    case 'stats': return <Stats b={block} sources={sources} />;
    case 'scenario': return <Scenario b={block} />;
    case 'framework': return <Framework b={block} />;
    case 'journey': return <Journey b={block} sources={sources} />;
    case 'financialModel': return <FinancialModel b={block} />;
    case 'matrix': return <Matrix b={block} />;
    case 'roadmap': return <Roadmap b={block} />;
    case 'tradeoffs': return <Tradeoffs b={block} />;
    case 'nextSteps': return <NextSteps b={block} />;
    case 'followUps': return <FollowUps b={block} onAsk={onAsk} />;
    case 'questions': return <Questions b={block} />;
    case 'keepStop': return <KeepStop b={block} />;
    case 'caveat': return <Caveat b={block} />;
    case 'impact': return <Impact b={block} sources={sources} />;
    default: return null;
  }
}
