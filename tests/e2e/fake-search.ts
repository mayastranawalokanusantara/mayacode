import { createServer, type Server } from 'node:http';

export type FakeSearchRequest = {
  pathname: string;
  query: string;
  purpose: string;
  domainType: string;
  includeDomains: string;
  apiKey: string;
};

export type FakeSearch = {
  baseUrl: string;
  close: () => Promise<void>;
  requests: FakeSearchRequest[];
};

export async function startFakeSearch(): Promise<FakeSearch> {
  const requests: FakeSearchRequest[] = [];
  const server: Server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    const send = (status: number, payload: unknown): void => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(payload));
    };
    if (request.method !== 'GET' || url.pathname !== '/custom/search') {
      send(404, { error: { code: 'NOT_FOUND', message: 'Not found' } });
      return;
    }
    const apiKey = String(request.headers['x-api-key'] ?? '');
    if (apiKey !== 'sk-e2e-search-key') {
      send(401, { error: { code: 'INVALID_API_KEY', message: 'Invalid API key' } });
      return;
    }
    const query = url.searchParams.get('query') ?? '';
    requests.push({
      pathname: url.pathname,
      query,
      purpose: url.searchParams.get('purpose') ?? '',
      domainType: url.searchParams.get('domain_type') ?? '',
      includeDomains: url.searchParams.get('include_domains') ?? '',
      apiKey,
    });
    send(200, {
      query,
      results: [
        {
          position: 1,
          site_name: 'docs.tinyfish.ai',
          title: 'TinySearch API Reference',
          snippet: 'Search the web and get structured results with titles, snippets, and URLs.',
          url: 'https://docs.tinyfish.ai/tinysearch/api/search',
        },
        {
          position: 2,
          site_name: 'github.com',
          title: 'tinyfish-ai examples',
          snippet: 'Example integrations using TinyFish search.',
          url: 'https://github.com/tinyfish-ai/examples',
        },
      ],
      total_results: 2,
      page: 0,
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Fake search server failed to bind');
  }
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
    requests,
  };
}
