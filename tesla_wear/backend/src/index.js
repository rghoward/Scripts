import crypto from 'node:crypto';
import http from 'node:http';
import { Firestore, Timestamp } from '@google-cloud/firestore';

const db = new Firestore();
const port = Number(process.env.PORT ?? 8080);
const appDeepLink = process.env.APP_DEEP_LINK_URI;
const audience = 'https://fleet-api.prd.na.vn.cloud.tesla.com';
const appPublicKey = `-----BEGIN PUBLIC KEY-----
MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEfRgAmT8zKGqG6KHQlZ5pXfHqLyXM
sp9Z63ZTWU4X+uCUAzdZ7Qsa+6wdHuHk0ew665FtxSR3Vy614Fec3cY37A==
-----END PUBLIC KEY-----
`;
const teslaScopes = [
  'openid',
  'offline_access',
  'user_data',
  'vehicle_device_data',
  'vehicle_location',
  'vehicle_cmds',
  'vehicle_charging_cmds',
  'energy_device_data',
  'energy_cmds',
].join(' ');

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required configuration: ${name}`);
  return value;
}

function base64Url(bytes) {
  return bytes.toString('base64url');
}

function hash(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function encryptionKey() {
  const key = Buffer.from(required('TOKEN_ENCRYPTION_KEY'), 'base64');
  if (key.length !== 32) throw new Error('TOKEN_ENCRYPTION_KEY must be 32 bytes, base64 encoded');
  return key;
}

function encrypt(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return [base64Url(iv), base64Url(cipher.getAuthTag()), base64Url(ciphertext)].join('.');
}

function decrypt(payload) {
  const [iv, tag, ciphertext] = payload.split('.').map((item) => Buffer.from(item, 'base64url'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return JSON.parse(Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8'));
}

function json(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(JSON.stringify(body));
}

function authorizationUrl(state) {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: required('TESLA_CLIENT_ID'),
    redirect_uri: required('TESLA_REDIRECT_URI'),
    scope: teslaScopes,
    state,
    prompt: 'login',
    require_requested_scopes: 'true',
  });
  return `https://auth.tesla.com/oauth2/v3/authorize?${params}`;
}

async function exchangeAuthorizationCode(code) {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: required('TESLA_CLIENT_ID'),
    client_secret: required('TESLA_CLIENT_SECRET'),
    code,
    audience,
    redirect_uri: required('TESLA_REDIRECT_URI'),
  });
  const response = await fetch('https://fleet-auth.prd.vn.cloud.tesla.com/oauth2/v3/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!response.ok) throw new Error(`Tesla token exchange failed (${response.status})`);
  return response.json();
}

async function refreshTokens(tokens) {
  if (!tokens.refresh_token) throw new Error('Tesla connection needs to be authorized again');
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: required('TESLA_CLIENT_ID'),
    client_secret: required('TESLA_CLIENT_SECRET'),
    refresh_token: tokens.refresh_token,
    audience,
  });
  const response = await fetch('https://fleet-auth.prd.vn.cloud.tesla.com/oauth2/v3/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!response.ok) throw new Error(`Tesla token refresh failed (${response.status})`);
  return response.json();
}

async function requireConnection(request) {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) throw new Error('Missing app session');
  const tokenHash = hash(authorization.slice(7));
  const appSession = await db.collection('connections').where('appTokenHash', '==', tokenHash).limit(1).get();
  if (!appSession.empty) return { id: appSession.docs[0].id, ...appSession.docs[0].data() };

  const watchSession = await db.collection('watch_sessions').where('tokenHash', '==', tokenHash).limit(1).get();
  if (watchSession.empty || watchSession.docs[0].data().expiresAt.toMillis() < Date.now()) {
    throw new Error('Invalid app session');
  }
  const connection = await db.collection('connections').doc(watchSession.docs[0].data().connectionId).get();
  if (!connection.exists) throw new Error('Invalid app session');
  return { id: connection.id, ...connection.data() };
}

