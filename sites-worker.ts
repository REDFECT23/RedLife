/**
 * Freebuff Sites entrypoint.
 *
 * Sites does not provide custom Durable Objects, so the partyserver-based room
 * server cannot run here. This worker serves the built game as static assets and
 * answers the room API with a clear "not available on this host" response, so
 * the lobby reports the truth instead of waiting for a socket that never opens.
 */
export default {
  async fetch(request: Request, env: { ASSETS: Fetcher }): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/lan/') || url.pathname.startsWith('/parties/')) {
      return new Response(
        JSON.stringify({
          error: 'Онлайн-рейд на этом хостинге отключён. Играйте по локальной сети или на своём сервере.',
          online: false,
        }),
        {
          status: 503,
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
        }
      );
    }

    return env.ASSETS.fetch(request);
  },
};
