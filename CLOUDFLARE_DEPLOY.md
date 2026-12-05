# Deploying Passion Protocol on Cloudflare Workers (100% Free Commercial Tier)

Vercel's free Hobby plan is restricted to personal, non-commercial projects. **Cloudflare Workers Free Tier** allows **commercial/startup use at \$0/month** (100,000 requests/day, free `*.workers.dev` URL, free SSL/DDoS protection, and unlimited static asset delivery).

Per Cloudflare's official Next.js guidance, use **`vinext`** (or **`@opennextjs/cloudflare`** if any Next.js 15 Server Action API requires drop-in parity) to run this Next.js App Router app on Cloudflare Workers.

---

## Step 1: Install Cloudflare / Vinext Tooling (Run in Your Normal Terminal)

```powershell
cd D:\passion-protocol
npx skills add cloudflare/vinext
npm install -D wrangler
```

*(Recommended: run `npx vinext check` first to verify compatibility of `app/`, Server Actions, and `middleware.ts`.)*

---

## Step 2: Recommended `wrangler.jsonc` Baseline

Make sure your `wrangler.jsonc` keeps the compatibility date current and enables logs + traces:

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "passion-protocol",
  "compatibility_date": "2026-12-05",
  "compatibility_flags": ["nodejs_compat"],
  "observability": {
    "enabled": true,
    "traces": {
      "enabled": true
    }
  }
}
```

---

## Step 3: Set Production Secrets in Cloudflare (Never Commit `.env.local`)

```powershell
npx wrangler login
npx wrangler secret put NEXT_PUBLIC_SUPABASE_URL
npx wrangler secret put NEXT_PUBLIC_SUPABASE_ANON_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
```

*(Add `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` later only if you re-enable paid milestone payouts.)*

---

## Step 4: Deploy to Your Free Commercial URL

```powershell
npx vinext deploy
```

You will receive a live `https://passion-protocol.<your-subdomain>.workers.dev` URL (and you can attach a custom domain for free in the Cloudflare Dashboard).

---

## Step 5: Free Anti-Bot & Abuse Protection (Optional, \$0/mo)

1. **Cloudflare Turnstile** (free): Add a Turnstile widget on `/login` signup to block automated spam accounts.
2. **Cloudflare WAF Rate Limiting** (free tier): Add a rate-limit rule on `/login` and `/api/*` in **Security → WAF → Rate limiting rules**.
3. **Supabase Auth Redirect URL**: In **Supabase Dashboard → Authentication → URL Configuration**, add `https://passion-protocol.<your-subdomain>.workers.dev/auth/callback` (and your custom domain) to **Redirect URLs**.
