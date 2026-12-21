declare module '@usebruno/lang' {
  interface Pair {
    name: string;
    value: string;
    enabled: boolean;
  }
  interface Metadata {
    name: string;
    seq: number;
    tags?: string[];
  }
  export function jsonToCollectionBru(input: {
    meta?: Metadata;
    docs?: string;
    headers?: Pair[];
    tests?: string;
    script?: { req?: string };
  }): string;
  export function envJsonToBruV2(input: { variables: Pair[] }): string;
  export function jsonToBruV2(input: {
    meta: Metadata & { type: 'http' };
    http: { method: string; url: string; body: 'none' | 'json'; auth: 'none' };
    headers: Pair[];
    body?: { json: string };
    script?: { req?: string; res?: string };
    vars?: { res: Pair[] };
    assertions: Pair[];
    tests?: string;
    settings: { followRedirects: boolean; timeout: number };
  }): string;
  export function bruToJsonV2(source: string): {
    meta?: Omit<Metadata, 'seq'> & { seq?: string; type?: string };
    http?: { method: string; url: string; body?: string; auth?: string };
    assertions?: Pair[];
    body?: { json?: string };
    headers?: Pair[];
    script?: { req?: string; res?: string };
    vars?: { res?: Pair[] };
    tests?: string;
  };
  export function bruToEnvJsonV2(source: string): {
    variables: (Pair & { secret: boolean })[];
  };
  export function collectionBruToJson(source: string): {
    headers?: Pair[];
    script?: { req?: string };
    tests?: string;
  };
}
