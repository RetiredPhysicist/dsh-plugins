// Cordis runtime smoke test: registers the AnySearch provider into ctx.web.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { Context } from '@deepseek-ai/cordis'
import {
  apply as applySearch,
  Config,
  DEEPSEEK_SEARCH_URL,
  FIRECRAWL_SEARCH_URL,
  TINYFISH_SEARCH_URL,
} from '../src/index.ts'

const SAMPLE =
  '### 1. Example Domain\n- **URL**: https://example.com\nThis domain is for use in documentation examples.\n'

const FIRECRAWL_SAMPLE = {
  data: [{ title: 'Firecrawl', url: 'https://www.firecrawl.dev/', description: 'web data API' }],
}

function makeCtx() {
  const ctx = new Context()
  const registered = []
  const fetchRegistered = []
  ctx.provide('web', {
    registerSearchProvider(p) {
      registered.push(p)
    },
    registerFetchProvider(p) {
      fetchRegistered.push(p)
    },
  })
  return { ctx, registered, fetchRegistered }
}

function mockFetch(handler) {
  const orig = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return handler(url, init)
  }
  return {
    calls,
    restore() {
      globalThis.fetch = orig
    },
  }
}

describe('dsh-search smoke', () => {
  it('registers the anysearch provider', () => {
    const { ctx, registered } = makeCtx()
    applySearch(ctx, { api_key: 'test-key' })
    assert.equal(registered.length, 1)
    assert.equal(registered[0].id, 'anysearch')
    assert.equal(registered[0].available(), true)
  })

  it('stays available without an AnySearch key (Firecrawl keyless)', () => {
    const { ctx, registered } = makeCtx()
    applySearch(ctx, {})
    assert.equal(registered.length, 1)
    assert.equal(registered[0].id, 'anysearch')
    assert.equal(registered[0].available(), true)
  })
})

