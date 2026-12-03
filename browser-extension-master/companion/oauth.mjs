import { randomBytes, createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';

const resource = 'https://api.openai.com/v1';
const scope = 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct';
const random = () => randomBytes(32).toString('base64url');
export const newHostId = () => 'urn:uuid:' + randomUUID();
export function createAttempt(hostId, redirectUri) {
  const uri = new URL(redirectUri);
  if (uri.protocol !== 'http:' || uri.hostname !== '127.0.0.1' || !uri.port || uri.pathname !== '/auth/callback' || uri.search || uri.hash || uri.username || uri.password) throw new Error('Invalid loopback URI');
  if (!hostId) throw new Error('Stable host ID required');
  const state = random(), nonce = random(), verifier = random();
  const url = new URL('https://auth.openai.com/api/accounts/authorize');
  url.search = new URLSearchParams({client_id:'dynamic_agent_client', agent_name_hint:'zer0', ext_agent_host_id:hostId, response_type:'code', redirect_uri:redirectUri, scope, resource, state, nonce, code_challenge_method:'S256', code_challenge:createHash('sha256').update(verifier).digest('base64url')}).toString();
  return {url:url.href, state, nonce, verifier, redirectUri};
}
export function parseCallback(attempt, requestUrl) {
  const url = new URL(requestUrl, attempt.redirectUri);
  if (url.origin + url.pathname !== attempt.redirectUri) throw new Error('Invalid callback');
  const one = key => { const values = url.searchParams.getAll(key); if (values.length > 1) throw new Error('Duplicate callback parameter'); return values[0]; };
  const state = Buffer.from(one('state') || ''), expected = Buffer.from(attempt.state);
  if (state.length !== expected.length || !timingSafeEqual(state, expected)) throw new Error('Invalid state');
  if (one('error')) throw new Error('Authorization declined or failed');
  const code = one('code'), clientId = one('client_id');
  if (!code || !clientId || clientId === 'dynamic_agent_client') throw new Error('Incomplete registration');
  return {code, clientId};
}
// Starts a single-use callback listener. Caller must validate the ID token before
// storing credentials or enabling inference. No tokens are exposed by this module.
export async function listenForRegistration(hostId, timeoutMs = 180000) {
  let attempt, resolveResult, rejectResult, timer;
  const result = new Promise((resolve, reject) => { resolveResult = resolve; rejectResult = reject; });
  result.catch(() => {});
  const server = createServer((req,res) => {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','text/plain; charset=utf-8');
    if (req.method !== 'GET' || req.headers.host !== new URL(attempt.redirectUri).host) { res.writeHead(400).end('Invalid request'); return; }
    try {
      const callback = parseCallback(attempt, req.url);
      res.end('Authorization received. Return to zer0.');
      close(); resolveResult({attempt, ...callback});
    } catch { res.writeHead(400).end('Invalid or declined authorization.'); }
  });
  function close() { clearTimeout(timer); server.close(); }
  await new Promise((resolve,reject) => { server.once('error',reject); server.listen(0,'127.0.0.1',resolve); });
  attempt = createAttempt(hostId, 'http://127.0.0.1:' + server.address().port + '/auth/callback');
  timer = setTimeout(() => { close(); rejectResult(new Error('Authorization timed out')); }, timeoutMs);
  return {authorizationUrl:attempt.url, result, cancel(){close(); rejectResult(new Error('Authorization cancelled'));}};
}
export function exchangeParameters(attempt, callback) {
  return new URLSearchParams({grant_type:'authorization_code',client_id:callback.clientId,code:callback.code,code_verifier:attempt.verifier,redirect_uri:attempt.redirectUri,resource});
}