async function createWatchSession(request, response) {
  const connection = await requireConnection(request);
  const watchToken = base64Url(crypto.randomBytes(32));
  await db.collection('watch_sessions').add({
    tokenHash: hash(watchToken),
    connectionId: connection.id,
    createdAt: Timestamp.now(),
    expiresAt: Timestamp.fromMillis(Date.now() + 30 * 24 * 60 * 60 * 1000),
  });
  json(response, 201, { watchToken, expiresInDays: 30 });
}

async function freshTokens(connection, forceRefresh = false) {
  let tokens = decrypt(connection.tokensCiphertext);
  const expiresAt = Number(tokens.created_at ?? Math.floor(Date.now() / 1000)) + Number(tokens.expires_in ?? 0);
  if (forceRefresh || expiresAt - 60 <= Math.floor(Date.now() / 1000)) {
    const refreshed = await refreshTokens(tokens);
    tokens = { ...tokens, ...refreshed, created_at: Math.floor(Date.now() / 1000) };
    await db.collection('connections').doc(connection.id).update({
      tokensCiphertext: encrypt(tokens),
      refreshedAt: Timestamp.now(),
    });
  }
  return tokens;
}

async function fleetFor(connection, tokens) {
  let activeTokens = tokens;
  let fleetResponse = await fetch(`${connection.fleetApiBaseUrl}/api/1/vehicles`, {
    headers: { authorization: `Bearer ${activeTokens.access_token}` },
  });
  // Tesla can revoke an access token before its advertised expiry. Retry once
  // with the durable refresh token before falling back to cached vehicle data.
  if (fleetResponse.status === 401) {
    activeTokens = await freshTokens(connection, true);
    fleetResponse = await fetch(`${connection.fleetApiBaseUrl}/api/1/vehicles`, {
      headers: { authorization: `Bearer ${activeTokens.access_token}` },
    });
  }
  if (!fleetResponse.ok) throw new Error(`Tesla vehicles request failed (${fleetResponse.status})`);
  const payload = await fleetResponse.json();
  return { fleet: payload.response ?? [], tokens: activeTokens };
}

async function listVehicles(request, response) {
  const connection = await requireConnection(request);
  const tokens = await freshTokens(connection);
  const { fleet } = await fleetFor(connection, tokens);
  const vehicles = await Promise.all(fleet.map(async (vehicle) => {
    const cached = await db.collection('connections').doc(connection.id)
      .collection('vehicle_status').doc(vehicle.vin).get();
    return {
      ...vehicle,
      status: { ...(cached.exists ? cached.data().snapshot : {}), state: vehicle.state },
    };
  }));
  json(response, 200, { vehicles });
}

