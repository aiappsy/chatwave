import { describe, expect, it } from 'vitest';
import { readFirebaseConfigFromEnv } from './index.js';

describe('@chatwave/firebase', () => {
  it('provides safe demo defaults when env vars are unset', () => {
    const cfg = readFirebaseConfigFromEnv();
    expect(cfg.projectId).toBeTruthy();
    expect(cfg.apiKey).toBeTruthy();
  });
});
