import type { Answer } from '../../shared/answer';

/**
 * A fixed SAMPLE answer that shows the signature answer format while the live
 * model is not connected. It is labeled "Sample answer · not live" wherever it
 * appears. It contains no research claims and no sources: every number is an
 * illustrative assumption or a deterministic model output, and is tagged so.
 */
export const SAMPLE_QUESTION = 'How do I prove marketing ROI to my CFO?';

export const sampleAnswer = (question = SAMPLE_QUESTION): Answer => ({
  id: 'sample-cfo-roi',
  question,
  createdAt: new Date().toISOString(),
  kind: 'sample',
  sources: [],
  blocks: [
    {
      type: 'recommendation',
      headline: 'Stop defending activity and show the CFO one chain: spend to pipeline to revenue to contribution, with the assumptions in plain sight.',
      rationale: 'CFOs approve risk-adjusted returns they can audit. A short model they can change themselves earns more trust than a long dashboard of channel metrics.',
      confidence: 'medium',
    },
    {
      type: 'prose',
      heading: 'Why this works',
      basis: 'reasoning',
      text: 'Most ROI arguments fail because marketing and finance use different units. Marketing reports leads and engagement; finance thinks in contribution, payback and the cost of capital. Translate your program into finance units and agree the conversion assumptions with sales before the meeting, so the debate is about the business, not the math.',
    },
    {
      type: 'framework',
      title: 'The return chain the CFO will follow',
      nodes: [
        { id: 'spend', label: 'Spend', detail: 'Program budget by channel' },
        { id: 'pipeline', label: 'Pipeline', detail: 'Leads and opportunities created' },
        { id: 'revenue', label: 'Revenue', detail: 'Won deals, at your deal value' },
        { id: 'contribution', label: 'Contribution', detail: 'Revenue after variable costs' },
        { id: 'payback', label: 'Payback', detail: 'When contribution covers the spend' },
      ],
      edges: [
        { from: 'spend', to: 'pipeline', label: 'cost per lead' },
        { from: 'pipeline', to: 'revenue', label: 'conversion and win rate' },
        { from: 'revenue', to: 'contribution', label: 'margin' },
        { from: 'contribution', to: 'payback' },
      ],
    },
    {
      type: 'financialModel',
      heading: 'Try it with your numbers',
      model: 'funnel-roi',
      inputs: { budget: 100000, costPerLead: 250, leadToOpportunity: 0.15, winRate: 0.2, averageDealValue: 30000, contributionMargin: 0.55 },
      evidence: {
        budget: 'illustrative',
        costPerLead: 'illustrative',
        leadToOpportunity: 'illustrative',
        winRate: 'illustrative',
        averageDealValue: 'illustrative',
        contributionMargin: 'illustrative',
      },
    },
    {
      type: 'matrix',
      heading: 'Which proof to build first',
      criteria: [
        { id: 'credibility', label: 'Credibility with finance', weight: 3 },
        { id: 'speed', label: 'Speed to produce', weight: 2 },
        { id: 'data', label: 'Data you already have', weight: 2 },
      ],
      options: [
        { label: 'Funnel return model', scores: { credibility: 4, speed: 4, data: 4 }, note: 'Uses CRM data most teams have' },
        { label: 'Holdout test on one channel', scores: { credibility: 5, speed: 2, data: 3 }, note: 'Strongest proof, takes a quarter' },
        { label: 'Multi-touch attribution report', scores: { credibility: 2, speed: 3, data: 3 }, note: 'Finance often distrusts the weighting' },
      ],
    },
    {
      type: 'roadmap',
      phases: [
        { label: 'Agree the definitions', window: 'Weeks 1 to 2', milestones: ['Align with sales on what counts as an opportunity', 'Agree contribution margin with finance'], owner: 'Marketing operations' },
        { label: 'Build the model', window: 'Weeks 3 to 4', milestones: ['Pull last four quarters of spend and pipeline', 'Fill the model with your actuals, not benchmarks'], owner: 'Marketing analytics', dependsOn: 'Agreed definitions' },
        { label: 'Prove it', window: 'Weeks 5 to 12', milestones: ['Run a holdout test on your largest paid channel', 'Review results with the CFO monthly'], owner: 'Demand generation' },
      ],
    },
    {
      type: 'tradeoffs',
      advantages: ['Speaks the CFO’s language', 'Assumptions are visible and adjustable'],
      limitations: ['Long sales cycles delay the evidence', 'Brand effects are hard to capture in a funnel model'],
      assumptions: ['Your CRM records lead source reliably', 'Sales and marketing agree on stage definitions'],
      wouldChangeIf: ['Most revenue comes from renewals or expansion', 'Your sales cycle is longer than your reporting window'],
    },
    {
      type: 'nextSteps',
      steps: ['Pick one program with clean data', 'Replace each illustrative input with your actuals', 'Book 30 minutes with your CFO to agree the assumptions before the results'],
    },
    {
      type: 'followUps',
      questions: ['How do I run a holdout test on paid search?', 'What should I include in the CFO deck?', 'How do I account for brand spend?'],
    },
  ],
});
