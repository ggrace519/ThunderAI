// A structured (schema-constrained, non-streaming) reply goes through the same turn as a
// stream in every worker: one token, and the idle timeout and Stop cover its body.
import { describe, it, expect, vi, afterEach } from 'vitest';

const SCHEMA = { name: 'email_tags', schema: { type: 'object', properties: { tags: { type: 'array', items: { type: 'string' } } }, required: ['tags'], additionalProperties: false } };
const JSON_TEXT = '{"tags":["a"]}';
const WORKERS = {
  anthropic: { content: [{ type: 'text', text: JSON_TEXT }] },
  google_gemini: { candidates: [{ content: { parts: [{ text: JSON_TEXT }] } }] },
  ollama: { message: { content: JSON_TEXT } },
  openai_comp: { choices: [{ message: { content: JSON_TEXT } }] },
  openai_responses: { output: [{ type: 'message', content: [{ type: 'output_text', text: JSON_TEXT }] }] },
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

/** Load a worker, answer its request with `bodyFor(signal)`, and send it one message. */
async function start(name, bodyFor, init = {}) {
  const posted = [];
  vi.stubGlobal('self', globalThis);
  vi.stubGlobal('postMessage', (m) => posted.push(m));
  vi.stubGlobal('fetch', vi.fn(async (_url, options) => new Response(bodyFor(options?.signal), { status: 200, headers: { 'Content-Type': 'application/json' } })));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await import(`../js/workers/model-worker-${name}.js`);
  const host = 'http://127.0.0.1:1';
  globalThis.onmessage({ data: {
    type: 'init', do_debug: false, i18nStrings: {}, response_schema: SCHEMA, ollama_host: host, openai_comp_host: host,
    ollama_model: 'm', openai_comp_model: 'm', anthropic_model: 'claude-opus-5-5', google_gemini_model: 'gemini-x', chatgpt_model: 'gpt-x', ...init,
  } });
  globalThis.onmessage({ data: { type: 'chatMessage', message: 'hi' } });
  return posted;
}

/** A body that never ends, and fails when the request is aborted, as a real one does. */
const stalled = (signal) => new ReadableStream({
  start(controller) {
    controller.enqueue(new TextEncoder().encode('{'));
    signal?.addEventListener('abort', () => controller.error(signal.reason));
  },
});
const types = (posted) => posted.map(m => m.type);

describe.each(Object.keys(WORKERS))('structured reply: %s worker', (name) => {
  it('is posted as one token, then tokensDone', async () => {
    const posted = await start(name, () => JSON.stringify(WORKERS[name]));
    await vi.waitFor(() => expect(types(posted)).toContain('tokensDone'));
    expect(posted.filter(m => m.type === 'newToken').map(m => m.payload.token)).toEqual([JSON_TEXT]);
    expect(types(posted)).not.toContain('error');
  });

  it('a body that stalls ends with an error after the idle timeout', async () => {
    const posted = await start(name, stalled, { api_stream_idle_timeout: 1000 });
    await vi.waitFor(() => expect(types(posted)).toContain('error'), { timeout: 4000 });
    expect(types(posted)).not.toContain('newToken');
  });

  it('a slow body that keeps arriving is not a stall', async () => {
    const text = JSON.stringify(WORKERS[name]);
    const trickle = () => new ReadableStream({
      async start(controller) {
        for (let i = 0; i < 6; i++) {
          controller.enqueue(new TextEncoder().encode(' '));
          await new Promise(r => setTimeout(r, 100));
        }
        controller.enqueue(new TextEncoder().encode(text));
        controller.close();
      },
    });
    const posted = await start(name, trickle, { api_stream_idle_timeout: 300 });
    await vi.waitFor(() => expect(types(posted)).toContain('tokensDone'), { timeout: 3000 });
    expect(types(posted)).not.toContain('error');
  });

  it('Stop ends it with no error', async () => {
    const posted = await start(name, stalled);
    await vi.waitFor(() => expect(types(posted)).toContain('messageSent'));
    await new Promise(r => setTimeout(r, 50));
    globalThis.onmessage({ data: { type: 'stop' } });
    await vi.waitFor(() => expect(types(posted)).toContain('tokensDone'));
    expect(types(posted)).not.toContain('error');
  });
});

it('OpenAI-compatible: an error sent with a 200 is reported', async () => {
  const posted = await start('openai_comp', () => JSON.stringify({ error: { message: 'Provider returned error' } }));
  await vi.waitFor(() => expect(types(posted)).toContain('error'));
  expect(posted.find(m => m.type === 'error').payload).toContain('Provider returned error');
  expect(types(posted)).not.toContain('tokensDone');
});