function snapshotFromVehicleData(vehicle, live) {
  const charge = live.charge_state ?? {};
  const climate = live.climate_state ?? {};
  const state = live.vehicle_state ?? {};
  const config = live.vehicle_config ?? {};
  const chargeState = typeof charge.charging_state === 'string' ? charge.charging_state : '';
  const chargePowerKw = Number.isFinite(charge.charger_power) ? charge.charger_power : 0;
  const cableType = typeof charge.conn_charge_cable === 'string' ? charge.conn_charge_cable : '';
  return {
    batteryPercent: Number.isFinite(charge.battery_level) ? charge.battery_level : null,
    estimatedRange: Number.isFinite(charge.battery_range) ? Math.round(charge.battery_range) : null,
    locked: typeof state.locked === 'boolean' ? state.locked : null,
    // Tesla has used variations of the state string across firmware versions.
    // A positive measured charger power is also an unambiguous active session.
    charging: chargeState.toLowerCase() === 'charging' || chargePowerKw > 0,
    chargeCableConnected: Boolean(cableType) && !['none', 'disconnected', '<invalid>'].includes(cableType.toLowerCase()),
    climateOn: climate.is_climate_on === true,
    temperature: Number.isFinite(climate.inside_temp) ? Math.round((climate.inside_temp * 9) / 5 + 32) : null,
    temperatureUnit: 'F',
    chargeMinutesRemaining: Number.isFinite(charge.minutes_to_full_charge) ? charge.minutes_to_full_charge : null,
    chargePowerKw: chargePowerKw || null,
    odometer: Number.isFinite(state.odometer) ? Math.round(state.odometer) : null,
    software: typeof state.car_version === 'string' ? state.car_version : null,
    outsideTemperature: Number.isFinite(climate.outside_temp) ? Math.round((climate.outside_temp * 9) / 5 + 32) : null,
    tirePressures: [
      state.tpms_pressure_fl,
      state.tpms_pressure_fr,
      state.tpms_pressure_rl,
      state.tpms_pressure_rr,
    ].every(Number.isFinite)
      ? [state.tpms_pressure_fl, state.tpms_pressure_fr, state.tpms_pressure_rl, state.tpms_pressure_rr]
          .map((value) => Math.round(value))
      : null,
    doorsOpen: [state.df, state.dr, state.pf, state.pr].some((value) => value === 1),
    frontTrunkOpen: state.ft === 1,
    rearTrunkOpen: state.rt === 1,
    carType: typeof config.car_type === 'string' ? config.car_type : null,
    exteriorColor: typeof config.exterior_color === 'string' ? config.exterior_color : null,
    trim: typeof config.trim_badging === 'string' ? config.trim_badging : null,
    source: 'live',
    updatedAt: Date.now(),
  };
}

async function refreshVehicleStatus(request, response) {
  const connection = await requireConnection(request);
  const initialTokens = await freshTokens(connection);
  const { fleet, tokens } = await fleetFor(connection, initialTokens);
  const statuses = await Promise.all(fleet.map(async (vehicle) => {
    const vin = vehicle.vin;
    const cache = db.collection('connections').doc(connection.id).collection('vehicle_status').doc(vin);
    let snapshot = null;

    // A live vehicle-data request is only made when Tesla already reports the
    // car online. Sleeping/offline cars retain their last known state instead.
    if (vehicle.state === 'online') {
      try {
        const dataResponse = await fetch(
          `${connection.fleetApiBaseUrl}/api/1/vehicles/${encodeURIComponent(vin)}/vehicle_data`,
          { headers: { authorization: `Bearer ${tokens.access_token}` } },
        );
        if (dataResponse.ok) {
          const payload = await dataResponse.json();
          snapshot = snapshotFromVehicleData(vehicle, payload.response ?? {});
          await cache.set({ snapshot, cachedAt: Timestamp.now() });
        } else {
          console.warn(`Vehicle data refresh failed (${dataResponse.status}) for state ${vehicle.state}`);
        }
      } catch (error) {
        console.warn(`Live status unavailable for ${vin}:`, error.message);
      }
    }

    if (!snapshot) {
      const cached = await cache.get();
      snapshot = cached.exists
        ? { ...cached.data().snapshot, source: 'cached' }
        : { source: 'fleet', updatedAt: null };
    }
    return { ...vehicle, status: { ...snapshot, state: vehicle.state } };
  }));
  json(response, 200, { vehicles: statuses });
}

async function wakeVehicle(request, response, vin) {
  const connection = await requireConnection(request);
  const initialTokens = await freshTokens(connection);
  const { fleet, tokens } = await fleetFor(connection, initialTokens);
  const vehicle = fleet.find((item) => item.vin === vin);
  if (!vehicle) {
    json(response, 404, { error: 'vehicle_not_found' });
    return;
  }
  if (vehicle.state === 'online') {
    json(response, 200, { state: 'online', message: 'Vehicle is already online.' });
    return;
  }
  const wakeResponse = await fetch(
    `${connection.fleetApiBaseUrl}/api/1/vehicles/${encodeURIComponent(vin)}/wake_up`,
    { method: 'POST', headers: { authorization: `Bearer ${tokens.access_token}` } },
  );
  if (!wakeResponse.ok) throw new Error(`Tesla wake request failed (${wakeResponse.status})`);
  json(response, 202, { state: 'waking', message: 'Wake request sent. This can take up to a minute.' });
}

