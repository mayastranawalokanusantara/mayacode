import { useWorkspaceStore } from '../../stores/store';

const OPTIONS = [
  { id: 'system', label: 'System', hint: 'Follow the operating system preference' },
  { id: 'light', label: 'Light', hint: 'Paper canvas with ink text' },
  { id: 'dark', label: 'Dark', hint: 'Graphite canvas with soft light text' },
] as const;

export function AppearancePanel(): React.JSX.Element {
  const themeMode = useWorkspaceStore((state) => state.themeMode);
  const setTheme = useWorkspaceStore((state) => state.setTheme);

  return (
    <div className="p-5">
      <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Appearance</h2>
      <p className="mt-1 text-[12px] text-ink-muted">Mayacode uses a monochrome palette in both themes.</p>

      <div className="mt-5 grid grid-cols-3 gap-2">
        {OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => void setTheme(option.id)}
            className={`rounded-lg border p-3 text-left transition-colors ${
              themeMode === option.id ? 'border-line-strong bg-surface-muted' : 'border-line hover:bg-surface-muted'
            }`}
          >
            <span
              className={`mb-3 block h-12 rounded-md border border-line ${
                option.id === 'dark'
                  ? 'bg-[#0b0b0c]'
                  : option.id === 'light'
                    ? 'bg-[#fafafa]'
                    : 'bg-[linear-gradient(90deg,#fafafa_50%,#0b0b0c_50%)]'
              }`}
            />
            <span className="block text-[12.5px] font-medium">{option.label}</span>
            <span className="mt-0.5 block text-[10.5px] leading-snug text-ink-faint">{option.hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
