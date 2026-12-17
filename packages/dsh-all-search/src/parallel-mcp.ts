import type { WebSearchRequest, WebSearchResult, WebSearchSource } from '@deepseek-ai/dsh-web'

const PARALLEL_MCP_URL = 'https://mcp.parallel.ai/mcp?tools=web_search'
const USER_AGENT = 'dsh-all-search (+https://github.com/RetiredPhysicist/dsh-plugins)'
const TIMEOUT_MS = 12000
let retryAt = 0

interface ParallelPayload {
  results?: Array<{
    url?: string
    title?: string
    excerpts?: string[]
    publish_date?: string | null
  } | null>
}

interface RpcResponse {
  id?: number
  error?: unknown
  result?: {
    isError?: boolean
    structuredContent?: ParallelPayload
    content?: Array<{ type?: string; text?: string }>
  }
}

function decodeResponse(text: string): RpcResponse {
  if (text.trimStart().startsWith('{')) {
    const message: RpcResponse = JSON.parse(text)
    if (message.id === 1) return message
  } else {
    for (const event of text.replace(/\r\n?/g, '\n').split('\n\n')) {
      const data = event.split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trimStart()).join('\n')
      if (!data || data === '[DONE]') continue
      const message: RpcResponse = JSON.parse(data)
      if (message.id === 1) return message
    }
  }
  throw new Error('Parallel MCP missing response')
}

export async function searchParallel(
  request: WebSearchRequest,
  signal?: AbortSignal,
): Promise<WebSearchResult> {
  signal?.throwIfAborted()
  if (Date.now() < retryAt) throw new Error('Parallel MCP rate-limit cooldown')
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout
  const response = await fetch(PARALLEL_MCP_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'User-Agent': USER_AGENT,
    },
    credentials: 'omit',
    redirect: 'error',
    signal: requestSignal,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'web_search',
        arguments: {
          objective: 'Find reliable public sources that directly answer the search topic.',
          search_queries: [request.query],
        },
      },
    }),
  })
  if (!response.ok) {
    const retryAfter = response.headers.get('Retry-After')?.trim() ?? ''
    if (response.status === 429 || (response.status === 503 && retryAfter)) {
      const now = Date.now()
      const deadline = /^\d+$/.test(retryAfter) ? now + Number(retryAfter) * 1000 : Date.parse(retryAfter)
      // Parallel's anonymous quota is shared across plugin instances in the process.
      retryAt = Math.max(retryAt, Number.isFinite(deadline) ? deadline : now + 60000)
    }
    void response.body?.cancel().catch(() => {})
    throw new Error(`Parallel MCP HTTP ${response.status}`)
  }

  const text = await response.text()
  requestSignal.throwIfAborted()
  const rpc = decodeResponse(text)
  if (rpc.error || rpc.result?.isError) throw new Error('Parallel MCP tool error')
  const payload: ParallelPayload = rpc.result?.structuredContent ??
    JSON.parse(rpc.result?.content?.find((part) => part.type === 'text')?.text ?? '{}')
  if (!Array.isArray(payload?.results)) throw new Error('Parallel MCP invalid results')

  const sources: WebSearchSource[] = []
  for (const result of payload.results) {
    if (typeof result?.url !== 'string' || !/^https?:\/\//i.test(result.url)) continue
    const url = URL.parse(result.url)
    if (!url || url.username || url.password) continue
    sources.push({
      url: result.url,
      title: typeof result.title === 'string' ? result.title : undefined,
      snippet: Array.isArray(result.excerpts)
        ? result.excerpts.filter((excerpt) => typeof excerpt === 'string').join('\n\n').slice(0, 300)
        : undefined,
      publishedAt: typeof result.publish_date === 'string' ? result.publish_date : undefined,
    })
  }
  const limit = request.maxResults ?? 5
  return { sources: sources.slice(0, limit), truncated: sources.length > limit }
}