async function startTeslaAuthorization(response) {
  const state = base64Url(crypto.randomBytes(32));
  await db.collection('oauth_states').doc(hash(state)).set({
    expiresAt: Timestamp.fromMillis(Date.now() + 10 * 60 * 1000),
  });
  json(response, 200, { authorizationUrl: authorizationUrl(state) });
}

async function completeTeslaAuthorization(request, response, callbackUrl) {
  const state = callbackUrl.searchParams.get('state');
  const code = callbackUrl.searchParams.get('code');
  if (!state || !code) throw new Error('Tesla callback is missing state or code');

  const stateRef = db.collection('oauth_states').doc(hash(state));
  const stateSnapshot = await stateRef.get();
  await stateRef.delete();
  if (!stateSnapshot.exists || stateSnapshot.data().expiresAt.toMillis() < Date.now()) {
    throw new Error('Tesla authorization state expired');
  }

  const tokens = await exchangeAuthorizationCode(code);
  const appToken = base64Url(crypto.randomBytes(32));
  const connectionRef = db.collection('connections').doc();
  await connectionRef.set({
    appTokenHash: hash(appToken),
    tokensCiphertext: encrypt(tokens),
    fleetApiBaseUrl: audience,
    createdAt: Timestamp.now(),
  });

  const redirect = new URL(required('APP_DEEP_LINK_URI'));
  redirect.searchParams.set('connection_id', connectionRef.id);
  redirect.searchParams.set('app_token', appToken);
  response.writeHead(302, { location: redirect.toString(), 'cache-control': 'no-store' });
  response.end();
}

function connectionComplete(response) {
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  response.end('<!doctype html><title>Tesla Wear connected</title><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#090b10;color:#fff;font:16px system-ui;display:grid;place-items:center;min-height:100vh"><main style="text-align:center"><h1>Connected</h1><p>You can return to Tesla Wear.</p></main></body>');
}

function sendPublicKey(response) {
  response.writeHead(200, {
    'content-type': 'application/x-pem-file; charset=utf-8',
    'cache-control': 'public, max-age=3600',
  });
  response.end(appPublicKey);
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host}`);
    if (request.method === 'GET' && url.pathname === '/health') {
      json(response, 200, { status: 'ok' });
    } else if (request.method === 'GET' && url.pathname === '/auth/tesla/start') {
      await startTeslaAuthorization(response);
    } else if (request.method === 'GET' && url.pathname === '/auth/tesla/callback') {
      await completeTeslaAuthorization(request, response, url);
    } else if (request.method === 'GET' && url.pathname === '/v1/vehicles') {
      await listVehicles(request, response);
    } else if (request.method === 'POST' && url.pathname === '/v1/watch/session') {
      await createWatchSession(request, response);
    } else if (request.method === 'POST' && url.pathname === '/v1/vehicles/refresh-status') {
      await refreshVehicleStatus(request, response);
    } else if (request.method === 'POST' && /^\/v1\/vehicles\/[^/]+\/wake$/.test(url.pathname)) {
      await wakeVehicle(request, response, decodeURIComponent(url.pathname.split('/')[3]));
    } else if (request.method === 'GET' && url.pathname === '/app/oauth/complete') {
      connectionComplete(response);
    } else if (
      request.method === 'GET' &&
      url.pathname === '/.well-known/appspecific/com.tesla.3p.public-key.pem'
    ) {
      sendPublicKey(response);
    } else {
      json(response, 404, { error: 'not_found' });
    }
  } catch (error) {
    console.error(error);
    json(response, error.message.includes('session') ? 401 : 500, { error: 'request_failed' });
  }
});

server.listen(port, () => console.log(`Tesla Wear backend listening on :${port}`));
