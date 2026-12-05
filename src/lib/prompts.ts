/** Rotating placeholder questions. Never auto-submitted. */
export const EXAMPLE_QUESTIONS = [
  'How do I turn my marketing investment into revenue?',
  'What would you do if you were my CMO?',
  'What should I prioritize on my digital product roadmap?',
  'How do I build a go-to-market strategy?',
  'How do I demonstrate marketing ROI?',
  'Where am I losing customers in my funnel?',
  'How should I allocate my marketing budget?',
  'Should I invest in product-led growth?',
  'How do I build a business case my CFO will approve?',
];

export interface Starter {
  id: string;
  label: string;
  /** Text placed in the composer. The visitor finishes and sends it. */
  prompt: string;
  research?: boolean;
}

/** Shortcuts under the composer. They fill the composer; they never send. */
export const STARTERS: Starter[] = [
  { id: 'strategy', label: 'Build a strategy', prompt: 'Build a marketing strategy for ' },
  { id: 'market', label: 'Research a market', prompt: 'Research the market for ' },
  { id: 'performance', label: 'Analyze performance', prompt: 'Analyze my marketing performance and tell me ' },
  { id: 'roadmap', label: 'Build a product roadmap', prompt: 'Help me build a digital product roadmap for ' },
  { id: 'roi', label: 'Model ROI', prompt: 'Model the ROI of ' },
  { id: 'customers', label: 'Understand customers', prompt: 'Help me understand why my customers ' },
  { id: 'challenge', label: 'Challenge my thinking', prompt: 'Challenge my thinking on ' },
];

export interface LibraryPrompt {
  icon: string; id: string; category: string; question: string }

/** The strategic prompt library (homepage section three). Selecting one fills the composer. */
export const PROMPT_LIBRARY: LibraryPrompt[] = [
  { id: 'rev', icon: 'trend', category: 'Marketing investment', question: 'Why isn’t my marketing investment translating into revenue?' },
  { id: 'accountable', icon: 'target', category: 'Revenue accountability', question: 'How do I make marketing accountable for revenue, not leads?' },
  { id: 'gtm', icon: 'flag', category: 'Go-to-market', question: 'Challenge my go-to-market strategy.' },
  { id: 'comp', icon: 'research', category: 'Competitive intelligence', question: 'Research my competitors and identify white space.' },
  { id: 'funnel', icon: 'funnel', category: 'Funnel', question: 'Where am I losing customers in my funnel?' },
  { id: 'cfo', icon: 'briefcase', category: 'Business case', question: 'Build a business case my CFO will approve.' },
  { id: 'stop', icon: 'wallet', category: 'Budget', question: 'What should I stop spending money on?' },
  { id: 'product', icon: 'layout', category: 'Digital product', question: 'What should I prioritize on my digital product roadmap?' },
  { id: 'plg', icon: 'growth', category: 'Product-led growth', question: 'Should I invest in product-led growth, and what would it take?' },
  { id: 'adoption', icon: 'users', category: 'Customer adoption', question: 'Why aren’t new customers adopting my product?' },
  { id: 'clv', icon: 'heart', category: 'Customer lifetime value', question: 'How do I increase customer lifetime value without discounting?' },
  { id: 'org', icon: 'org', category: 'Operating model', question: 'Is my marketing organization structured for growth?' },
  { id: 'ai', icon: 'spark', category: 'AI investment', question: 'How do I evaluate the return on AI in my marketing team?' },
  { id: 'dash', icon: 'gauge', category: 'Analytics', question: 'Tell me what my dashboard isn’t telling me.' },
  { id: 'roadmap90', icon: 'calendar', category: 'Leadership', question: 'Build my first 90-day CMO roadmap.' },
];