describe('wrapper routing', () => {
  it('news query with a TinyFish key → TinyFish domain_type=news', async () => {
    const { ctx, registered } = makeCtx()
    applySearch(ctx, { api_key: 'anysearch-test-not-real', tinyfish_api_key: 'tf-test-not-real' })
    const mock = mockFetch(async (url) => {
      if (String(url).includes('tinyfish')) {
        return new Response(
          JSON.stringify({ results: [{ title: 'N', url: 'https://n.com', snippet: 's', date: '3 hours ago' }] }),
          { status: 200 },
        )
      }
      return new Response(JSON.stringify({ result: { content: [{ text: SAMPLE }] } }), { status: 200 })
    })
    try {
      const r = await registered[0].search({ query: 'latest ai agents news' })
      assert.equal(mock.calls.length, 1)
      assert.match(mock.calls[0].url, /api\.search\.tinyfish\.ai/)
      assert.match(mock.calls[0].url, /domain_type=news/)
      assert.equal(r.sources[0].title, 'N')
    } finally {
      mock.restore()
    }
  })

  it('academic query with a TinyFish key → domain_type=research_paper', async () => {
    const { ctx, registered } = makeCtx()
    applySearch(ctx, { tinyfish_api_key: 'tf-test-not-real' })
    const mock = mockFetch(async () =>
      new Response(JSON.stringify({ results: [{ title: 'P', url: 'https://p.com', snippet: 's' }] }), {
        status: 200,
      }),
    )
    try {
      await registered[0].search({ query: 'arxiv paper on retrieval augmented generation' })
      assert.match(mock.calls[0].url, /domain_type=research_paper/)
    } finally {
      mock.restore()
    }
  })

  it('TinyFish key without AnySearch key → general query uses TinyFish', async () => {
    const { ctx, registered } = makeCtx()
    applySearch(ctx, { tinyfish_api_key: 'tf-test-not-real' })
    assert.equal(registered[0].available(), true)
    const mock = mockFetch(async () =>
      new Response(JSON.stringify({ results: [{ title: 'T', url: 'https://t.com', snippet: 's' }] }), {
        status: 200,
      }),
    )
    try {
      const r = await registered[0].search({ query: 'best coffee in shenzhen' })
      assert.match(mock.calls[0].url, /api\.search\.tinyfish\.ai/)
      assert.equal(r.sources[0].title, 'T')
    } finally {
      mock.restore()
    }
  })

  it('falls back to Firecrawl when TinyFish returns nothing', async () => {
    const { ctx, registered } = makeCtx()
    applySearch(ctx, { tinyfish_api_key: 'tf-test-not-real' })
    const mock = mockFetch(async (url) => {
      if (String(url).includes('tinyfish')) {
        return new Response(JSON.stringify({ results: [] }), { status: 200 })
      }
      return new Response(JSON.stringify(FIRECRAWL_SAMPLE), { status: 200 })
    })
    try {
      const r = await registered[0].search({ query: 'best coffee in shenzhen' })
      assert.equal(mock.calls.length, 2)
      assert.equal(r.sources[0].title, 'Firecrawl')
    } finally {
      mock.restore()
    }
  })

  it('does not register a fetch provider unless tinyfish_fetch is set', () => {
    const { ctx, fetchRegistered } = makeCtx()
    applySearch(ctx, { tinyfish_api_key: 'tf-test-not-real' })
    assert.equal(fetchRegistered.length, 0)
  })

  it('registers the TinyFish fetch provider when tinyfish_fetch is set', () => {
    const { ctx, fetchRegistered } = makeCtx()
    applySearch(ctx, { tinyfish_api_key: 'tf-test-not-real', tinyfish_fetch: true })
    assert.equal(fetchRegistered.length, 1)
    assert.equal(fetchRegistered[0].id, 'tinyfish')
    assert.equal(fetchRegistered[0].available(), true)
  })

  it('no AnySearch key → Firecrawl /v1/search with no Authorization', async () => {
    const { ctx, registered } = makeCtx()
    applySearch(ctx, {})
    const mock = mockFetch(
      async () => new Response(JSON.stringify(FIRECRAWL_SAMPLE), { status: 200 }),
    )
    try {
      const r = await registered[0].search({ query: 'best coffee in shenzhen' })
      assert.equal(mock.calls.length, 1)
      assert.equal(mock.calls[0].url, FIRECRAWL_SEARCH_URL)
      assert.equal(mock.calls[0].init.method, 'POST')
      const headers = mock.calls[0].init.headers
      assert.equal(headers.Authorization, undefined)
      assert.ok(!Object.keys(headers).some((k) => k.toLowerCase() === 'authorization'))
      assert.equal(r.sources.length, 1)
      assert.equal(r.sources[0].url, 'https://www.firecrawl.dev/')
    } finally {
      mock.restore()
    }
  })

  it('firecrawl_api_key without AnySearch key → Bearer on Firecrawl', async () => {
    const { ctx, registered } = makeCtx()
    applySearch(ctx, { firecrawl_api_key: 'fc-test-not-real' })
    const mock = mockFetch(
      async () => new Response(JSON.stringify(FIRECRAWL_SAMPLE), { status: 200 }),
    )
    try {
      await registered[0].search({ query: 'best coffee in shenzhen' })
      assert.equal(mock.calls.length, 1)
      assert.equal(mock.calls[0].url, FIRECRAWL_SEARCH_URL)
      assert.equal(mock.calls[0].init.headers.Authorization, 'Bearer fc-test-not-real')
    } finally {
      mock.restore()
    }
  })

  it('with AnySearch key, a normal query hits the AnySearch gateway not Firecrawl', async () => {
    const { ctx, registered } = makeCtx()
    applySearch(ctx, { api_key: 'anysearch-test-not-real', firecrawl_api_key: 'fc-test-not-real' })
    const mock = mockFetch(async (url) => {
      const u = String(url)
      if (u.includes('firecrawl')) {
        return new Response(JSON.stringify(FIRECRAWL_SAMPLE), { status: 200 })
      }
      return new Response(JSON.stringify({ result: { content: [{ text: SAMPLE }] } }), { status: 200 })
    })
    try {
      const r = await registered[0].search({ query: 'best coffee in shenzhen' })
      assert.equal(mock.calls.length, 1)
      assert.match(mock.calls[0].url, /anysearch\.com/)
      assert.ok(!mock.calls[0].url.includes('firecrawl'))
      assert.equal(mock.calls[0].init.headers.Authorization, 'Bearer anysearch-test-not-real')
      assert.equal(r.sources[0].title, 'Example Domain')
    } finally {
      mock.restore()
    }
  })
})

