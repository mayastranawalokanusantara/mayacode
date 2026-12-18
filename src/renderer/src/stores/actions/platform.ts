import { call, errorMessage } from '../../lib/bridge';
import {
  WORKSPACE_DEFAULT_PRICE_IDR,
  WORKSPACE_DEFAULT_TRIAL_DAYS,
  WORKSPACE_SKILL_NAME,
} from '@shared/lib/file-kind';
import type { StoreGet, StoreSet, WorkspaceActions } from '../types';

async function refreshAgenticwayStatus(set: StoreSet): Promise<void> {
  try {
    const status = await call(window.mayacode.system.agenticway());
    set({ agenticway: status });
  } catch {
    // The platform action already reported the relevant failure.
  }
}

export function createPlatformActions(
  set: StoreSet,
  get: StoreGet,
): Pick<
  WorkspaceActions,
  | 'openSkills'
  | 'closeSkills'
  | 'loadPlatform'
  | 'platformLogin'
  | 'platformLogout'
  | 'platformSetBaseUrl'
  | 'platformTrial'
  | 'platformCheckout'
  | 'platformInstall'
  | 'platformUninstall'
  | 'platformSync'
> {
  async function refreshCatalog(): Promise<void> {
    const catalog = await call(window.mayacode.platform.catalog());
    set({ platformCatalog: catalog, platformStatus: catalog.status, platformError: null });
  }

  let syncInFlight: Promise<void> | null = null;

  return {
    openSkills: () => set({ skillsOpen: true }),

    closeSkills: () => set({ skillsOpen: false }),

    loadPlatform: async () => {
      set({ platformLoading: true, platformError: null });
      try {
        const status = await call(window.mayacode.platform.status());
        set({ platformStatus: status });
        const catalog = await call(window.mayacode.platform.catalog());
        set({ platformStatus: catalog.status, platformCatalog: catalog });
      } catch (error) {
        set({ platformError: errorMessage(error) });
      } finally {
        set({ platformLoading: false });
      }
    },

    platformLogin: async () => {
      set({ platformLoading: true, platformError: null });
      try {
        const status = await call(window.mayacode.platform.login());
        const catalog = await call(window.mayacode.platform.catalog());
        set({ platformStatus: catalog.status ?? status, platformCatalog: catalog });
        get().pushNotice('success', status.account ? `Signed in as ${status.account.displayName || status.account.email}` : 'Platform connected');
        await refreshAgenticwayStatus(set);
      } catch (error) {
        set({ platformError: errorMessage(error) });
        get().pushNotice('error', errorMessage(error));
      } finally {
        set({ platformLoading: false });
      }
    },

    platformLogout: async () => {
      set({ platformLoading: true, platformError: null });
      try {
        const status = await call(window.mayacode.platform.logout());
        set({
          platformStatus: status,
          platformCatalog: {
            status,
            skills: [],
            features: [],
            workspace: {
              active: false,
              source: 'none',
              skillId: null,
              skillName: WORKSPACE_SKILL_NAME,
              priceIdr: WORKSPACE_DEFAULT_PRICE_IDR,
              trialAvailable: true,
              trialDays: WORKSPACE_DEFAULT_TRIAL_DAYS,
            },
            freeSkillCount: get().agenticway ? Math.max(0, get().agenticway!.skillCount - get().agenticway!.premiumSkillCount - get().agenticway!.lockedSkillCount) : 0,
            premiumSkillCount: 0,
            lastSyncAt: status.lastSyncAt,
          },
        });
        await refreshAgenticwayStatus(set);
        get().pushNotice('info', 'Signed out of Mayacode Platform');
      } catch (error) {
        set({ platformError: errorMessage(error) });
      } finally {
        set({ platformLoading: false });
      }
    },

    platformSetBaseUrl: async (baseUrl) => {
      set({ platformLoading: true, platformError: null });
      try {
        const status = await call(window.mayacode.platform.setBaseUrl(baseUrl));
        set({ platformStatus: status });
        const catalog = await call(window.mayacode.platform.catalog());
        set({ platformCatalog: catalog, platformStatus: catalog.status });
        await refreshAgenticwayStatus(set);
      } catch (error) {
        set({ platformError: errorMessage(error) });
        throw error;
      } finally {
        set({ platformLoading: false });
      }
    },

    platformTrial: async (skillId) => {
      set({ platformBusySkillId: skillId, platformError: null });
      try {
        const catalog = await call(window.mayacode.platform.trial(skillId));
        set({ platformCatalog: catalog, platformStatus: catalog.status });
        get().pushNotice('success', 'Trial started. Install the skill to use it in the agent.');
      } catch (error) {
        set({ platformError: errorMessage(error) });
        get().pushNotice('error', errorMessage(error));
      } finally {
        set({ platformBusySkillId: null });
      }
    },

    platformCheckout: async (skillId) => {
      set({ platformBusySkillId: skillId, platformError: null });
      try {
        const checkout = await call(window.mayacode.platform.checkout(skillId));
        get().pushNotice('info', `Checkout opened in your browser for ${checkout.skillName}. Return here after payment.`);
      } catch (error) {
        set({ platformError: errorMessage(error) });
        get().pushNotice('error', errorMessage(error));
      } finally {
        set({ platformBusySkillId: null });
      }
    },

    platformInstall: async (skillId) => {
      set({ platformBusySkillId: skillId, platformError: null });
      try {
        const result = await call(window.mayacode.platform.install(skillId));
        await refreshCatalog();
        await refreshAgenticwayStatus(set);
        get().pushNotice('success', `${result.installed.name} ${result.installed.version} installed`);
      } catch (error) {
        set({ platformError: errorMessage(error) });
        get().pushNotice('error', errorMessage(error));
      } finally {
        set({ platformBusySkillId: null });
      }
    },

    platformUninstall: async (skillId) => {
      set({ platformBusySkillId: skillId, platformError: null });
      try {
        await call(window.mayacode.platform.uninstall(skillId));
        await refreshCatalog();
        await refreshAgenticwayStatus(set);
        get().pushNotice('info', 'Premium skill removed from Mayacode');
      } catch (error) {
        set({ platformError: errorMessage(error) });
        get().pushNotice('error', errorMessage(error));
      } finally {
        set({ platformBusySkillId: null });
      }
    },

    platformSync: () => {
      if (syncInFlight) {
        return syncInFlight;
      }
      const initialLoad = !get().platformStatus;
      if (initialLoad) {
        set({ platformLoading: true });
      }
      syncInFlight = (async () => {
        try {
          const result = await call(window.mayacode.platform.sync());
          set({
            platformStatus: result.status,
            platformError: result.error ?? null,
          });
          if (result.removed.length > 0) {
            await refreshAgenticwayStatus(set);
            get().pushNotice('info', 'Expired premium skills were removed');
          }
          if (result.status.signedIn) {
            await refreshCatalog();
          }
          if (result.error) {
            set({ platformError: result.error });
          }
        } catch (error) {
          set({ platformError: errorMessage(error) });
        } finally {
          if (initialLoad) {
            set({ platformLoading: false });
          }
          syncInFlight = null;
        }
      })();
      return syncInFlight;
    },
  };
}
