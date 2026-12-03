import assert from "node:assert/strict";
import test from "node:test";
import {
  createPaymentReturnUrl,
  getAllowedCorsOrigin,
} from "./urls.ts";

const orderId = "2aa6164f-686a-4a5e-befb-b0c0ff7be67c";

test("allows the configured localhost origin despite its app path", () => {
  assert.equal(
    getAllowedCorsOrigin(
      "http://localhost:5173",
      "http://localhost:5173/eventora-madagascar/",
    ),
    "http://localhost:5173",
  );
});

test("allows the configured GitHub Pages origin despite its repository path", () => {
  assert.equal(
    getAllowedCorsOrigin(
      "https://rootslion73-bot.github.io",
      "https://rootslion73-bot.github.io/eventora-madagascar/",
    ),
    "https://rootslion73-bot.github.io",
  );
});

test("does not allow a different origin or an insecure non-local origin", () => {
  assert.equal(
    getAllowedCorsOrigin(
      "https://attacker.example",
      "https://rootslion73-bot.github.io/eventora-madagascar/",
    ),
    null,
  );
  assert.equal(
    getAllowedCorsOrigin(
      "http://example.test",
      "http://example.test/eventora-madagascar/",
    ),
    null,
  );
});

test("preserves the local application path and replaces query and fragment", () => {
  const result = createPaymentReturnUrl(
    new URL("http://localhost:5173/eventora-madagascar/?old=value#section"),
    orderId,
  );

  assert.equal(
    result.toString(),
    `http://localhost:5173/eventora-madagascar/?payment=return&order_id=${orderId}`,
  );
});

test("preserves the GitHub Pages path in the Papi return URL", () => {
  const result = createPaymentReturnUrl(
    new URL("https://rootslion73-bot.github.io/eventora-madagascar/"),
    orderId,
  );

  assert.equal(
    result.toString(),
    `https://rootslion73-bot.github.io/eventora-madagascar/?payment=return&order_id=${orderId}`,
  );
});
