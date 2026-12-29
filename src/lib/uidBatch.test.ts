import test from "node:test";
import assert from "node:assert/strict";
import { UID_LENGTH, isValidUid, sanitizeUidInput } from "./uidBatch.ts";

test("sanitizeUidInput 过滤非 16 进制字符并转大写", () => {
  assert.equal(sanitizeUidInput("0001-00f2 0c01_02"), "000100F20C0102");
  assert.equal(sanitizeUidInput("zz000100f2b20c01"), "000100F2B20C01");
  assert.equal(sanitizeUidInput("中文ABC"), "ABC");
});

test("sanitizeUidInput 超过 16 位截断", () => {
  assert.equal(sanitizeUidInput("0123456789abcdefFFFF"), "0123456789ABCDEF");
  assert.equal(sanitizeUidInput("a".repeat(40)).length, UID_LENGTH);
});

test("只过滤后超过 16 位时保留前 16 个合法字符", () => {
  assert.equal(sanitizeUidInput("0001-00f2-b20c-0102-9999"), "000100F2B20C0102");
});

test("isValidUid 校验 16 位大写 16 进制", () => {
  assert.equal(isValidUid("000100F2B20C0102"), true);
  assert.equal(isValidUid("000100f2b20c0102"), false);
  assert.equal(isValidUid("000100F2B20C010"), false);
  assert.equal(isValidUid("000100F2B20C01020"), false);
  assert.equal(isValidUid("000100F2B20C010G"), false);
});
