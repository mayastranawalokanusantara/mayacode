import { Globe, Info, Palette, Server, Shield, ShieldCheck, X } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/store';
import type { SettingsTab } from '../../stores/types';
import { ProvidersPanel } from '../providers/providers-panel';
import { AppearancePanel } from '../settings/appearance-panel';
import { SafetyPanel } from '../settings/safety-panel';
import { RulesPanel } from '../settings/rules-panel';
import { SearchPanel } from '../settings/search-panel';
import { AboutPanel } from '../settings/about-panel';

const TABS: Array<{ id: SettingsTab; label: string; icon: typeof Server }> = [
  { id: 'providers', label: 'Providers', icon: Server },
  { id: 'search', label: 'Search', icon: Globe },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'safety', label: 'Safety', icon: Shield },
  { id: 'rules', label: 'Rules', icon: ShieldCheck },
  { id: 'about', label: 'About', icon: Info },
];

export function SettingsModal(): React.JSX.Element {
  const tab = useWorkspaceStore((state) => state.settingsTab);
  const setTab = useWorkspaceStore((state) => state.setSettingsTab);
  const close = useWorkspaceStore((state) => state.closeSettings);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-6 backdrop-blur-[2px]"
      onClick={close}
    >
      <div
        className="flex h-[600px] max-h-[85vh] w-[760px] overflow-hidden rounded-[14px] border border-line bg-surface shadow-[0_24px_80px_rgba(0,0,0,0.35)]"
        onClick={(event) => event.stopPropagation()}
      >
        <aside className="flex w-[184px] shrink-0 flex-col border-r border-line bg-canvas">
          <div className="flex h-12 items-center justify-between px-4">
            <span className="text-[12.5px] font-medium">Settings</span>
            <button
              type="button"
              onClick={close}
              aria-label="Close settings"
              className="grid h-6 w-6 place-items-center rounded text-ink-faint hover:bg-surface-muted hover:text-ink"
            >
              <X size={14} />
            </button>
          </div>
          <nav className="flex flex-col gap-0.5 px-2 py-1">
            {TABS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex h-8 items-center gap-2 rounded-md px-2 text-[12px] transition-colors ${
                    tab === item.id ? 'bg-surface-muted text-ink' : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                  }`}
                >
                  <Icon size={13} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0 flex-1 overflow-y-auto">
          {tab === 'providers' ? <ProvidersPanel /> : null}
          {tab === 'search' ? <SearchPanel /> : null}
          {tab === 'appearance' ? <AppearancePanel /> : null}
          {tab === 'safety' ? <SafetyPanel /> : null}
          {tab === 'rules' ? <RulesPanel /> : null}
          {tab === 'about' ? <AboutPanel /> : null}
        </div>
      </div>
    </div>
  );
}
