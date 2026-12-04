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
    const box = screen.getByLabelText('Ask Alfie') as HTMLTextAreaElement;
    expect(box.placeholder).toBe(EXAMPLE_QUESTIONS[0]);
    act(() => { vi.advanceTimersByTime(3300); });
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
    const box = screen.getByLabelText('Ask Alfie');
    fireEvent.change(box, { target: { value: 'Build a GTM plan' } });
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true });
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onSubmit).toHaveBeenCalledWith('Build a GTM plan', 'standard');
  });

  it('does not send an empty question', () => {
    const onSubmit = vi.fn();
    render(<Composer onSubmit={onSubmit} />);
    fireEvent.keyDown(screen.getByLabelText('Ask Alfie'), { key: 'Enter' });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  it('keeps research mode disabled until search is connected', () => {
    render(<Composer onSubmit={() => undefined} />);
    expect(screen.getByRole('button', { name: /Research/ })).toBeDisabled();
  });

  it('can be filled by a starter without sending', () => {
    const onSubmit = vi.fn();
    const ref = createRef<ComposerHandle>();
    render(<Composer ref={ref} onSubmit={onSubmit} />);
    act(() => ref.current?.fill('Research the market for '));
    expect(screen.getByLabelText('Ask Alfie')).toHaveValue('Research the market for ');
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
