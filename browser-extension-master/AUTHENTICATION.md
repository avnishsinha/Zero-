# Sign in with ChatGPT — implementation plan

Status: design only; not enabled. Existing API-key mode remains functional.

Official references:
- https://developers.openai.com/siwc/token-sharing-open-source
- https://developers.openai.com/siwc/token-sharing-open-source/sign-in
- https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations

The documented OSS flow requires an HTTP loopback callback at 127.0.0.1. Chrome extensions cannot listen on a TCP port directly. Do not substitute a chromiumapp.org redirect without documented support. Prototype a local companion with a loopback callback and authenticated native messaging transport; evaluate distribution and eligibility before shipping. Commercial or remotely hosted use requires the appropriate partner path.

Implementation milestones:
1. Confirm OSS licensing, eligibility and supported callback architecture.
2. Add companion OAuth registration with stable host ID, per-attempt state, nonce and S256 PKCE; exchange using issued client ID, validate ID token signature, issuer, audience, expiry and nonce. Require explicit plan-use scope.
3. Keep tokens in protected local credential storage; rotate refresh tokens atomically; never expose tokens to content scripts or logs. Implement sign-out, revocation and account selection.
4. Add a Responses API provider using the documented plan-use request contract and supported model discovery; preserve API-key provider and action validation/approval. Never silently fall back to paid usage.
5. Add onboarding, consent, usage errors and account controls. Prevent automation of authentication pages and exclude credentials from page observations.
6. Test declined consent, state/nonce mismatch, invalid signature, refresh/revocation, account switching, cancellation and real Chrome integration.

Do not scrape ChatGPT cookies, reuse Codex client IDs, or automate the ChatGPT website as an inference backend. Do not claim login works until end-to-end tests pass.
