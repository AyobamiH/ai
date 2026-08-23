import { convertReadableStreamToArray } from '@ai-sdk/provider-utils/test';
import { createTestServer } from '@ai-sdk/test-server/with-vitest';
import { describe, expect, it } from 'vitest';
import { GatewayLanguageModel } from './gateway-language-model';

const TEST_PROMPT = [
  {
    role: 'user' as const,
    content: [{ type: 'text' as const, text: 'Hello' }],
  },
];

const createTestModel = () =>
  new GatewayLanguageModel('google/gemini-3.6-flash', {
    provider: 'gateway',
    baseURL: 'https://api.test.com',
    headers: () => ({ Authorization: 'Bearer test-token' }),
    fetch: globalThis.fetch,
    o11yHeaders: {},
  });

describe('GatewayLanguageModel response model id', () => {
  const server = createTestServer({
    'https://api.test.com/language-model': {},
  });

  it('prefers the routed model id response header over stale stream metadata', async () => {
    server.urls['https://api.test.com/language-model'].response = {
      type: 'stream-chunks',
      headers: {
        'x-model-id': 'google/gemini-3.6-flash',
      },
      chunks: [
        `data: ${JSON.stringify({
          type: 'response-metadata',
          modelId: 'gemini-3-flash-preview',
        })}\n\n`,
      ],
    };

    const { stream } = await createTestModel().doStream({
      prompt: TEST_PROMPT,
      includeRawChunks: false,
    });

    expect(await convertReadableStreamToArray(stream)).toEqual([
      {
        type: 'response-metadata',
        modelId: 'google/gemini-3.6-flash',
      },
    ]);
  });

  it('preserves stream metadata when the routed model id header is absent', async () => {
    server.urls['https://api.test.com/language-model'].response = {
      type: 'stream-chunks',
      chunks: [
        `data: ${JSON.stringify({
          type: 'response-metadata',
          modelId: 'provider-model-id',
        })}\n\n`,
      ],
    };

    const { stream } = await createTestModel().doStream({
      prompt: TEST_PROMPT,
      includeRawChunks: false,
    });

    expect(await convertReadableStreamToArray(stream)).toEqual([
      {
        type: 'response-metadata',
        modelId: 'provider-model-id',
      },
    ]);
  });
});
