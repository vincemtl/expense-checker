// Membership keys: a yearly key tied to one employee number, signed by the Expense Checker server (or by the admin's
// `npm run license` tool) and checked here, offline, with the public key in config.js.
//
// A key is text: "EC1.<payload>.<signature>" (base64url). The payload is JSON:
//   { emp: '203396', exp: <ms>, iat: <ms>, sub: 'sub_…' (Stripe subscription, optional), admin: true (optional) }
// The signature is ECDSA P-256 / SHA-256 over "EC1.<payload>" (WebCrypto: Safari, Chrome, Firefox, Node, Workers).
//
// The same file is used by the app, the Cloudflare Worker (server/worker.js), the admin tool and the tests.

const PREFIX = 'EC1';
const ALG = { name: 'ECDSA', namedCurve: 'P-256' };
const SIGN = { name: 'ECDSA', hash: 'SHA-256' };
const enc = new TextEncoder();
const dec = new TextDecoder();

function b64u(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(str) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export const cleanKey = (text) => String(text || '').replace(/\s+/g, '');
export const normEmp = (e) => String(e || '').replace(/\D/g, '');

/** Signs a payload with a private JWK (server and admin tool). */
export async function signKey(payload, privateJwk) {
  const key = await crypto.subtle.importKey('jwk', privateJwk, ALG, false, ['sign']);
  const body = `${PREFIX}.${b64u(enc.encode(JSON.stringify(payload)))}`;
  const sig = new Uint8Array(await crypto.subtle.sign(SIGN, key, enc.encode(body)));
  return `${body}.${b64u(sig)}`;
}

/** The payload of a correctly signed key, or null (bad format or signature). Expiry is not checked here. */
export async function readKey(text, publicJwk) {
  try {
    const parts = cleanKey(text).split('.');
    if (parts.length !== 3 || parts[0] !== PREFIX || !publicJwk) return null;
    const key = await crypto.subtle.importKey('jwk', publicJwk, ALG, false, ['verify']);
    const ok = await crypto.subtle.verify(SIGN, key, unb64u(parts[2]), enc.encode(`${parts[0]}.${parts[1]}`));
    if (!ok) return null;
    const p = JSON.parse(dec.decode(unb64u(parts[1])));
    return p && /^\d{6}$/.test(normEmp(p.emp)) && Number.isFinite(p.exp) ? { ...p, emp: normEmp(p.emp) } : null;
  } catch {
    return null;
  }
}

/**
 * Pure decision: { state: 'ok'|'expired'|'invalid'|'none', key } for a payload read by readKey.
 * A small clock tolerance avoids locking a member out over a few minutes.
 */
export function keyStatus(payload, now, hadText = true) {
  if (!payload) return { state: hadText ? 'invalid' : 'none' };
  if (now > payload.exp + 10 * 60000) return { state: 'expired', key: payload };
  return { state: 'ok', key: payload, daysLeft: Math.ceil((payload.exp - now) / 86400000) };
}

/** May this key check a statement of this employee? (the statement prints "NAME (999999)") */
export function mayCheck(payload, statementEmployee) {
  if (!payload) return false;
  if (payload.admin) return true;
  const m = String(statementEmployee || '').match(/\((\d{6})\)\s*$/) || String(statementEmployee || '').match(/(\d{6})/);
  return !!m && m[1] === payload.emp;
}

/** New ECDSA P-256 key pair as JWKs (admin tool, once). */
export async function newKeyPair() {
  const kp = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']);
  const priv = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const pub = await crypto.subtle.exportKey('jwk', kp.publicKey);
  return { privateJwk: priv, publicJwk: { kty: pub.kty, crv: pub.crv, x: pub.x, y: pub.y } };
}

/** The public half of a private JWK. */
export const publicOf = (jwk) => ({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y });

// ---- storage on the device (app only)
const STORE = 'expense-checker-membership-v1';
export function loadStoredKey() {
  try {
    return localStorage.getItem(STORE) || '';
  } catch {
    return '';
  }
}
export function storeKey(text) {
  try {
    if (text) localStorage.setItem(STORE, cleanKey(text));
    else localStorage.removeItem(STORE);
  } catch {
    /* storage unavailable */
  }
}
