import { createHash, randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { strToU8, zipSync } from 'fflate';

type AccessMode = 'paid' | 'none' | 'trial';

export type FakePlatform = {
  baseUrl: string;
  close: () => Promise<void>;
  setAccess: (mode: AccessMode) => void;
  installs: Array<{ skillId: string; version: string; deviceId: string }>;
};

const SKILL_ID = 'skl_e2e_premium';
const FLAGSHIP_ID = 'skl_verification';
const WORKSPACE_ID = 'skl_workspace';

export async function startFakePlatform(): Promise<FakePlatform> {
  let mode: AccessMode = 'paid';
  const installs: Array<{ skillId: string; version: string; deviceId: string }> = [];
  const zip = Buffer.from(
    zipSync({
      'premium-skill/SKILL.md': strToU8('---\nname: E2E Premium\ndescription: End to end premium skill.\n---\n\n# E2E Premium\n\nUse this during platform tests.\n'),
      'premium-skill/references/guide.md': strToU8('Reference content.\n'),
    }),
  );
  const sha256 = createHash('sha256').update(zip).digest('hex');
  const token = `fake-app-token-${randomUUID()}`;
  const account = {
    uid: '22222222-2222-4222-8222-222222222222',
    email: 'buyer@example.com',
    displayName: 'E2E Buyer',
    photoUrl: '',
  };

  function access() {
    const endsAt = new Date(Date.now() + (mode === 'trial' ? 7 : 30) * 24 * 60 * 60 * 1000).toISOString();
    if (mode === 'none') {
      return {
        skillId: SKILL_ID,
        active: false,
        source: 'none',
        trialAvailable: true,
        trialDays: 7,
      };
    }
    return {
      skillId: SKILL_ID,
      active: true,
      source: mode,
      endsAt,
      ...(mode === 'trial' ? { trialEndsAt: endsAt } : { paidEndsAt: endsAt }),
      trialAvailable: false,
      trialDays: 7,
    };
  }

  function catalog() {
    return {
      skills: [
        {
          id: SKILL_ID,
          slug: 'e2e-premium',
          name: 'E2E Premium',
          kind: 'skill',
          summary: 'Premium skill for the app platform suite.',
          description: 'A fixture skill used by Playwright.',
          priceIdr: 49000,
          trialDays: 7,
          version: '1.0.0',
          access: access(),
        },
        {
          id: FLAGSHIP_ID,
          slug: 'verification-evidence-packages',
          name: 'Verification Evidence Packages',
          kind: 'skill',
          summary: 'Locked flagship skill.',
          description: 'Flagship verification fixture.',
          priceIdr: 499000,
          trialDays: 0,
          version: '1.0.0',
          access: {
            skillId: FLAGSHIP_ID,
            active: false,
            source: 'none',
            trialAvailable: false,
            trialDays: 0,
          },
        },
      ],
      features: [
        {
          id: WORKSPACE_ID,
          slug: 'document-media-workspace',
          name: 'Document and Media Workspace',
          kind: 'feature',
          summary: 'Paid viewers and attachment staging.',
          description: 'Workspace fixture for viewer tests.',
          priceIdr: 99000,
          trialDays: 7,
          version: '1.0.0',
          access: {
            skillId: WORKSPACE_ID,
            active: true,
            source: 'paid',
            endsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
            trialAvailable: false,
            trialDays: 7,
          },
        },
      ],
    };
  }

  function entitlements() {
    if (mode === 'none') {
      return { entitlements: [] };
    }
    return {
      entitlements: [
        {
          skillId: SKILL_ID,
          skillName: 'E2E Premium',
          version: '1.0.0',
          kind: mode,
          startsAt: new Date(Date.now() - 1000).toISOString(),
          endsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          active: true,
        },
      ],
    };
  }

  const server: Server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    const chunks: Buffer[] = [];
    request.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
    request.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8');
      const send = (status: number, payload: unknown): void => {
        response.writeHead(status, { 'content-type': 'application/json' });
        response.end(JSON.stringify(payload));
      };
      if (request.method === 'POST' && url.pathname === '/api/app/auth/exchange') {
        send(200, { token, expiresAt: new Date(Date.now() + 86_400_000).toISOString(), user: account });
        return;
      }
      if (request.method === 'GET' && url.pathname === '/api/app/me') {
        send(200, account);
        return;
      }
      if (request.method === 'GET' && url.pathname === '/api/app/catalog') {
        send(200, catalog());
        return;
      }
      if (request.method === 'GET' && url.pathname === '/api/public/skills') {
        const current = catalog();
        send(200, {
          skills: current.skills.map(({ access: _access, ...skill }) => skill),
          features: current.features.map(({ access: _access, ...feature }) => feature),
        });
        return;
      }
      if (request.method === 'POST' && url.pathname === `/api/app/skills/${SKILL_ID}/trial`) {
        mode = 'trial';
        send(200, access());
        return;
      }
      if (request.method === 'POST' && url.pathname === `/api/app/skills/${SKILL_ID}/checkout`) {
        send(201, {
          order: {
            id: 'ord-e2e',
            skillName: 'E2E Premium',
            amountIdr: 49000,
            provider: 'manual',
            paymentUrl: 'https://platform.example.com/checkout/ord-e2e',
          },
        });
        return;
      }
      if (request.method === 'GET' && url.pathname === `/api/app/skills/${SKILL_ID}/download`) {
        if (mode === 'none') {
          send(403, { error: 'no_access', message: 'Active access is required.' });
          return;
        }
        response.writeHead(200, {
          'content-type': 'application/zip',
          'x-skill-sha256': sha256,
          'x-skill-version': '1.0.0',
          'x-skill-bytes': String(zip.length),
          'content-length': String(zip.length),
        });
        response.end(zip);
        return;
      }
      if (request.method === 'POST' && url.pathname === `/api/app/skills/${SKILL_ID}/install`) {
        const parsed = JSON.parse(body || '{}') as { deviceId?: string; version?: string };
        installs.push({ skillId: SKILL_ID, version: parsed.version ?? '', deviceId: parsed.deviceId ?? '' });
        response.writeHead(204);
        response.end();
        return;
      }
      if (request.method === 'GET' && url.pathname === '/api/app/entitlements') {
        send(200, entitlements());
        return;
      }
      send(404, { error: 'not_found', message: `Unhandled ${request.method} ${url.pathname}` });
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Fake platform failed to bind');
  }
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
    setAccess: (next) => {
      mode = next;
    },
    installs,
  };
}
