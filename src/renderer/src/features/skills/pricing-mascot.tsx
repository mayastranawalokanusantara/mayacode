import walletKitten from '../../assets/brand/wallet-kitten.webp';
import walletKittenAvatar from '../../assets/brand/wallet-kitten-avatar.webp';

export function PricingMascot({ compact = false }: { compact?: boolean }): React.JSX.Element {
  if (compact) {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2">
        <img
          src={walletKittenAvatar}
          alt=""
          className="h-8 w-8 shrink-0 rounded-full border border-line object-cover"
        />
        <div className="min-w-0">
          <p className="text-[11px] font-medium">The wallet has spoken</p>
          <p className="text-[10px] text-ink-muted">Premium access, please. No pressure.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4">
      <img
        src={walletKitten}
        alt="Kitten holding an empty wallet"
        className="h-24 w-20 shrink-0 rounded-xl border border-line object-cover object-top"
      />
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-[0.14em] text-ink-faint">Wallet check</p>
        <p className="mt-0.5 text-[13px] font-semibold tracking-[-0.01em]">Premium access, please.</p>
        <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-muted">
          The kitten brought an empty wallet. Subscribe when you are ready. Code and text stay free.
        </p>
      </div>
    </div>
  );
}
