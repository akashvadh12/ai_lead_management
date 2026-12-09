import test from "node:test";
import assert from "node:assert/strict";
import { decryptSecret, encryptSecret } from "../lib/crypto";

const MASTER = "test-master-secret-32-chars-long";

test("encryptSecret + decryptSecret round-trips with random salt + userId", () => {
  const secret = "AIzaSyExampleKey123456";
  const a = encryptSecret(secret, "user-1", MASTER);
  const b = encryptSecret(secret, "user-1", MASTER);

  assert.notEqual(a.encryptedKey, secret);
  assert.notEqual(a.salt, b.salt);
  assert.notEqual(a.encryptedKey, b.encryptedKey);
  assert.equal(decryptSecret(a, "user-1", MASTER), secret);
  assert.equal(decryptSecret(b, "user-1", MASTER), secret);
});

test("decryptSecret fails if userId or ciphertext or master key mismatches", () => {
  const enc = encryptSecret("sk-proj-secret", "user-1", MASTER);
  assert.throws(() => decryptSecret(enc, "user-2", MASTER));
  assert.throws(() => decryptSecret(enc, "user-1", "wrong-master-secret-32-chars"));
  assert.throws(() => decryptSecret({ ...enc, iv: Buffer.alloc(12).toString("base64") }, "user-1", MASTER));
});
