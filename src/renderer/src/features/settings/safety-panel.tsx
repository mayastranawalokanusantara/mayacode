import { useEffect, useState } from 'react';
import { call, errorMessage } from '../../lib/bridge';
import { useWorkspaceStore } from '../../stores/store';

function Toggle({
  checked,
  onChange,
  title,
  description,
  warning,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  title: string;
  description: string;
  warning?: string;
}): React.JSX.Element {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-canvas px-4 py-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded-[4px] border-line accent-[#111111]"
      />
      <span className="min-w-0">
        <span className="block text-[12px] font-medium text-ink">{title}</span>
        <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-muted">{description}</span>
        {warning ? <span className="mt-1 block text-[10.5px] leading-relaxed text-danger">{warning}</span> : null}
      </span>
    </label>
  );
}

export function SafetyPanel(): React.JSX.Element {
  const pushNotice = useWorkspaceStore((state) => state.pushNotice);
  const [commands, setCommands] = useState('');
  const [autoFile, setAutoFile] = useState(false);
  const [autoCommands, setAutoCommands] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingToggle, setSavingToggle] = useState<'file' | 'command' | 'all' | null>(null);

  useEffect(() => {
    call(window.mayacode.settings.get())
      .then((preferences) => {
        setCommands(preferences.trustedCommands.join('\n'));
        setAutoFile(preferences.autoApproveFileChanges);
        setAutoCommands(preferences.autoApproveCommands);
      })
      .catch((error) => pushNotice('error', errorMessage(error)));
  }, [pushNotice]);

  async function setAllApprovals(value: boolean): Promise<void> {
    const previousFile = autoFile;
    const previousCommands = autoCommands;
    setAutoFile(value);
    setAutoCommands(value);
    setSavingToggle('all');
    try {
      await call(
        window.mayacode.settings.update({
          autoApproveFileChanges: value,
          autoApproveCommands: value,
        }),
      );
      pushNotice(
        value ? 'success' : 'info',
        value ? 'Always allow enabled for every action' : 'Approval prompts restored for every action',
      );
    } catch (error) {
      setAutoFile(previousFile);
      setAutoCommands(previousCommands);
      pushNotice('error', errorMessage(error));
    } finally {
      setSavingToggle(null);
    }
  }

  async function setApproval(field: 'autoApproveFileChanges' | 'autoApproveCommands', value: boolean): Promise<void> {
    const previousFile = autoFile;
    const previousCommands = autoCommands;
    if (field === 'autoApproveFileChanges') {
      setAutoFile(value);
      setSavingToggle('file');
    } else {
      setAutoCommands(value);
      setSavingToggle('command');
    }
    try {
      await call(window.mayacode.settings.update({ [field]: value }));
      pushNotice(
        value ? 'success' : 'info',
        field === 'autoApproveFileChanges'
          ? value
            ? 'Always allow enabled for file changes'
            : 'Approval prompts restored for file changes'
          : value
            ? 'Always allow enabled for terminal commands'
            : 'Approval prompts restored for terminal commands',
      );
    } catch (error) {
      setAutoFile(previousFile);
      setAutoCommands(previousCommands);
      pushNotice('error', errorMessage(error));
    } finally {
      setSavingToggle(null);
    }
  }

  async function saveCommands(): Promise<void> {
    setSaving(true);
    try {
      const trustedCommands = commands
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
      await call(window.mayacode.settings.update({ trustedCommands }));
      pushNotice('success', 'Trusted commands saved');
    } catch (error) {
      pushNotice('error', errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function resetApprovals(): Promise<void> {
    setSaving(true);
    try {
      await call(
        window.mayacode.settings.update({
          autoApproveFileChanges: false,
          autoApproveCommands: false,
        }),
      );
      setAutoFile(false);
      setAutoCommands(false);
      pushNotice('success', 'Approval prompts restored for every action');
    } catch (error) {
      pushNotice('error', errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-5">
      <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Safety</h2>
      <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
        Approve actions once, or choose what the agent can do without a dialog. The project path guard and the
        project-root boundary stay active.
      </p>

      <p className="mt-2 text-[10.5px] text-ink-faint">Toggles apply immediately. No save click needed.</p>

      <div className="mt-3 grid gap-2.5">
        <Toggle
          checked={autoFile && autoCommands}
          onChange={(value) => void setAllApprovals(value)}
          title="Always allow all agent actions"
          description="One switch for file changes and terminal commands. Use the individual toggles below for granular control."
          warning="Commands run without review, including shell operators. Only enable this if you trust the agent."
        />
        <Toggle
          checked={autoFile}
          onChange={(value) => void setApproval('autoApproveFileChanges', value)}
          title="Always allow file changes"
          description="Skip approval for writes, patches, and attachment copies into the project. Diffs still appear in chat."
        />
        <Toggle
          checked={autoCommands}
          onChange={(value) => void setApproval('autoApproveCommands', value)}
          title="Always allow terminal commands"
          description="Skip approval for every command, including commands with shell operators."
          warning="Only enable this if you trust the agent with your user permissions. You can reset it below."
        />
      </div>

      <div className="mt-5 border-t border-line pt-5">
        <p className="text-[11px] text-ink-muted">Trusted command prefixes, one per line</p>
        <textarea
          value={commands}
          onChange={(event) => setCommands(event.target.value)}
          rows={5}
          spellCheck={false}
          className="mt-1.5 w-full rounded-md border border-line bg-surface px-2.5 py-2 font-mono text-[11px] text-ink outline-none focus:border-line-strong"
        />
        <p className="mt-2 text-[11px] leading-relaxed text-ink-faint">
          Prefixes auto-approve read-only style commands only when they contain no shell operators or absolute paths.
          This is narrower than Always allow terminal commands.
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void saveCommands()}
          disabled={saving}
          className="h-8 rounded-md bg-inverse px-3 text-[12px] font-medium text-inverse-text transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {saving ? 'Saving' : 'Save trusted commands'}
        </button>
        <button
          type="button"
          onClick={() => void resetApprovals()}
          disabled={saving || savingToggle !== null}
          className="h-8 rounded-md border border-line px-3 text-[12px] text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink disabled:opacity-40"
        >
          Ask every time
        </button>
      </div>
    </div>
  );
}
