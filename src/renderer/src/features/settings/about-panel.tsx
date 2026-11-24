import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { AppInfo } from '@shared/contracts/common.contract';
import { call, errorMessage } from '../../lib/bridge';
import { useWorkspaceStore } from '../../stores/store';

export function AboutPanel(): React.JSX.Element {
  const pushNotice = useWorkspaceStore((state) => state.pushNotice);
  const [info, setInfo] = useState<AppInfo | null>(null);

  useEffect(() => {
    call(window.mayacode.system.appInfo())
      .then(setInfo)
      .catch((error) => pushNotice('error', errorMessage(error)));
  }, [pushNotice]);

  return (
    <div className="p-5">
      <h2 className="text-[15px] font-semibold tracking-[-0.01em]">About</h2>
      <p className="mt-1 text-[12px] text-ink-muted">A local first coding harness by PT Mayastra Nawaloka Nusantara.</p>

      <dl className="mt-5 grid grid-cols-[110px_1fr] gap-y-2 text-[12px]">
        <dt className="text-ink-faint">Application</dt>
        <dd>{info?.name ?? 'Mayacode'}</dd>
        <dt className="text-ink-faint">Version</dt>
        <dd className="font-mono">{info?.version ?? '0.0.0'}</dd>
        <dt className="text-ink-faint">Electron</dt>
        <dd className="font-mono">{info?.electron ?? 'unknown'}</dd>
        <dt className="text-ink-faint">Platform</dt>
        <dd className="font-mono">{info?.platform ?? 'unknown'}</dd>
        <dt className="text-ink-faint">License</dt>
        <dd>MIT</dd>
      </dl>

      <a
        href="https://github.com/mayastranawalokanusantara/mayacode"
        target="_blank"
        rel="noreferrer"
        className="mt-6 inline-flex items-center gap-1.5 text-[12px] underline decoration-line-strong underline-offset-2 hover:decoration-ink"
      >
        github.com/mayastranawalokanusantara/mayacode
        <ExternalLink size={12} />
      </a>
    </div>
  );
}
