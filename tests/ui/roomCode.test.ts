import { describe, expect, it } from 'vitest';
import { codeFromInput } from '../../src/ui/roomCode';

describe('codeFromInput (specs/021-online-coop FR-001)', () => {
  it('upper-cases typed letters and drops anything that is not a code letter', () => {
    expect(codeFromInput('tp')).toBe('TP');
    expect(codeFromInput(' tpez')).toBe('TPEZ');
    expect(codeFromInput('t-p e1z')).toBe('TPEZ');
    expect(codeFromInput('IOTPEZ')).toBe('TPEZ');
  });

  it('cuts a longer text to 4 letters after the filter', () => {
    expect(codeFromInput('abcdef')).toBe('ABCD');
  });

  it('takes the code of a pasted room link', () => {
    expect(codeFromInput('http://localhost:4173/?room=TPEZ')).toBe('TPEZ');
    expect(codeFromInput('https://example.test/play/?debug=1&room=tpez')).toBe('TPEZ');
  });
});
