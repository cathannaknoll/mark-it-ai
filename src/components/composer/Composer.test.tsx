import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { Composer, type ComposerHandle } from './Composer';
import { EXAMPLE_QUESTIONS } from '../../lib/prompts';

describe('Composer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('rotates example questions while idle and stops on focus, never submitting them', () => {
    const onSubmit = vi.fn();
    render(<Composer onSubmit={onSubmit} />);
    const box = screen.getByLabelText('Ask Alfie', { selector: 'textarea' }) as HTMLTextAreaElement;
    expect(box.placeholder).toBe(EXAMPLE_QUESTIONS[0]);
    act(() => { vi.advanceTimersByTime(5100); });
    expect(box.placeholder).toBe(EXAMPLE_QUESTIONS[1]);
    fireEvent.focus(box);
    expect(box.placeholder).toBe('What are you working on?');
    act(() => { vi.advanceTimersByTime(10000); });
    expect(box.placeholder).toBe('What are you working on?');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('sends on Enter, adds a line on Shift+Enter', () => {
    const onSubmit = vi.fn();
    render(<Composer onSubmit={onSubmit} />);
    const box = screen.getByLabelText('Ask Alfie', { selector: 'textarea' });
    fireEvent.change(box, { target: { value: 'Build a GTM plan' } });
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true });
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalledWith('Build a GTM plan', 'standard');
  });

  it('does not send an empty question; Ask Alfie focuses the field instead', () => {
    const onSubmit = vi.fn();
    render(<Composer onSubmit={onSubmit} />);
    const box = screen.getByLabelText('Ask Alfie', { selector: 'textarea' });
    fireEvent.keyDown(box, { key: 'Enter' });
    fireEvent.click(screen.getByRole('button', { name: /Ask Alfie/ }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(box).toHaveFocus();
  });

  it('hides research mode until search is connected', () => {
    const { rerender } = render(<Composer onSubmit={() => undefined} />);
    expect(screen.queryByRole('button', { name: /Research mode/ })).toBeNull();
    rerender(<Composer onSubmit={() => undefined} researchAvailable />);
    expect(screen.getByRole('button', { name: /Research mode/ })).toBeInTheDocument();
  });

  it('stops rotating once a suggested prompt is selected', () => {
    const ref = createRef<ComposerHandle>();
    render(<Composer ref={ref} onSubmit={() => undefined} />);
    act(() => ref.current?.fill('Model the ROI of '));
    act(() => ref.current?.fill(''));
    const box = screen.getByLabelText('Ask Alfie', { selector: 'textarea' }) as HTMLTextAreaElement;
    fireEvent.blur(box);
    act(() => { vi.advanceTimersByTime(12000); });
    expect(box.placeholder).toBe('What are you working on?');
  });

  it('can be filled by a starter without sending', () => {
    const onSubmit = vi.fn();
    const ref = createRef<ComposerHandle>();
    render(<Composer ref={ref} onSubmit={onSubmit} />);
    act(() => ref.current?.fill('Research the market for '));
    expect(screen.getByLabelText('Ask Alfie', { selector: 'textarea' })).toHaveValue('Research the market for ');
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
