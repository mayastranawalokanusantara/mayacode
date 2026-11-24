import { useEffect, useState } from 'react';
import { call, errorMessage } from '../../lib/bridge';
import { useWorkspaceStore } from '../../stores/store';

export function SafetyPanel(): React.JSX.Element {
  const pushNotice = useWorkspaceStore((state) => state.pushNotice);
  const [commands, setCommands] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    call(window.mayacode.settings.get())
      .then((preferences) => setCommands(preferences.trustedCommands.join('\n')))
      .catch((error) => pushNotice('error', errorMessage(error)));
  }, [pushNotice]);

  async function save(): Promise<void> {
    setSaving(true);
    try {
      const trustedCommands = commands
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
      await call(window.mayacode.settings.update({ trustedCommands }));
      pushNotice('success', 'Command trust list saved');
    } catch (error) {
      pushNotice('error', errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-5">
      <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Safety</h2>
      <p className="mt-1 text-[12px] text-ink-muted">
        Commands listed here run without an approval dialog. Everything else still asks first.
      </p>

      <label className="mt-5 grid gap-1 text-[11px] text-ink-muted">
        Trusted command prefixes, one per line
        <textarea
          value={commands}
          onChange={(event) => setCommands(event.target.value)}
          rows={6}
          spellCheck={false}
          className="rounded-md border border-line bg-surface px-2.5 py-2 font-mono text-[11px] text-ink outline-none focus:border-line-strong"
        />
      </label>

      <p className="mt-2 text-[11px] leading-relaxed text-ink-faint">
        A command is auto-approved only when it starts with one of these prefixes, has no shell operators such as
        pipes, semicolons, redirection, or command chaining, and contains no absolute path. Write commands, patches,
        and git commits still require approval.
      </p>

      <button
        type="button"
        onClick={() => void save()}
        disabled={saving}
        className="mt-3 h-8 rounded-md bg-inverse px-3 text-[12px] font-medium text-inverse-text transition-opacity hover:opacity-90 disabled:opacity-40"
      >
        {saving ? 'Saving' : 'Save trust list'}
      </button>
    </div>
  );
}
