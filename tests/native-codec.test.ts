import assert from 'node:assert/strict';
import test from 'node:test';
import { decode, encode, validatedCode } from '../filter/codec';
import type { NativeFilter } from '../types/index';

const bytes = (...data: number[]) => btoa(String.fromCharCode(...data));
const rule = (...data: number[]) => bytes(10, data.length, ...data);
const condition = (...data: number[]) => rule(34, data.length, ...data);

void test('native field numbers, wire types and scalar fields cannot be silently reinterpreted', () => {
  for (const code of [
    '',
    '  ',
    'CgIoAR==',
    bytes(8, 1),
    bytes(42, 0),
    rule(16, 0, 16, 3),
    rule(18, 1, 51),
    rule(24, 1),
    rule(40, 2),
    condition(8, 5, 16, 1),
    condition(8, 6, 32, 1, 32, 2),
    condition(8, 6, 26, 0),
    condition(8, 6, 26, 4, 8, 1, 16, 1),
    condition(8, 9, 26, 10, 13, 1, 0, 0, 0, 21, 1, 0, 0, 0),
  ]) {
    assert.throws(() => decode(code), /native|pair/i, code);
  }
});

void test('native varints reject overflow, overlong and truncated alternatives', () => {
  for (const code of [
    rule(16, 128, 128, 128, 128, 16),
    rule(16, 128, 0),
    rule(16, 128),
    bytes(138, 128, 128, 128, 16, 2, 40, 1),
    bytes(10, 130, 0, 40, 1),
  ]) {
    assert.throws(() => decode(code), /native/i, code);
  }
});

function sample(): NativeFilter {
  return {
    name: 'Probe',
    rules: [
      {
        name: 'Match',
        enabled: true,
        visibility: 2,
        color: 0xffffffff,
        conditions: [{ type: 6, ids: [123], greater: [123], value1: 1 }],
      },
    ],
    unknown1: 3,
    unknown2: 3,
  };
}

void test('fixed32 fields reject values that bitwise coercion would truncate', () => {
  for (const bad of [-1, 1.5, 0x100000000, NaN, Infinity]) {
    const filter = sample();
    const target = filter.rules[0];
    const group = target.conditions[0];
    group.ids = [bad];
    assert.throws(() => encode(filter), /integer/);
    group.ids = [123];
    group.greater = [bad];
    assert.throws(() => encode(filter), /integer/);
    group.greater = [123];
    target.color = bad;
    assert.throws(() => encode(filter), /integer/);
  }
});

void test('mixed packed and unpacked fixed32 IDs retain order and unsigned values', () => {
  const code = condition(
    8,
    5,
    21,
    255,
    255,
    255,
    255,
    18,
    8,
    1,
    0,
    0,
    128,
    4,
    3,
    2,
    1,
  );
  const filter = decode(code);
  assert.deepEqual(
    filter.rules[0].conditions[0].ids,
    [0xffffffff, 0x80000001, 0x01020304],
  );
  assert.deepEqual(decode(encode(filter)), filter);
  assert.throws(() => decode(condition(8, 5, 18, 3, 1, 2, 3)), /packed/);
  assert.throws(() => decode(condition(8, 5, 21, 1, 2, 3)), /Truncated/);
  assert.deepEqual(decode(validatedCode(sample())), sample());
});
