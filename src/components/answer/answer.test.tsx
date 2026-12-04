import { fireEvent, render, screen, within } from '@testing-library/react';
import { AnswerView } from './AnswerView';
import { FinancialModel } from './blocks';
import { cmoSample, sampleAnswer } from '../../fixtures/sample-answer';

describe('AnswerView', () => {
  it('labels the sample answer as not live and shows no sources', () => {
    render(<AnswerView answer={sampleAnswer()} />);
    expect(screen.getByText('Sample answer · not live')).toBeInTheDocument();
    expect(screen.queryByLabelText('Sources')).toBeNull();
  });
  it('sends follow-up questions to the handler', () => {
    const onAsk = vi.fn();
    render(<AnswerView answer={sampleAnswer()} onAsk={onAsk} />);
    fireEvent.click(screen.getByRole('button', { name: 'How do I account for brand spend?' }));
    expect(onAsk).toHaveBeenCalledWith('How do I account for brand spend?');
  });
});

describe('CMO signature sample', () => {
  it('renders the approved sections', () => {
    render(<AnswerView answer={cmoSample()} />);
    expect(screen.getByText('First, what I would need to know')).toBeInTheDocument();
    expect(screen.getByText('My first 90 days')).toBeInTheDocument();
    expect(screen.getByText('What I would stop')).toBeInTheDocument();
    expect(screen.getByText('Where I could be wrong')).toBeInTheDocument();
  });
});

describe('FinancialModel', () => {
  it('recalculates deterministically when an input changes and marks it as your assumption', () => {
    render(
      <FinancialModel
        b={{
          type: 'financialModel', model: 'funnel-roi',
          inputs: { budget: 100000, costPerLead: 200, leadToOpportunity: 0.2, winRate: 0.25, averageDealValue: 40000, contributionMargin: 0.6 },
          evidence: { budget: 'illustrative', costPerLead: 'illustrative', leadToOpportunity: 'illustrative', winRate: 'illustrative', averageDealValue: 'illustrative', contributionMargin: 'illustrative' },
        }}
      />,
    );
    const row = () => screen.getByRole('row', { name: /Customers/ });
    expect(within(row()).getAllByText('25')).toHaveLength(2);
    fireEvent.change(screen.getByLabelText(/Budget/), { target: { value: '200000' } });
    expect(within(row()).getByText('50')).toBeInTheDocument();
    expect(screen.getAllByText('Your assumption').length).toBe(1);
  });
});