describe('deepseek wrapper routing', () => {
  it('general query with deepseek_api_key → DeepSeek before AnySearch', async () => {
    const { ctx, registered } = makeCtx()
    applySearch(ctx, { api_key: 'anysearch-test-not-real', deepseek_api_key: 'sk-test' })
    const mock = mockFetch(async (url) => {
      if (String(url).includes('deepseek.com')) {
        return new Response(
          JSON.stringify({ results: [{ title: 'DS', url: 'https://ds.com', summary: 's' }] }),
          { status: 200 },
        )
      }
      return new Response(JSON.stringify({ result: { content: [{ text: SAMPLE }] } }), { status: 200 })
    })
    try {
      const r = await registered[0].search({ query: 'best coffee in shenzhen' })
      assert.equal(mock.calls.length, 1)
      assert.match(mock.calls[0].url, /api\.deepseek\.com\/v1\/tools\/search/)
      assert.equal(r.sources[0].title, 'DS')
    } finally {
      mock.restore()
    }
  })

  it('registers DeepSeek fetch when deepseek_fetch is set', () => {
    const { ctx, fetchRegistered } = makeCtx()
    applySearch(ctx, { deepseek_api_key: 'sk-test', deepseek_fetch: true })
    assert.equal(fetchRegistered.length, 1)
    assert.equal(fetchRegistered[0].id, 'deepseek')
  })

  it('does not register DeepSeek fetch by default', () => {
    const { ctx, fetchRegistered } = makeCtx()
    applySearch(ctx, { deepseek_api_key: 'sk-test' })
    assert.equal(fetchRegistered.length, 0)
  })
})

