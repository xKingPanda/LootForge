import type { Condition, Rule, NativeFilter } from '../types/index';
import { validateNativeRules } from './native-limits';

function checkUint32(n: number) {
  if (!Number.isSafeInteger(n) || n < 0 || n > 0xffffffff)
    throw Error('Invalid native integer');
}
const v = (n: number): number[] => {
  checkUint32(n);
  const a = [];
  do {
    const b = n % 128;
    n = Math.floor(n / 128);
    a.push(b | (n ? 128 : 0));
  } while (n);
  return a;
};
const vi = (f: number, n: number) => [...v(f * 8), ...v(n)];
const fx = (f: number, n: number) => {
  checkUint32(n);
  return [
    ...v(f * 8 + 5),
    n & 255,
    (n >>> 8) & 255,
    (n >>> 16) & 255,
    (n >>> 24) & 255,
  ];
};
const msg = (f: number, b: number[]) => [...v(f * 8 + 2), ...v(b.length), ...b];
const str = (f: number, s: string) => msg(f, [...new TextEncoder().encode(s)]);
function ec(c: Condition) {
  return [
    ...vi(1, c.type),
    ...c.ids.flatMap((n) => fx(2, n)),
    ...c.greater.flatMap((n) => msg(3, [...fx(1, n), ...fx(2, n)])),
    ...(c.value1 === undefined ? [] : vi(4, c.value1)),
    ...(c.value2 === undefined ? [] : vi(5, c.value2)),
    ...(c.value3 === undefined ? [] : vi(6, c.value3)),
  ];
}
function er(r: Rule) {
  return [
    ...str(1, r.name),
    ...vi(2, r.visibility),
    ...(r.color === undefined ? [] : fx(3, r.color)),
    ...r.conditions.flatMap((c) => msg(4, ec(c))),
    ...vi(5, r.enabled ? 1 : 0),
  ];
}
export function encode(f: NativeFilter) {
  const bytes = [
    ...f.rules.flatMap((r) => msg(1, er(r))),
    ...str(2, f.name),
    ...vi(3, f.unknown1),
    ...vi(4, f.unknown2),
  ];
  return btoa(bytes.map((b) => String.fromCharCode(b)).join(''));
}
type Field = { n: number; wire: number; value: number | Uint8Array };
// Field numbers in native.proto start at 1. Only messages and IDs repeat.
const layouts = {
  filter: ['messages', 'text', 'number', 'number'],
  rule: ['text', 'number', 'fixed32', 'messages', 'bool'],
  condition: ['number', 'ids', 'messages', 'number', 'number', 'number'],
  pair: ['fixed32', 'fixed32'],
} as const;
type Layout = keyof typeof layouts;
function fields(b: Uint8Array, layout: Layout): Field[] {
  if (!b.length) throw Error('Empty native ' + layout);
  let p = 0;
  const a: Field[] = [];
  const seen = new Set<number>();
  function rv() {
    let n = 0,
      m = 1;
    for (let i = 0; i < 5; i++) {
      if (p >= b.length) throw Error('Truncated native code');
      const k = b[p++];
      if ((i === 4 && k > 15) || (i > 0 && k === 0))
        throw Error('Invalid native integer');
      n += (k & 127) * m;
      if (!(k & 128)) return n;
      m *= 128;
    }
    throw Error('Invalid native integer');
  }
  while (p < b.length) {
    const tag = rv(),
      n = tag >>> 3,
      wire = tag & 7;
    const kind = layouts[layout][n - 1];
    if (!kind || seen.has(n))
      throw Error('Unknown or duplicate native ' + layout + ' field ' + n);
    if (kind !== 'messages' && kind !== 'ids') seen.add(n);
    let value: number | Uint8Array;
    if (wire === 0 && (kind === 'number' || kind === 'bool')) {
      value = rv();
      if (kind === 'bool' && value > 1) throw Error('Invalid native boolean');
    } else if (wire === 5 && (kind === 'fixed32' || kind === 'ids')) {
      if (p + 4 > b.length) throw Error('Truncated native identifier');
      value = new DataView(b.buffer, b.byteOffset + p, 4).getUint32(0, true);
      p += 4;
    } else if (
      wire === 2 &&
      (kind === 'text' || kind === 'messages' || kind === 'ids')
    ) {
      const len = rv();
      if (p + len > b.length) throw Error('Truncated native message');
      value = b.subarray(p, p + len);
      p += len;
    } else throw Error('Unsupported native wire field');
    a.push({ n, wire, value });
  }
  return a;
}
const num = (fs: Field[], n: number, d = 0) =>
  Number(fs.find((f) => f.n === n)?.value ?? d);
const text = (fs: Field[], n: number) =>
  new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
    (fs.find((f) => f.n === n)?.value as Uint8Array) || new Uint8Array(),
  );
const msgs = (fs: Field[], n: number, layout: Layout) =>
  fs.filter((f) => f.n === n).map((f) => fields(f.value as Uint8Array, layout));
function dc(fs: Field[]): Condition {
  const ids = fs
    .filter((f) => f.n === 2)
    .flatMap((f) => {
      if (f.wire === 5) return [Number(f.value)];
      const b = f.value as Uint8Array;
      if (b.length % 4) throw Error('Invalid packed IDs');
      return Array.from({ length: b.length / 4 }, (_, i) =>
        new DataView(b.buffer, b.byteOffset + i * 4, 4).getUint32(0, true),
      );
    });
  const type = num(fs, 1);
  const c: Condition = {
    type,
    ids,
    greater: msgs(fs, 3, 'pair').map((p) => {
      if (![6, 7].includes(type) || p.length !== 2 || num(p, 1) !== num(p, 2))
        throw Error('Unsupported native condition parameter pair');
      return num(p, 1);
    }),
  };
  for (const [n, k] of [
    [4, 'value1'],
    [5, 'value2'],
    [6, 'value3'],
  ] as const)
    if (fs.some((f) => f.n === n)) c[k] = num(fs, n);
  return c;
}
export function decode(code: string): NativeFilter {
  const input = code.trim();
  if (
    code.length > 200000 ||
    input.length % 4 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(input)
  )
    throw Error('Invalid native import code');
  const binary = atob(input);
  if (btoa(binary) !== input) throw Error('Invalid native import code');
  const fs = fields(
    Uint8Array.from(binary, (c) => c.charCodeAt(0)),
    'filter',
  );
  return {
    name: text(fs, 2),
    rules: msgs(fs, 1, 'rule').map((r) => ({
      name: text(r, 1),
      enabled: !!num(r, 5),
      visibility: num(r, 2),
      ...(r.some((f) => f.n === 3) ? { color: num(r, 3) } : {}),
      conditions: msgs(r, 4, 'condition').map(dc),
    })),
    unknown1: num(fs, 3),
    unknown2: num(fs, 4),
  };
}
export function visibilityError(rules: readonly Rule[]) {
  if (rules.some((r) => r.visibility !== 0 && r.visibility !== 2))
    return 'Export blocked. Hide or unknown visibility detected. Select Show and regenerate the filter.';
}

function validateOutput(rules: readonly Rule[]) {
  const unsafe = visibilityError(rules);
  if (unsafe) throw Error(unsafe);
  validateNativeRules(rules);
}

export function validatedCode(f: NativeFilter) {
  validateOutput(f.rules);
  const code = encode(f);
  const decoded = decode(code);
  validateOutput(decoded.rules);
  if (JSON.stringify(decoded) !== JSON.stringify(f))
    throw Error(
      'Filter validation failed. The generated rules did not survive encoding.',
    );
  return code;
}
