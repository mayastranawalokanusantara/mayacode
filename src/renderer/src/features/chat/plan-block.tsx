import { useState } from 'react';
import { CheckCircle2, ChevronDown, Circle, CircleDot, ListChecks, Loader2, Wrench } from 'lucide-react';
import type { AgentPlan, PlanStep } from '@shared/contracts/chat.contract';
import type { PlanActivityItem } from './plan-activity';
import { Markdown } from './markdown';
import { ToolRow } from './tool-row';

function StepIcon({ status, running }: { status: PlanStep['status']; running: boolean }): React.JSX.Element {
  if (status === 'completed') {
    return <CheckCircle2 size={13} className="shrink-0 text-[var(--success)]" />;
  }
  if (status === 'in_progress') {
    return running ? (
      <Loader2 size={13} className="shrink-0 animate-spin-slow text-ink" />
    ) : (
      <CircleDot size={13} className="shrink-0 text-ink-muted" />
    );
  }
  return <Circle size={13} className="shrink-0 text-ink-faint" />;
}

export function PlanBlock({
  plan,
  running,
  activity,
}: {
  plan: AgentPlan;
  running: boolean;
  activity: PlanActivityItem[];
}): React.JSX.Element {
  const [expanded, setExpanded] = useState(true);
  const [activityOpen, setActivityOpen] = useState(true);
  const done = plan.steps.filter((step) => step.status === 'completed').length;
  const active = plan.steps.find((step) => step.status === 'in_progress');
  const complete = done === plan.steps.length;
  const percent = plan.steps.length === 0 ? 0 : Math.round((done / plan.steps.length) * 100);

  return (
    <div data-chat-entry="plan" className="rounded-xl border border-line bg-surface">
      <div
        data-testid="plan-header"
        className={`rounded-t-[11px] bg-surface ${
          activityOpen && activity.length > 0 ? 'sticky top-0 z-10 border-b border-line' : ''
        }`}
      >
        <div className="px-3.5 pt-2.5 pb-1">
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            className="flex w-full min-w-0 items-center gap-2 text-left"
          >
            <ListChecks size={13} className="shrink-0 text-ink-faint" />
            <span className="text-[11.5px] font-medium">Plan</span>
            <span className="rounded-full border border-line bg-canvas px-1.5 py-[1px] text-[9.5px] tabular-nums text-ink-faint">
              {done}/{plan.steps.length}
            </span>
            {active ? (
              <span className="min-w-0 flex-1 truncate text-[10.5px] text-ink-muted">· {active.title}</span>
            ) : complete ? (
              <span className="min-w-0 flex-1 text-[10.5px] text-ink-faint">All steps complete</span>
            ) : (
              <span className="flex-1" />
            )}
            <ChevronDown
              size={12}
              className={`shrink-0 text-ink-faint transition-transform ${expanded ? 'rotate-180' : ''}`}
            />
          </button>
          <div
            role="progressbar"
            aria-label="Plan progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="mt-2 h-[3px] overflow-hidden rounded-full bg-surface-muted"
          >
            <div
              className="h-full rounded-full bg-ink transition-[width] duration-500 ease-out"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
        <div className="px-3.5 pb-2.5">
          {plan.explanation ? (
            <p className="mt-1.5 text-[10.5px] leading-relaxed text-ink-faint">{plan.explanation}</p>
          ) : null}
          {expanded ? (
            <ol className="mt-2 max-h-[190px] space-y-1 overflow-y-auto pl-0">
              {plan.steps.map((step) => (
                <li
                  key={step.id}
                  aria-current={step.status === 'in_progress' ? 'step' : undefined}
                  className={`flex items-start gap-2 rounded-md px-1.5 py-1 text-[11.5px] leading-[1.55] ${
                    step.status === 'in_progress' ? 'bg-surface-muted/70 text-ink' : 'text-ink-muted'
                  }`}
                >
                  <StepIcon status={step.status} running={running} />
                  <span className={step.status === 'completed' ? 'text-ink-faint' : undefined}>{step.title}</span>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
        {activity.length > 0 ? (
          <button
            type="button"
            onClick={() => setActivityOpen((value) => !value)}
            aria-expanded={activityOpen}
            aria-label={`${activityOpen ? 'Hide' : 'Show'} activity (${activity.length} ${activity.length === 1 ? 'action' : 'actions'})`}
            className="flex w-full items-center gap-2 border-t border-line px-3.5 py-2 text-left text-[10.5px] text-ink-muted transition-colors hover:bg-surface-muted/50 hover:text-ink"
          >
            <Wrench size={11} className="shrink-0 text-ink-faint" />
            <span>Activity</span>
            <span className="rounded-full border border-line bg-canvas px-1.5 py-[1px] text-[9.5px] tabular-nums text-ink-faint">
              {activity.length}
            </span>
            <span className="ml-auto">{activityOpen ? 'Hide' : 'Show'}</span>
            <ChevronDown
              size={11}
              className={`shrink-0 text-ink-faint transition-transform ${activityOpen ? 'rotate-180' : ''}`}
            />
          </button>
        ) : null}
      </div>
      {activityOpen && activity.length > 0 ? (
        <div className="rounded-b-[11px] bg-surface-muted/20 px-3 pb-3 pt-2">
          <div data-testid="plan-activity-panel" className="overflow-hidden rounded-lg border border-line bg-surface">
            <ol data-testid="plan-tree" className="py-0.5">
              {activity.map((item, index) => {
                const last = index === activity.length - 1;
                return (
                  <li
                    key={item.kind === 'tool' ? `tool-${item.tool.id}` : `text-${item.id}`}
                    className="relative pl-7 pr-1.5"
                  >
                    <span
                      aria-hidden
                      className={`absolute left-3 top-0 w-px bg-line-strong ${last ? 'h-4' : 'h-full'}`}
                    />
                    <span aria-hidden className="absolute left-3 top-4 h-px w-4 bg-line-strong" />
                    {item.kind === 'tool' ? (
                      <div className="rounded-md transition-colors hover:bg-surface-muted/40">
                        <ToolRow tool={item.tool} tree />
                      </div>
                    ) : (
                      <div className="px-2 py-1.5">
                        <Markdown
                          content={item.text}
                          className="text-[11.5px] leading-[1.65] !text-ink-muted"
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      ) : null}
    </div>
  );
}
