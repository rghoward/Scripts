# Tesla Wear backend

This small Cloud Run service owns the Tesla OAuth client secret and encrypted
Tesla refresh tokens. The phone and watch never receive either.

## Endpoints

- `GET /health` — deployment check.
- `GET /auth/tesla/start` — returns the Tesla authorization URL.
- `GET /auth/tesla/callback` — exchanges the Tesla code and returns to the phone app.
- `GET /v1/vehicles` — returns the authorized fleet for the phone.

## Before deployment

1. Create the Tesla developer application and register the Cloud Run callback:
   `https://YOUR_CLOUD_RUN_URL/auth/tesla/callback`.
2. Create a Google Cloud project with Cloud Run, Firestore, and Secret Manager.
3. Store `TESLA_CLIENT_SECRET` and `TOKEN_ENCRYPTION_KEY` in Secret Manager;
   do not put them in `.env` or source control.
4. Set the remaining values from `.env.example` as Cloud Run configuration.
5. Configure `https://YOUR_CLOUD_RUN_URL/app/oauth/complete` as a verified
   Android App Link before enabling phone sign-in. Do not use a custom URI
   scheme for the returned app session.

The initial scope is intentionally read-only: `openid`, `offline_access`, and
`vehicle_device_data`. Commands and telemetry require separate virtual-key
work and are not part of this deployment.
