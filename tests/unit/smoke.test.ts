import { describe, expect, it } from '@rstest/core';

describe('foleystage-prd scaffold', () => {
  it('runs rstest environment cleanly', () => {
    expect('FoleyStage').toContain('Stage');
  });
});
