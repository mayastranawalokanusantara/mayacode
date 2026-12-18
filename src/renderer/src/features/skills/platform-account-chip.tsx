import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { PlatformAccount } from '@shared/contracts/platform.contract';

export function PlatformAccountChip({ account }: { account: PlatformAccount }): React.JSX.Element {
  const [imageFailed, setImageFailed] = useState(false);
  const name = account.displayName || account.email;
  const initial = (name || '?').slice(0, 1).toUpperCase();
  const showImage = Boolean(account.photoUrl) && !imageFailed;

  useEffect(() => {
    setImageFailed(false);
  }, [account.photoUrl]);

  return (
    <div
      className="flex items-center gap-2 rounded-full border border-line bg-canvas py-1 pl-1 pr-2.5"
      title={account.email}
      aria-label={`Signed in as ${name}`}
    >
      {showImage ? (
        <img
          src={account.photoUrl}
          alt=""
          className="h-6 w-6 rounded-full object-cover"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <span className="grid h-6 w-6 place-items-center rounded-full bg-surface-muted text-[10px] font-semibold">
          {initial}
        </span>
      )}
      <span className="max-w-[180px] truncate text-[11px]">{name}</span>
      <ShieldCheck size={12} className="text-[var(--success)]" />
    </div>
  );
}
