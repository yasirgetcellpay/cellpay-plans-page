// CARD-ENCRYPT-1207: encryptCard test vector and format rules; no network, no real card.
import { beforeAll, describe, expect, it } from "vitest"; // CARD-ENCRYPT-1207

type Card = { cc_number: string; cvv_number: string; cc_exp_month: string; cc_exp_year: string }; // CARD-ENCRYPT-1207
let encryptCard: (card: Card, keyString: string, iv?: Uint8Array) => Promise<string>; // CARD-ENCRYPT-1207

const KEY = "wfIkQXEI+PeuoLalJdvN+Q=="; // CARD-ENCRYPT-1207: published test-vector key, not the live key
const IV = Uint8Array.from("458f49925e74cf705a8b56995b630e66".match(/../g)!.map((h) => parseInt(h, 16))); // CARD-ENCRYPT-1207
const CARD: Card = { cc_number: "4314134123412344", cvv_number: "123", cc_exp_month: "12", cc_exp_year: "34" }; // CARD-ENCRYPT-1207
const EXPECTED = "RY9Jkl50z3Bai1aZW2MOZvB6wycG+pxM4qVUcNiSMlYmc/rLktP9Gtc7KZMowe3oFz3N8gCMtPLFrYeJlkC5D0IW8mMniXIp5XY91+U7QWfG7fWABa+NuVEsNEXlXYwXfvbgwD3yoX58eX+P4eIFVQ=="; // CARD-ENCRYPT-1207

async function decrypt(b64: string, keyString: string): Promise<string> { // CARD-ENCRYPT-1207
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); // CARD-ENCRYPT-1207
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(keyString))); // CARD-ENCRYPT-1207
  const key = await crypto.subtle.importKey("raw", hash.slice(0, 16), { name: "AES-CBC" }, false, ["decrypt"]); // CARD-ENCRYPT-1207
  const plain = await crypto.subtle.decrypt({ name: "AES-CBC", iv: bytes.slice(0, 16) }, key, bytes.slice(16)); // CARD-ENCRYPT-1207
  return new TextDecoder().decode(plain); // CARD-ENCRYPT-1207
} // CARD-ENCRYPT-1207

beforeAll(async () => { // CARD-ENCRYPT-1207
  (globalThis as unknown as { Deno: unknown }).Deno = { serve: () => {}, env: { get: () => undefined } }; // CARD-ENCRYPT-1207: the file calls Deno.serve at import
  const src = "../../supabase/functions/encrypt-card/index.ts"; // CARD-ENCRYPT-1207: variable path keeps the Deno file out of the app typecheck
  ({ encryptCard } = await import(/* @vite-ignore */ src)); // CARD-ENCRYPT-1207
}); // CARD-ENCRYPT-1207

describe("CARD-ENCRYPT-1207 encryptCard", () => { // CARD-ENCRYPT-1207
  it("matches the fixed test vector exactly", async () => { // CARD-ENCRYPT-1207
    expect(await encryptCard(CARD, KEY, IV)).toBe(EXPECTED); // CARD-ENCRYPT-1207
  }); // CARD-ENCRYPT-1207
  it("decrypts to the card JSON with keys in order and the IV in the first 16 bytes", async () => { // CARD-ENCRYPT-1207
    const out = await encryptCard(CARD, KEY, IV); // CARD-ENCRYPT-1207
    expect(Array.from(Uint8Array.from(atob(out), (c) => c.charCodeAt(0)).slice(0, 16))).toEqual(Array.from(IV)); // CARD-ENCRYPT-1207
    const plain = await decrypt(out, KEY); // CARD-ENCRYPT-1207
    expect(plain).toBe('{"cc_number":"4314134123412344","cvv_number":"123","cc_exp_month":"12","cc_exp_year":"34"}'); // CARD-ENCRYPT-1207
    expect(Object.keys(JSON.parse(plain))).toEqual(["cc_number", "cvv_number", "cc_exp_month", "cc_exp_year"]); // CARD-ENCRYPT-1207
  }); // CARD-ENCRYPT-1207
  it("strips spaces and dashes, pads the month and keeps a two-digit year", async () => { // CARD-ENCRYPT-1207
    const out = await encryptCard({ cc_number: "4314 1341-2341 2344", cvv_number: "123", cc_exp_month: "3", cc_exp_year: "2034" }, KEY); // CARD-ENCRYPT-1207
    expect(JSON.parse(await decrypt(out, KEY))).toEqual({ cc_number: "4314134123412344", cvv_number: "123", cc_exp_month: "03", cc_exp_year: "34" }); // CARD-ENCRYPT-1207
  }); // CARD-ENCRYPT-1207
  it("gives a different output on each call with the default random IV", async () => { // CARD-ENCRYPT-1207
    const a = await encryptCard(CARD, KEY); // CARD-ENCRYPT-1207
    const b = await encryptCard(CARD, KEY); // CARD-ENCRYPT-1207
    expect(a).not.toBe(b); // CARD-ENCRYPT-1207
    expect(await decrypt(a, KEY)).toBe(await decrypt(b, KEY)); // CARD-ENCRYPT-1207
  }); // CARD-ENCRYPT-1207
}); // CARD-ENCRYPT-1207
