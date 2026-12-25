// test/fake-claude.ts
import { createServer } from 'http';
import type { AddressInfo } from 'net';

export interface FakeAnswer {
  status?: number;
  // Qué dice si el estado es un error
  problem?: string;
  // Lo que "leyó" de la foto, o un texto cualquiera
  reading?: object | string;
  stopReason?: string;
}

interface SentRequest {
  model: string;
  messages: { content: { type: string; source?: { media_type: string } }[] }[];
}

// La API de Claude de mentira: contesta lo que se le diga, sin gastar un peso
export async function startFakeClaude(port = 0) {
  const requests: SentRequest[] = [];
  let next: FakeAnswer = {};
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      if (request.method !== 'POST') return response.writeHead(404).end();
      requests.push(
        JSON.parse(Buffer.concat(chunks).toString()) as SentRequest,
      );
      const {
        status = 200,
        problem = 'No',
        reading = {},
        stopReason = 'end_turn',
      } = next;
      response.writeHead(status, { 'Content-Type': 'application/json' });
      response.end(
        JSON.stringify(
          status === 200
            ? {
                id: 'msg_1',
                type: 'message',
                role: 'assistant',
                model: 'de-mentira',
                stop_reason: stopReason,
                usage: { input_tokens: 1, output_tokens: 1 },
                content: [
                  {
                    type: 'text',
                    text:
                      typeof reading === 'string'
                        ? reading
                        : JSON.stringify(reading),
                  },
                ],
              }
            : { type: 'error', error: { type: 'error', message: problem } },
        ),
      );
    });
  });
  await new Promise<void>((done) => server.listen(port, '127.0.0.1', done));
  return {
    origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    requests,
    answer: (answer: FakeAnswer) => (next = answer),
    stop: () => new Promise((done) => server.close(done)),
  };
}
