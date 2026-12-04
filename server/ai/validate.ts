import type { Block, Source } from '../../shared/answer';

const KINDS = new Set(['verified', 'benchmark', 'assumption', 'illustrative', 'modeled', 'forecast']);
const isStr = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0;
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/**
 * Keep only well-formed blocks, and strip any citation that does not resolve
 * to a source the server actually supplied. Benchmarks without a resolvable
 * source are downgraded to "illustrative" so they are never shown as research.
 */
export function validateBlocks(raw: unknown, sources: Source[]): Block[] {
  const ids = new Set(sources.map((s) => s.id));
  const cites = (a: unknown) => (Array.isArray(a) ? a.filter((x): x is string => isStr(x) && ids.has(x)) : []);
  const fig = (f: any) => {
    if (!f || !isStr(f.label) || !isNum(f.value) || !KINDS.has(f.evidence)) return null;
    const sourceId = isStr(f.sourceId) && ids.has(f.sourceId) ? f.sourceId : undefined;
    const evidence = f.evidence === 'benchmark' && !sourceId ? 'illustrative' : f.evidence;
    return { label: f.label, value: f.value, unit: f.unit, period: isStr(f.period) ? f.period : undefined, currency: f.currency, evidence, sourceId };
  };
  if (!Array.isArray(raw)) return [];
  const out: Block[] = [];
  for (const b of raw as any[]) {
    if (!b || typeof b !== 'object') continue;
    switch (b.type) {
      case 'recommendation':
        if (isStr(b.headline) && isStr(b.rationale)) out.push({ type: 'recommendation', headline: b.headline, rationale: b.rationale, confidence: ['high', 'medium', 'low'].includes(b.confidence) ? b.confidence : undefined });
        break;
      case 'prose':
        if (isStr(b.text)) {
          const sourceIds = cites(b.sourceIds);
          out.push({ type: 'prose', heading: isStr(b.heading) ? b.heading : undefined, text: b.text, basis: sourceIds.length ? 'research' : 'reasoning', sourceIds });
        }
        break;
      case 'findings': {
        const items = (Array.isArray(b.items) ? b.items : []).filter((i: any) => isStr(i?.text)).map((i: any) => ({ text: i.text, sourceIds: cites(i.sourceIds), date: isStr(i.date) ? i.date : undefined, conflict: isStr(i.conflict) ? i.conflict : undefined }))
          // A finding with no resolvable source is not a research finding.
          .filter((i: { sourceIds: string[] }) => i.sourceIds.length > 0);
        if (items.length) out.push({ type: 'findings', items });
        break;
      }
      case 'stats': {
        const items = (Array.isArray(b.items) ? b.items : []).map(fig).filter(Boolean);
        if (items.length) out.push({ type: 'stats', items });
        break;
      }
      case 'scenario': {
        const metrics = (Array.isArray(b.metrics) ? b.metrics : []).map((m: any) => ({ label: m?.label, baseline: fig(m?.baseline), proposed: fig(m?.proposed) })).filter((m: any) => isStr(m.label) && m.baseline && m.proposed);
        if (metrics.length) out.push({ type: 'scenario', metrics });
        break;
      }
      case 'impact': {
        if (!isStr(b.objective) || !isStr(b.financialImpact)) break;
        const kpis = (Array.isArray(b.kpis) ? b.kpis : [])
          .filter((k: any) => isStr(k?.name))
          .map((k: any) => {
            const sourceId = isStr(k.sourceId) && ids.has(k.sourceId) ? k.sourceId : undefined;
            const ev = KINDS.has(k.evidence) ? k.evidence : 'assumption';
            return { name: k.name, target: isStr(k.target) ? k.target : undefined, evidence: ev === 'benchmark' && !sourceId ? 'assumption' : ev, sourceId };
          });
        out.push({ type: 'impact', heading: isStr(b.heading) ? b.heading : undefined, objective: b.objective, financialImpact: b.financialImpact, priority: ['now', 'next', 'later'].includes(b.priority) ? b.priority : 'next', kpis, sourceIds: cites(b.sourceIds) });
        break;
      }
      case 'financialModel': {
        const i = b.inputs ?? {};
        const keys = ['budget', 'costPerLead', 'leadToOpportunity', 'winRate', 'averageDealValue', 'contributionMargin'] as const;
        if (b.model === 'funnel-roi' && keys.every((k) => isNum(i[k]))) {
          const evidence = Object.fromEntries(keys.map((k) => [k, KINDS.has(b.evidence?.[k]) && b.evidence[k] !== 'benchmark' ? b.evidence[k] : 'assumption'])) as any;
          out.push({ type: 'financialModel', heading: isStr(b.heading) ? b.heading : undefined, model: 'funnel-roi', inputs: Object.fromEntries(keys.map((k) => [k, i[k]])) as any, evidence });
        }
        break;
      }
      case 'framework':
      case 'journey':
      case 'matrix':
      case 'roadmap':
      case 'tradeoffs':
      case 'nextSteps':
      case 'followUps':
      case 'questions':
      case 'keepStop':
      case 'caveat':
        out.push(b as Block); // shape is rendered defensively by the components
        break;
      default:
        break;
    }
  }
  return out;
}

/** Parse model text as {"blocks": [...]}; fall back to a single prose block. */
export function parseModelText(text: string): unknown[] {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try {
    const parsed = JSON.parse(trimmed) as { blocks?: unknown[] };
    if (Array.isArray(parsed.blocks)) return parsed.blocks;
  } catch {
    /* not JSON */
  }
  return [{ type: 'prose', text: text.trim() }];
}