describe('optional Parallel search fallback', () => {
  const query = 'python asyncio task cancellation'
  const enabled = { parallel_search_fallback: true }
  const parallel = 'https://mcp.parallel.ai/mcp?tools=web_search'
  const anysearch = 'https://api.anysearch.com/mcp'
  const tinyfish = `${TINYFISH_SEARCH_URL}?query=arxiv+paper&domain_type=research_paper`
  const pages = [
    { url: 'https://example.com/first', title: 'First', excerpts: ['one', 'two'], publish_date: '2026-01-01' },
    { url: 'https://example.com/second', title: 'Second' },
    { url: 'javascript:invalid' },
    { url: 'https://' },
    { url: 'https://user:password@example.com' },
    null,
  ]
  const payload = { results: pages }
  const rpc = { jsonrpc: '2.0', id: 1, result: { structuredContent: payload } }
  const empty = () => Response.json({ data: [] })

  function setup(t, config, handler) {
    const { ctx, registered, fetchRegistered } = makeCtx()
    applySearch(ctx, Config(config))
    const fetch = mockFetch(handler)
    t.after(fetch.restore)
    assert.equal(registered.length, 1)
    assert.equal(fetchRegistered.length, 0)
    return {
      provider: registered[0],
      urls: () => fetch.calls.map(({ url }) => url),
    }
  }

  for (const [name, config, request, response, expected] of [
    ['off by default', {}, { query }, empty, [FIRECRAWL_SEARCH_URL]],
    ['explicitly off', { parallel_search_fallback: false }, { query }, empty, [FIRECRAWL_SEARCH_URL]],
    ['a missing results field', enabled, { query }, () => Response.json({}), [FIRECRAWL_SEARCH_URL]],
    ['an application error', enabled, { query }, () => Response.json({ success: false, data: [] }), [FIRECRAWL_SEARCH_URL]],
    ['a denial in a successful HTTP response', enabled, { query }, () => Response.json({ error: 'Forbidden', data: [] }), [FIRECRAWL_SEARCH_URL]],
    ['successful Firecrawl', enabled, { query }, () => Response.json(FIRECRAWL_SAMPLE), [FIRECRAWL_SEARCH_URL]],
    ['keyed Firecrawl', { ...enabled, firecrawl_api_key: 'test' }, { query }, empty, [FIRECRAWL_SEARCH_URL]],
    ['configured AnySearch', { ...enabled, api_key: 'test' }, { query }, empty, [anysearch]],
    ['developer intent', enabled, { query: 'github repo' }, empty, [FIRECRAWL_SEARCH_URL]],
    ['news intent', enabled, { query: 'latest news' }, empty, [FIRECRAWL_SEARCH_URL]],
    ['academic intent', { ...enabled, tinyfish_api_key: 'test' }, { query: 'arxiv paper' }, empty, [tinyfish, FIRECRAWL_SEARCH_URL]],
    ['zero result limit', enabled, { query, maxResults: 0 }, empty, [FIRECRAWL_SEARCH_URL]],
  ]) {
    it(`sends no Parallel requests for ${name}`, async (t) => {
      const { provider, urls } = setup(t, config, response)
      await provider.search(request)
      assert.deepEqual(urls(), expected)
    })
  }

  it('keeps malformed Firecrawl results local', async (t) => {
    const { provider, urls } = setup(t, enabled, () => Response.json({ data: [null] }))
    await assert.rejects(provider.search({ query }), TypeError)
    assert.deepEqual(urls(), [FIRECRAWL_SEARCH_URL])
  })

  it('stops after a successful DeepSeek search with recovery enabled', async (t) => {
    const { provider, urls } = setup(t, { ...enabled, deepseek_api_key: 'test' }, () =>
      Response.json({ results: [{ title: 'DS', url: 'https://example.com' }] }),
    )
    assert.equal((await provider.search({ query })).sources[0].title, 'DS')
    assert.deepEqual(urls(), [DEEPSEEK_SEARCH_URL])
  })

  it('keeps the Developer Index ahead of AnySearch and TinyFish', async (t) => {
    const config = { ...enabled, api_key: 'fixture', firecrawl_api_key: 'fixture', tinyfish_api_key: 'fixture' }
    const { provider, urls } = setup(t, config, () =>
      Response.json({ data: [{ title: 'Repo', url: 'https://example.com/repo' }] }),
    )
    assert.equal((await provider.search({ query: 'github repo' })).sources[0].title, 'Repo')
    assert.deepEqual(urls(), ['https://api.firecrawl.dev/v2/search/developer'])
  })

  it('uses one anonymous, attributed request after Firecrawl returns no results', async (t) => {
    const key = process.env.PARALLEL_API_KEY
    process.env.PARALLEL_API_KEY = 'fixture-secret'
    t.after(() => {
      if (key === undefined) delete process.env.PARALLEL_API_KEY
      else process.env.PARALLEL_API_KEY = key
    })
    const { provider, urls } = setup(t, enabled, (url, init) => {
      if (url === FIRECRAWL_SEARCH_URL) {
        assert.deepEqual(init.headers, { 'Content-Type': 'application/json' })
        return empty()
      }
      assert.deepEqual(init.headers, {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'User-Agent': 'dsh-all-search (+https://github.com/RetiredPhysicist/dsh-plugins)',
      })
      assert.equal(init.credentials, 'omit')
      assert.equal(init.redirect, 'error')
      assert.deepEqual(JSON.parse(init.body), {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'web_search',
          arguments: {
            objective: 'Find reliable public sources that directly answer the search topic.',
            search_queries: [query],
          },
        },
      })
      return Response.json(rpc)
    })
    assert.deepEqual(await provider.search({ query, maxResults: 1 }), {
      sources: [{ url: pages[0].url, title: 'First', snippet: 'one\n\ntwo', publishedAt: '2026-01-01' }],
      truncated: true,
    })
    assert.deepEqual(urls(), [FIRECRAWL_SEARCH_URL, parallel])
  })

  for (const status of [402, 429, 503]) {
    it(`recovers a Firecrawl ${status} without retrying it`, async (t) => {
      const { provider, urls } = setup(t, enabled, (url) =>
        url === FIRECRAWL_SEARCH_URL
          ? new Response(null, { status, headers: { 'Retry-After': '600' } })
          : Response.json(rpc),
      )
      assert.equal((await provider.search({ query })).sources.length, 2)
      assert.deepEqual(urls(), [FIRECRAWL_SEARCH_URL, parallel])
    })
  }

  for (const status of [400, 401, 403, 451]) {
    it(`preserves a Firecrawl ${status} without calling Parallel`, async (t) => {
      const { provider, urls } = setup(t, enabled, () => new Response(null, { status }))
      await assert.rejects(provider.search({ query }), { message: `Firecrawl HTTP ${status}` })
      assert.deepEqual(urls(), [FIRECRAWL_SEARCH_URL])
    })
  }

  it('recovers a Firecrawl connection failure and accepts multiline SSE with notifications', async (t) => {
    const { provider, urls } = setup(t, enabled, (url) => {
      if (url === FIRECRAWL_SEARCH_URL) throw new TypeError('fetch failed')
      const result = { content: [{ type: 'text', text: JSON.stringify(payload) }] }
      const sse = 'data: {"method":"notifications/progress"}\r\n\r\n' +
        `data: {"jsonrpc":"2.0","id":1,\r\ndata: "result":${JSON.stringify(result)}}\r\n\r\n`
      return new Response(sse, { headers: { 'Content-Type': 'text/event-stream' } })
    })
    assert.equal((await provider.search({ query })).sources.length, 2)
    assert.deepEqual(urls(), [FIRECRAWL_SEARCH_URL, parallel])
  })

  it('leaves the original empty result when the MCP tool fails', async (t) => {
    const { provider, urls } = setup(t, enabled, (url) =>
      url === FIRECRAWL_SEARCH_URL ? empty() : Response.json({ id: 1, result: { isError: true } }),
    )
    assert.deepEqual(await provider.search({ query }), { sources: [], truncated: false })
    assert.deepEqual(urls(), [FIRECRAWL_SEARCH_URL, parallel])
  })

  it('makes no requests for a cancelled search', async (t) => {
    const { provider, urls } = setup(t, enabled, empty)
    await assert.rejects(provider.search({ query }, AbortSignal.abort()), { name: 'AbortError' })
    assert.deepEqual(urls(), [])
  })

  for (const terminal of [false, true]) {
    it(`makes no further requests when cancelled during ${terminal ? 'Firecrawl' : 'DeepSeek'}`, async (t) => {
      const controller = new AbortController()
      const config = terminal ? enabled : { ...enabled, deepseek_api_key: 'test' }
      const { provider, urls } = setup(t, config, () => {
        controller.abort()
        return empty()
      })
      await assert.rejects(provider.search({ query }, controller.signal), { name: 'AbortError' })
      assert.deepEqual(urls(), [terminal ? FIRECRAWL_SEARCH_URL : DEEPSEEK_SEARCH_URL])
    })
  }

  it('cancels the Parallel body read through the caller signal', async (t) => {
    const controller = new AbortController()
    const { provider, urls } = setup(t, enabled, (url, init) => {
      if (url === FIRECRAWL_SEARCH_URL) return empty()
      return {
        ok: true,
        text: async () => {
          controller.abort(new Error('caller stopped'))
          init.signal.throwIfAborted()
        },
      }
    })
    await assert.rejects(provider.search({ query }, controller.signal), /caller stopped/)
    assert.deepEqual(urls(), [FIRECRAWL_SEARCH_URL, parallel])
  })

  it('bounds stalled MCP bodies and preserves the primary error on timeout', async (t) => {
    const deadline = new AbortController()
    t.mock.method(AbortSignal, 'timeout', (ms) => {
      assert.equal(ms, 12000)
      return deadline.signal
    })
    const { provider, urls } = setup(t, enabled, (url, init) => {
      if (url === FIRECRAWL_SEARCH_URL) return new Response(null, { status: 503 })
      return {
        ok: true,
        text: async () => {
          deadline.abort(new DOMException('timed out', 'TimeoutError'))
          init.signal.throwIfAborted()
          return JSON.stringify(rpc)
        },
      }
    })
    await assert.rejects(provider.search({ query }, new AbortController().signal), /Firecrawl HTTP 503/)
    assert.deepEqual(urls(), [FIRECRAWL_SEARCH_URL, parallel])
  })

  it('honors Retry-After in seconds and HTTP-date format with no retries or credentials', async (t) => {
    let now = Date.UTC(2026, 0, 1)
    t.mock.method(Date, 'now', () => now)
    const { provider, urls } = setup(t, enabled, (url) => {
      if (url === FIRECRAWL_SEARCH_URL) return empty()
      const retryAfter = urls().length === 2 ? '600' : new Date(now + 10000).toUTCString()
      return new Response(null, { status: 429, headers: { 'Retry-After': retryAfter } })
    })
    await provider.search({ query })
    now += 300000
    await provider.search({ query })
    now += 300000
    await provider.search({ query })
    now += 9000
    await provider.search({ query })
    assert.deepEqual(urls(), [FIRECRAWL_SEARCH_URL, parallel, FIRECRAWL_SEARCH_URL,
      FIRECRAWL_SEARCH_URL, parallel, FIRECRAWL_SEARCH_URL])
  })
})
