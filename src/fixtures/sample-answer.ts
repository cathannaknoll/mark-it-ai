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

/**
 * SAMPLE: the approved "Ask Alfie · Signature Answer" board content, used as
 * the featured CMO prompt's sample while the live model is not connected.
 * Reasoning only: no research claims, no sources, no figures.
 */
export const CMO_QUESTION = 'What would you do if you were my CMO?';

export const cmoSample = (): Answer => ({
  id: 'sample-cmo',
  question: CMO_QUESTION,
  createdAt: new Date().toISOString(),
  kind: 'sample',
  sources: [],
  blocks: [
    {
      type: 'recommendation',
      headline: 'Here is how I would run your marketing if I started on Monday.',
      rationale: 'Without your company context, this is a general operating plan. Share your plan, targets or analytics and I will make it specific to your business.',
    },
    {
      type: 'questions',
      items: [
        'What is the growth target for the next 12 months, and who set it?',
        'Which customers are most profitable today, and how did you win them?',
        'What does leadership believe marketing is for: pipeline, brand, retention or all three?',
      ],
    },
    {
      type: 'roadmap',
      heading: 'My first 90 days',
      phases: [
        { window: 'Days 1 to 30', label: 'Listen', milestones: ['Meet your best customers and the sellers who win most often.', 'Rebuild the funnel from first touch to closed revenue.', 'Audit spend, tools and agencies against outcomes.'] },
        { window: 'Days 31 to 60', label: 'Focus', milestones: ['Choose two growth bets and one thing to stop.', 'Agree on one definition of pipeline with sales and finance.', 'Set the scorecard leadership reviews every month.'] },
        { window: 'Days 61 to 90', label: 'Build', milestones: ['Launch the first bet with a clear test and success measure.', 'Fix ownership where work gets stuck between teams.', 'Present the 12-month plan with the CFO in the room.'] },
      ],
    },
    {
      type: 'keepStop',
      stop: ['Programs you cannot connect to pipeline after two full sales cycles.', 'Reports nobody uses to make a decision.', 'Channels chosen by habit rather than by where your buyers are.'],
      protect: ['Whatever your best customers say made them choose you.', 'Brand investments with a long payback but clear evidence.', 'The people who already understand the customer.'],
    },
    {
      type: 'caveat',
      text: 'This assumes marketing owns a pipeline target. If sales sources most of your revenue, I would spend the first 30 days on account selection and sales enablement instead.',
    },
    {
      type: 'followUps',
      questions: ['Turn this into a 90-day roadmap', 'Build the leadership scorecard', 'Pressure-test this with my CFO'],
    },
  ],
});
