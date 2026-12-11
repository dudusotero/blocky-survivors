import { describe, expect, it } from 'vitest';
import { isTextEntryTarget } from '../../src/input/textEntry';

describe('isTextEntryTarget', () => {
  it('is true for inputs, textareas and contenteditable elements', () => {
    expect(isTextEntryTarget({ tagName: 'INPUT' })).toBe(true);
    expect(isTextEntryTarget({ tagName: 'input' })).toBe(true);
    expect(isTextEntryTarget({ tagName: 'TEXTAREA' })).toBe(true);
    expect(isTextEntryTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true);
  });

  it('is false for the page, the canvas and missing targets', () => {
    expect(isTextEntryTarget({ tagName: 'BODY', isContentEditable: false })).toBe(false);
    expect(isTextEntryTarget({ tagName: 'CANVAS' })).toBe(false);
    expect(isTextEntryTarget({})).toBe(false);
    expect(isTextEntryTarget(null)).toBe(false);
    expect(isTextEntryTarget(undefined)).toBe(false);
  });
});
