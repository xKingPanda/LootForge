import type { Condition, Rule, NativeFilter } from '../types/index';
const v = (n: number): number[] => {
  if (!Number.isSafeInteger(n) || n < 0 || n > 0xffffffff)
    throw Error('Invalid native integer');
  const a = [];
  do {
    const b = n % 128;
    n = Math.floor(n / 128);
    a.push(b | (n ? 128 : 0));
  } while (n);
  return a;
};
const vi = (f: number, n: number) => [...v(f * 8), ...v(n)];
const fx = (f: number, n: number) => [
  ...v(f * 8 + 5),
  n & 255,
  (n >>> 8) & 255,
  (n >>> 16) & 255,
  (n >>> 24) & 255,
];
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
function fields(b: Uint8Array): Field[] {
  let p = 0;
  const a: Field[] = [];
  function rv() {
    let n = 0,
      m = 1;
    for (let i = 0; i < 5; i++) {
      if (p >= b.length) throw Error('Truncated native code');
      const k = b[p++];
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
    if (!n) throw Error('Invalid native field');
    let value: number | Uint8Array;
    if (wire === 0) value = rv();
    else if (wire === 5) {
      if (p + 4 > b.length) throw Error('Truncated native identifier');
      value = new DataView(b.buffer, b.byteOffset + p, 4).getUint32(0, true);
      p += 4;
    } else if (wire === 2) {
      const len = rv();
      if (p + len > b.length) throw Error('Truncated native message');
      value = b.slice(p, p + len);
      p += len;
    } else throw Error('Unsupported native wire field');
    a.push({ n, wire, value });
  }
  return a;
}
const num = (fs: Field[], n: number, d = 0) =>
  Number(fs.find((f) => f.n === n)?.value ?? d);
const text = (fs: Field[], n: number) =>
  new TextDecoder('utf-8', { fatal: true }).decode(
    (fs.find((f) => f.n === n)?.value as Uint8Array) || new Uint8Array(),
  );
const msgs = (fs: Field[], n: number) =>
  fs
    .filter((f) => f.n === n && f.wire === 2)
    .map((f) => fields(f.value as Uint8Array));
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
  const c: Condition = {
    type: num(fs, 1),
    ids,
    greater: msgs(fs, 3).map((p) => {
      if (num(p, 1) !== num(p, 2))
        throw Error('Unsupported Greater Affix pair');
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
  if (
    code.length > 200000 ||
    !/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      code.trim(),
    )
  )
    throw Error('Invalid native import code');
  const fs = fields(Uint8Array.from(atob(code.trim()), (c) => c.charCodeAt(0)));
  return {
    name: text(fs, 2),
    rules: msgs(fs, 1).map((r) => ({
      name: text(r, 1),
      enabled: !!num(r, 5),
      visibility: num(r, 2),
      ...(r.some((f) => f.n === 3) ? { color: num(r, 3) } : {}),
      conditions: msgs(r, 4).map(dc),
    })),
    unknown1: num(fs, 3),
    unknown2: num(fs, 4),
  };
}
export function visibilityError(rules: readonly Rule[]) {
  if (rules.some((r) => r.visibility !== 0 && r.visibility !== 2))
    return 'Export blocked. Hide or unknown visibility detected. Select Show and regenerate the filter.';
}

export function validatedCode(f: NativeFilter) {
  const unsafe = visibilityError(f.rules);
  if (unsafe) throw Error(unsafe);
  for (const rule of f.rules) {
    for (const c of rule.conditions) {
      if (
        [6, 7].includes(c.type) &&
        ((c.value1 || 0) > new Set(c.ids).size ||
          c.greater.some((id) => !c.ids.includes(id)))
      )
        throw Error(
          rule.name +
            ': impossible affix requirements. Review the build and regenerate the filter.',
        );
    }
  }
  if (f.rules.length > 25)
    throw Error(
      'Diablo IV allows at most 25 rules. Simplify the filter before exporting.',
    );
  const code = encode(f);
  const decoded = decode(code);
  const unsafeOutput = visibilityError(decoded.rules);
  if (unsafeOutput) throw Error(unsafeOutput);
  if (JSON.stringify(decoded) !== JSON.stringify(f))
    throw Error(
      'Filter validation failed. The generated rules did not survive encoding.',
    );
  return code;
}
