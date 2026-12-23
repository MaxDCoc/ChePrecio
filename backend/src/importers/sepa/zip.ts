// src/importers/sepa/zip.ts
import { buffer } from 'stream/consumers';
import { StringDecoder } from 'string_decoder';
import type { Readable } from 'stream';
import {
  fromBufferPromise,
  openPromise,
  type Entry,
  type ZipFile,
} from 'yauzl';

export interface OpenZip {
  entries: Entry[];
  read(entry: Entry): Promise<Readable>;
  readAll(entry: Entry): Promise<Buffer>;
  close(): void;
}

// Abre un ZIP sin descomprimirlo entero: cada archivo se lee cuando hace falta
export async function openZip(source: string | Buffer): Promise<OpenZip> {
  const options = { lazyEntries: true, autoClose: false } as const;
  const zip: ZipFile =
    typeof source === 'string'
      ? await openPromise(source, options)
      : await fromBufferPromise(source, options);

  const entries: Entry[] = [];
  for await (const entry of zip.eachEntry()) entries.push(entry);

  const read = (entry: Entry) => zip.openReadStreamPromise(entry);
  return {
    entries,
    read,
    readAll: async (entry) => buffer(await read(entry)),
    close: () => zip.close(),
  };
}

// Devuelve el texto de a tandas de líneas. Un archivo del SEPA puede pesar
// 540 MB descomprimido: no conviene tenerlo entero en memoria.
export async function* readLines(stream: Readable): AsyncGenerator<string[]> {
  const decoder = new StringDecoder('utf8');
  let rest = '';
  for await (const chunk of stream) {
    const lines = (rest + decoder.write(chunk as Buffer)).split('\n');
    rest = lines.pop() ?? '';
    yield lines;
  }
  rest += decoder.end();
  if (rest) yield [rest];
}
