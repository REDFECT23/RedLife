import { routePartykitRequest } from 'partyserver';
import { RedlifeRoom, type Env } from './room';

export { RedlifeRoom };

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Keeps the lobby's "server is up" check honest: it fails when the Worker is away.
    if (url.pathname === '/api/lan/info') {
      return json({
        device: 'redlife-cloud',
        port: url.port ? Number(url.port) : 0,
        addresses: [url.origin],
        cloud: true,
      });
    }
    if (url.pathname.startsWith('/api/lan/')) {
      return json({ error: 'В облачной игре комнаты работают через WebSocket.' }, 404);
    }

    const party = await routePartykitRequest(request, env, { prefix: 'parties' });
    if (party) return party;

    return env.ASSETS.fetch(request);
  },
};
