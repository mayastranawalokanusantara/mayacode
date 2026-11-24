import type { MayacodeBridge } from '@shared/contracts/bridge';

declare global {
  interface Window {
    mayacode: MayacodeBridge;
  }
}

export {};
