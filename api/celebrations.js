import {celebrationToday, upcomingBirthdays} from '../src/celebrations.mjs';

// These are public Firebase client identifiers, not a privileged service account.
const PROJECT = 'codebyteprojecttracker';
const FIREBASE_WEB_KEY = 'AIzaSyApQKidFpwPxTWVG0Hi31YvA6oDRopHOvc';
const TABLE = 'Iu2e1QgXenDoE2s9';
const DEFAULT_ORIGIN = 'https://n8n-z59x.srv1520583.hstgr.cloud';
const jsonHeaders = {'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store, max-age=0','Vary':'Authorization','X-Content-Type-Options':'nosniff'};
const json = (body,status=200) => new Response(JSON.stringify(body),{status,headers:jsonHeaders});
const fetchJson = async (url, options={}) => {
  const response = await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(6500)});
  if (!response.ok) throw new Error('Upstream unavailable');
  return response.json();
};
async function authorize(token) {
  // Verify token against the expected Firebase project, then check CURRENT roster status.
  // A Google sign-in alone must never grant access to the birthday roster.
  const account = await fetchJson(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_KEY)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token})});
  const user = account.users?.[0];
  const email = typeof user?.email === 'string' ? user.email.trim().toLowerCase() : '';
  if (!email || user.disabled || user.emailVerified !== true || email.endsWith('@noemail.local')) return false;
  // Read only matching roster records, using the user's own Firebase token.
  const matched = await fetchJson(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({structuredQuery:{from:[{collectionId:'team'}],where:{fieldFilter:{field:{fieldPath:'email'},op:'EQUAL',value:{stringValue:email}}},limit:10}})});
  const members = Array.isArray(matched) ? matched.flatMap(item => item.document?.fields ? [item.document.fields] : []) : [];
  return members.length > 0 && members.every(m=>m.status?.stringValue !== 'Deactivated') && members.some(m=>m.email?.stringValue?.trim().toLowerCase()===email && (!m.status?.stringValue || m.status.stringValue==='Active'));
}
function httpsUrl(value) {
  const url = new URL(value);
  if(url.protocol!=='https:' || url.username || url.password) throw new Error('Invalid integration URL');
  return url;
}
async function rosterRows() {
  // Prefer a dedicated header-authenticated, read-only webhook when scopes aren't available.
  const webhook = process.env.CODEBYTE_BIRTHDAY_WEBHOOK_URL?.trim();
  const secret = process.env.CODEBYTE_BIRTHDAY_WEBHOOK_SECRET?.trim();
  if (webhook && secret) {
    const result = await fetchJson(httpsUrl(webhook),{headers:{Accept:'application/json','X-CodeByte-Birthday-Key':secret}});
    const rows = Array.isArray(result) ? result : result.rows ?? result.data;
    if(!Array.isArray(rows)) throw new Error('Invalid roster response');
    return rows;
  }
  const key = process.env.CODEBYTE_N8N_API_KEY?.trim();
  if (!key) return null;
  const base = httpsUrl(process.env.CODEBYTE_N8N_BASE_URL?.trim() || DEFAULT_ORIGIN);
  const table = process.env.CODEBYTE_BIRTHDAY_TABLE_ID?.trim() || TABLE;
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(table)) throw new Error('Invalid roster table');
  const url = new URL(`${base.pathname.replace(/\/$/,'')}/api/v1/data-tables/${table}/rows`,base.origin);
  url.searchParams.set('limit','100');
  const rows = [];
  const seen = new Set();
  for(let page=0;page<10;page++) {
    const result = await fetchJson(url,{headers:{Accept:'application/json','X-N8N-API-KEY':key}});
    const batch = result.data ?? result.rows;
    if(!Array.isArray(batch)) throw new Error('Invalid roster response');
    rows.push(...batch);
    if (!result.nextCursor) return rows;
    if (typeof result.nextCursor !== 'string' || seen.has(result.nextCursor)) throw new Error('Invalid roster pagination');
    seen.add(result.nextCursor);
    url.searchParams.set('cursor',result.nextCursor);
  }
  throw new Error('Roster too large');
}
async function GET(request) {
  const token = request.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token || token.length>8192) return json({status:'unauthorized'},401);
  try { if (!await authorize(token)) return json({status:'unauthorized'},403); }
  catch { return json({status:'unauthorized'},401); }
  try {
    const rows = await rosterRows();
    if (rows===null) return json({status:'not-configured'},503);
    const today = celebrationToday();
    // Only publish the next 30 days; never return n8n notes, full roster or credentials.
    return json({status:'ok',today,events:upcomingBirthdays(rows,today)});
  } catch { return json({status:'unavailable'},503); }
}
export default {fetch(request) { return request.method==='GET' ? GET(request) : json({status:'method-not-allowed'},405); }};
