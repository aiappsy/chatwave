import { describe, expect, it } from 'vitest';
import { formatMessagePreview, normalizeUsername, usernameSchema } from './index.js';

describe('@chatwave/shared', () => {
  it('validates and normalizes usernames', () => {
    expect(normalizeUsername(' @Paul_Dev ')).toBe('paul_dev');
    expect(usernameSchema.safeParse('paul_dev').success).toBe(true);
    expect(usernameSchema.safeParse('ab').success).toBe(false);
    expect(usernameSchema.safeParse('bad-name!').success).toBe(false);
  });

  it('formats message previews cleanly', () => {
    expect(formatMessagePreview('  hello   world  ')).toBe('hello world');
    expect(formatMessagePreview('', 'image')).toBe('Photo');
    expect(formatMessagePreview('a'.repeat(120))).toHaveLength(100);
  });
});
