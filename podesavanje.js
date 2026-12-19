/*
 * RAZRADA — podešavanje sajta (INFRA-4A, 06.12.2026). Jedino mesto sa adresama; SVE OVDE JE JAVNO.
 * NIKAD ovde: servisni ključ Supabase-a, Paddle API ključ (pdl_…), tajna webhook-a, AI ključ.
 */
window.RAZRADA_PODESAVANJE = Object.freeze({
  /** Supabase projekat `razrada` i javni („publishable") ključ — isti kao u programu (`desktop/licenca/podesavanje.js`) */
  supabase: "https://czleyhwcvcwhdddtueje.supabase.co",
  javniKljuc: "sb_publishable_-O_0Rpf6-3TaLziDzJShpg_DnmBzC0Z",
  /** adresa sajta (GitHub Pages dok Uroš ne kupi domen) — repo `razrada-sajta` na nalogu marinkovicu6-arch (Uroš 07.12.; javan, Pages iz main) */
  sajt: "https://marinkovicu6-arch.github.io/razrada-sajta/",
  /** Paddle „client-side token": test_… = probna naplata, live_… = prava. Prazno = „Naplata još nije podešena." */
  paddleToken: "test_84799f7cd71488524279ff4bc20", // SANDBOX token „RAZRADA sajt (placanje.html)", 08.12.2026.
  /** Cloudflare Turnstile „site key" (javan, 0x…) za proveru čoveka na Registraciji. Prazno = bez provere.
   *  Tajni ključ istog para ide SAMO u tajnu Edge funkcije `pre-registracije` (TURNSTILE_TAJNA). */
  turnstileKljuc: "",
  /** izdanja programa (GitHub, javni repo) */
  izdanja: "marinkovicu6-arch/razrada-izdanja",
});
