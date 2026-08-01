# frm Supabase setup

This is the replacement account layer for frm/forum. It deliberately stores
frm identities only; it has no Bluesky, AT Protocol, DID, or PDS fields.

## Create the project

1. Create a Supabase project owned by the frm/Votum organization.
2. In the Supabase SQL editor, run `supabase/migrations/001_frm_social.sql`.
3. In Authentication → Providers → Email, enable email/password sign-in.
4. Set the Site URL to `https://frm.ink` and add these redirect URLs:
   - `https://frm.ink/*`
   - `http://localhost:19007/*`
   The signup function also pins confirmation emails to `https://frm.ink`.
5. Add these Netlify production environment variables to the `forumweb` site:

```text
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_ANON_KEY=<publishable-anon-key>
```

The anon key is designed for browser/API use. Never put the service-role key in
the web app or commit it to Git. If privileged maintenance functions are added
later, store that key only as a server-side Netlify secret.

## Initial API surface

The Votum Netlify functions provide the first isolated API contract:

```text
POST /api/frm-auth-signup
POST /api/frm-auth-login
GET  /api/frm-me
GET  /api/frm-following
POST /api/frm-following       {"handle":"some_frm_user"}
DELETE /api/frm-following     {"handle":"some_frm_user"}
```

Netlify exposes these as `/.netlify/functions/<name>` until `api.frm.ink` is
attached as a custom domain.
