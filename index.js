/**
 * unity-mcp-panel — Host half.
 *
 * Owns one "MCP for Unity" server entry (Streamable HTTP) and registers it on
 * `ctx.mcpManager`, so the model sees the tools as `mcp__<serverName>__*`.
 *
 * A profile-installed bundle resolves only Node builtins and its own declared
 * dependencies — never the packages that ship inside the DSH installation — so
 * this file imports nothing but `node:` builtins. Two consequences shape it:
 *
 *  - The configuration lives in the entry's own `config`, inserted by
 *    `cordis.patch.yml`, not in a schemastery `Config` form (that form would
 *    need schemastery's runtime class, which a bundle cannot resolve).
 *  - The panel saves through this half's small JSON route, which writes the
 *    entry config with `ctx.configEditor`. The Loader restarts this row, and
 *    `apply` registers the endpoint the panel just saved.
 */

/** Required service: the MCP manager owns the live server fleet. */
export const inject = ['mcpManager']

/** Route the browser half reads and writes this panel's configuration through. */
const PANEL_PATH = '/unity-mcp-panel'

/** Entry id this panel owns, as inserted by `cordis.patch.yml`. */
const ENTRY_ID = 'unity-mcp-panel'

/** Same grammar the MCP manager enforces on a server name. */
const SERVER_NAME_PATTERN = /^[A-Za-z0-9_-]{1,32}$/

/** Largest request body this route accepts, in bytes. */
const MAX_BODY_BYTES = 8192

/**
 * Read the one entry this panel manages, defaulting every omitted field.
 * @param {unknown} raw - the entry config as the Loader resolved it.
 * @returns {{enabled: boolean, url: string, serverName: string, startupTimeoutMs: number, toolCallTimeoutMs: number}} the entry to register.
 */
export function entryOf(raw) {
  const config = raw !== null && typeof raw === 'object' ? raw : {}
  const servers = config.servers !== null && typeof config.servers === 'object' ? config.servers : {}
  const unity = servers.unity !== null && typeof servers.unity === 'object' ? servers.unity : {}
  const startup = Number(unity.startupTimeoutMs)
  const toolCall = Number(unity.toolCallTimeoutMs)
  return {
    enabled: unity.enabled !== false,
    url: typeof unity.url === 'string' && unity.url.trim() !== '' ? unity.url.trim() : 'http://127.0.0.1:8080/mcp',
    serverName: typeof unity.serverName === 'string' && unity.serverName.trim() !== '' ? unity.serverName.trim() : 'unityMCP',
    startupTimeoutMs: Number.isFinite(startup) && startup >= 1 ? startup : 30000,
    toolCallTimeoutMs: Number.isFinite(toolCall) && toolCall >= 1 ? toolCall : 120000,
  }
}

/**
 * Validate one candidate field set from the panel.
 * @param {Record<string, unknown>} body - the decoded request body.
 * @returns {{patch: Record<string, unknown>, error?: string}} the accepted patch, or the reason it was refused.
 */
export function acceptedPatch(body) {
  const patch = {}
  if (body.url !== undefined) {
    if (typeof body.url !== 'string' || body.url.trim() === '') return { patch, error: 'The endpoint URL cannot be empty.' }
    patch.url = body.url.trim()
  }
  if (body.serverName !== undefined) {
    if (typeof body.serverName !== 'string' || !SERVER_NAME_PATTERN.test(body.serverName.trim())) {
      return { patch, error: 'A server name may contain only letters, digits, underscore, and hyphen (1–32 characters).' }
    }
    patch.serverName = body.serverName.trim()
  }
  if (body.enabled !== undefined) {
    if (typeof body.enabled !== 'boolean') return { patch, error: '"enabled" must be true or false.' }
    patch.enabled = body.enabled
  }
  for (const field of ['startupTimeoutMs', 'toolCallTimeoutMs']) {
    if (body[field] === undefined) continue
    const value = Number(body[field])
    if (!Number.isFinite(value) || value < 1) return { patch, error: `"${field}" must be a positive number of milliseconds.` }
    patch[field] = value
  }
  return { patch }
}

/**
 * Register the Unity MCP server for this plugin's lifetime and publish the
 * configuration route the browser panel uses.
 * @param {import('@deepseek-ai/cordis').Context} ctx - the Host plugin context.
 * @param {unknown} config - the entry config as the Loader resolved it.
 */
