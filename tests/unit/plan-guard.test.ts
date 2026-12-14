import { describe, expect, it } from 'vitest';
import { planRequired } from '@main/agent/plan-guard';

describe('plan guard', () => {
  it('blocks mutating work tools until the run has a plan', () => {
    const error = planRequired(false, 'write_file');
    expect(error).toContain('update_plan');
    expect(error).toContain('write_file');
    expect(error).toContain('Error:');
  });

  it('allows work tools after a plan exists', () => {
    expect(planRequired(true, 'write_file')).toBeNull();
    expect(planRequired(true, 'run_command')).toBeNull();
  });
});
