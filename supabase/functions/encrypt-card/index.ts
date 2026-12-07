const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type CardInput = { cc_number: string; cvv_number: string; cc_exp_month: string; cc_exp_year: string };

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

export async function encryptCard(
  card: CardInput,
  keyString: string,
  iv: Uint8Array = crypto.getRandomValues(new Uint8Array(16)),
): Promise<string> {
  const enc = new TextEncoder();
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(keyString)));
  const key = await crypto.subtle.importKey("raw", hash.slice(0, 16), { name: "AES-CBC" }, false, ["encrypt"]);

  const plaintext = JSON.stringify({
    cc_number: String(card.cc_number).replace(/\D/g, ""),
    cvv_number: String(card.cvv_number),
    cc_exp_month: String(card.cc_exp_month).padStart(2, "0"),
    cc_exp_year: String(card.cc_exp_year).slice(-2),
  });

  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-CBC", iv }, key, enc.encode(plaintext)));
  const out = new Uint8Array(16 + ciphertext.length);
  out.set(iv, 0);
  out.set(ciphertext, 16);
  return toBase64(out);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const keyString = Deno.env.get("CELLPAY_CARD_KEY");
  if (!keyString) {
    return new Response(JSON.stringify({ error: "Card key not configured" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const card = (await req.json()) as CardInput;
  const encrypted_card = await encryptCard(card, keyString);
  return new Response(JSON.stringify({ encrypted_card }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
