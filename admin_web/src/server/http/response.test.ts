import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, assertCsrfOrigin } from './errors.ts';

test('assertCsrfOrigin allows safe GET requests and matching Host origins', () => {
  assertCsrfOrigin({
    method: 'GET',
    headers: new Headers({ origin: 'https://evil.example', host: 'app.example' }),
  });
  assertCsrfOrigin({
    method: 'POST',
    headers: new Headers({ origin: 'https://app.example', host: 'app.example' }),
  });
});

test('assertCsrfOrigin blocks mismatched Origin on mutating requests', () => {
  assert.throws(
    () =>
      assertCsrfOrigin({
        method: 'POST',
        headers: new Headers({ origin: 'https://evil.example', host: 'app.example' }),
      }),
    ApiError,
  );
});
