/** Rotating placeholder questions (brief section 08). Never auto-submitted. */
export const EXAMPLE_QUESTIONS = [
  'How should I allocate my marketing budget?',
  'Which growth opportunities should I prioritize?',
  'How do I prove marketing ROI to my CFO?',
  'Build a go-to-market strategy for my product.',
  'Research my competitors and identify opportunities.',
  'How do I improve customer lifetime value?',
  'Should I invest in product-led growth?',
  'Build a 90-day marketing strategy.',
  'Help me evaluate the ROI of AI.',
  'Why is my conversion rate declining?',
  'What should my marketing organization look like?',
];

export interface Starter {
  id: string;
  label: string;
  /** Text placed in the composer. The visitor finishes and sends it. */
  prompt: string;
  research?: boolean;
}

/** Strategic starting points (brief section 09). They fill the composer; they never send. */
export const STARTERS: Starter[] = [
  { id: 'strategy', label: 'Build a Strategy', prompt: 'Build a marketing strategy for ' },
  { id: 'market', label: 'Research a Market', prompt: 'Research the market for ', research: true },
  { id: 'investment', label: 'Evaluate an Investment', prompt: 'Help me evaluate whether to invest in ' },
  { id: 'growth', label: 'Develop a Growth Plan', prompt: 'Develop a growth plan to ' },
  { id: 'customers', label: 'Understand My Customers', prompt: 'Help me understand why my customers ' },
  { id: 'performance', label: 'Analyze Performance', prompt: 'Analyze my marketing performance and tell me ' },
  { id: 'business-case', label: 'Build a Business Case', prompt: 'Build a business case my CFO will approve for ' },
  { id: 'challenge', label: 'Challenge My Thinking', prompt: 'Challenge my thinking on ' },
];