export function apply(ctx, config) {
  const entry = entryOf(config)
  if (entry.enabled) {
    // The registration lives as long as this fiber, so disabling or removing
    // the bundle withdraws the tools with it.
    ctx.mcpManager.register(entry.serverName, {
      transport: 'streamable-http',
      url: entry.url,
      headers: {},
      startupTimeoutMs: entry.startupTimeoutMs,
      toolCallTimeoutMs: entry.toolCallTimeoutMs,
    })
  }

  ctx.inject(['webServer', 'connection'], (routeCtx) => {
    /**
     * Persist one validated field set into this entry's own config.
     * @param {Record<string, unknown>} patch - fields the panel accepted.
     */
    const persist = async (patch) => {
      const editor = ctx.get('configEditor')
      if (editor === undefined) throw new Error('This profile has no configuration editor, so nothing can be saved.')
      const row = editor.entries().find(item => item.options.id === ENTRY_ID)
      if (row === undefined) throw new Error(`The plugin entry "${ENTRY_ID}" is not in this profile.`)
      await editor.edit(row, (existing) => {
        const base = existing !== null && typeof existing === 'object' ? existing : {}
        const servers = base.servers !== null && typeof base.servers === 'object' ? base.servers : {}
        const unity = servers.unity !== null && typeof servers.unity === 'object' ? servers.unity : {}
        return { ...base, servers: { ...servers, unity: { ...unity, ...patch } } }
      })
    }

    const handler = async (req, res) => {
      const send = (status, value) => {
        if (res.destroyed || res.writableEnded) return
        res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        res.end(JSON.stringify(value))
      }

      // The page must be an authenticated peer: Connection owns that fence, and
      // this route never lets an unauthorized reader see or change the config.
      let rejection
      try {
        if (!routeCtx.connection || typeof routeCtx.connection.requestRejection !== 'function') return send(503, { ok: false })
        rejection = routeCtx.connection.requestRejection(req)
      } catch {
        return send(503, { ok: false })
      }
      if (rejection !== undefined) return send(rejection === 401 ? 401 : 403, { ok: false })

      if (req.method === 'GET') {
        // The browser half cannot reach `ctx.remote.mcpManager` from a sidebar
        // slot (an action receives only `wide`), so the live row is served here.
        // `action=row` reads the manager's current list; anything else returns
        // the panel configuration.
        const url = new URL(req.url || PANEL_PATH, 'http://localhost')
        if (url.searchParams.get('action') === 'row') {
          let row = null
          try {
            const rows = typeof ctx.mcpManager.list === 'function' ? ctx.mcpManager.list() : []
            const found = (Array.isArray(rows) ? rows : []).find(item => item && item.name === entry.serverName)
            row = found ? { name: found.name, configured: found.configured, status: found.status } : null
          } catch (failure) {
            return send(500, { ok: false, error: failure instanceof Error ? failure.message : String(failure) })
          }
          return send(200, { ok: true, row, entry: entryOf(config), canSave: ctx.get('configEditor') !== undefined })
        }
        return send(200, { ok: true, config: entryOf(config), canSave: ctx.get('configEditor') !== undefined })
      }
      if (req.method !== 'POST') return send(405, { ok: false })

      const type = String(req.headers['content-type'] || '').split(';', 1)[0].trim().toLowerCase()
      if (type !== 'application/json') return send(415, { ok: false, error: 'Send application/json.' })

      let body
      try {
        let raw = ''
        for await (const chunk of req) {
          raw += chunk
          if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return send(413, { ok: false, error: 'The request body is too large.' })
        }
        body = JSON.parse(raw)
      } catch {
        return send(400, { ok: false, error: 'The request body is not valid JSON.' })
      }
      if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        return send(400, { ok: false, error: 'The request body must be an object.' })
      }

      // Management actions the browser half cannot perform itself.
      if (body.action === 'restart') {
        try {
          await ctx.mcpManager.restart(entry.serverName)
        } catch (failure) {
          return send(409, { ok: false, error: failure instanceof Error ? failure.message : String(failure) })
        }
        return send(200, { ok: true })
      }
      if (body.action === 'probe') {
        try {
          const outcome = await ctx.mcpManager.probe(entry.serverName)
          return send(200, { ok: true, probe: outcome })
        } catch (failure) {
          return send(409, { ok: false, error: failure instanceof Error ? failure.message : String(failure) })
        }
      }

      const { patch, error } = acceptedPatch(body)
      if (error !== undefined) return send(400, { ok: false, error })
      if (Object.keys(patch).length === 0) return send(400, { ok: false, error: 'Nothing to save.' })

      try {
        await persist(patch)
      } catch (failure) {
        return send(409, { ok: false, error: failure instanceof Error ? failure.message : String(failure) })
      }
      return send(200, { ok: true, config: { ...entryOf(config), ...patch } })
    }

    routeCtx.effect(() => routeCtx.webServer.register({ kind: 'exact', path: PANEL_PATH, handler }), 'unity-mcp-panel: configuration route')
  })
}
