# Subscription invitation onboarding (review candidate)

This feature extends the **real** Python Hub and the existing unified admin
sign-in page. It does not extend the static GitHub Pages demo or the
client-side Cloudflare document access. It does not create, send, or redeem
a production invitation. No Telegram bot credentials, codes, user details,
or deployment configuration are included in this repository.

## Intended use

- In the existing subscription owner Users section, choose **Invite user**.
  Ecosystem administrators may alternatively open a specific subscription
  and choose the same action there.
- Select an existing level and allowed subscription parts; view-only is the
  safe default. The issuing administrator (not the recipient) chooses these
  permissions. Generate a one-time invitation valid at most 24 hours; copy it
  privately. Pending invite metadata is available with a revoke action.
- From the same authenticated Hub's HTTPS sign-in page (including the Telegram
  Mini App browser), choose **Join with an invite code**. Enter the code, full
  name, username and matching password. The code fixes the subscription and
  permissions server-side; the recipient does not select their own role or
  subscription. The code is not a permanent login password.
- A successful redemption establishes an ordinary Hub session. Subsequent
  sign-in uses the chosen username or personal code and password. Change
  password remains in the existing profile/account menu.

## Security and behavior

- Use a 256-bit cryptographically random invite secret; persist SHA-256 digest
  only. Codes are returned once and never accepted via URL, local storage,
  audit, export, or lists. All API responses use the Hub's no-store policy.
- Authorized issuer must currently be the target subscription owner or an
  active ecosystem administrator. Revalidate issuer, subscription row,
  expiration, allowed parts, levels, and seat availability at redemption.
  Subscription renewal replaces the original subscription row and invalidates
  outstanding invitations. No owner/admin/service role can be redeemed.
- Use the existing scrypt password hashing and bearer session issuance.
  Redemption, user creation, hash update, and consumption commit atomically.
  Unsuccessful redemption does not consume an otherwise vacant invitation.
- Case-insensitive collisions against both existing username and personal code
  are rejected without overwriting users. Existing creation/reactivation and
  invitation redemption serialize the seat check. No extra project assignment
  mechanism is introduced; existing module and level permissions apply.
- Rate-limit redemption attempts, cap pending invitations, permit revocation,
  and audit only identifiers/operations, not codes/passwords. This is limited
  to invite-related controls, not a complete audit of legacy platform auth.

## Deployment gate (not performed)

The static site and demo auth cannot securely redeem invitations or enforce
real tenant access. The invite button requires the same-origin
`GET /api/v1/health` capability `invite_onboarding: true`, HTTPS (or local
loopback for testing), and a non-GitHub-Pages host. The backend is default-off. All invitation endpoints return 404 unless
`HUB_ENABLE_INVITES=1` (or JSON `enable_invites: true`) **and** test mode is off.
Deploy the Hub and its
SQLite persistent data directory behind the existing HTTPS reverse proxy;
ensure existing TLS, session and test-mode hardening and tenant isolation are
reviewed first. Point the Telegram Mini App's official launch URL to that
trusted HTTPS host. Existing passwords must stay operational and migration of
static users/subscriptions must be explicitly reviewed; do not silently copy
client-side data into production. Never put bot secrets in the repository.

Run `python3 hub/tests/test_invites.py` (uses the opt-in only for isolated tests) against a synthetic temporary database,
and the existing Hub/tenant tests. Physical Telegram/iPad and actual production
origin/deployment remain unverified until the backend is available.
