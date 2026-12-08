import { describe, expect, it } from 'vitest';
import { formatTime } from '../../src/ui/text';

describe('formatTime', () => {
  it('shows whole minutes and two-digit seconds of run ticks', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(59)).toBe('0:00');
    expect(formatTime(60)).toBe('0:01');
    expect(formatTime(60 * 59 + 59)).toBe('0:59');
    expect(formatTime(60 * 60)).toBe('1:00');
    expect(formatTime(60 * 185)).toBe('3:05');
  });
});
