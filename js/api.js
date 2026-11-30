/* Accès à l'API AL AMINE BFS VOYAGES (https://api.alaminebfsservices.com). */

const DEFAULT_API = 'https://api.alaminebfsservices.com';
const FALLBACK_API = 'https://al-amine-bfs-voyages-backend.onrender.com';
const TOKEN_KEY = 'abv-admin-token';

/** Adresse de l'API : réglable pour les essais avec ?api=… (gardée dans la session). */
function initialBase() {
  const q = new URLSearchParams(location.search).get('api');
  if (q && /^https?:\/\/[^\s]+$/.test(q)) sessionStorage.setItem('abv-api', q.replace(/\/$/, ''));
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
    return sessionStorage.getItem('abv-api') || 'http://localhost:10000';
  }
  return sessionStorage.getItem('abv-api') || DEFAULT_API;
}

export const api = {
  base: initialBase(),
  token: sessionStorage.getItem(TOKEN_KEY) || '',
  onUnauthorized: null,
};

export function setToken(token) {
  api.token = token || '';
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details || null;
  }
}

/** Vérifie que l'API répond ; bascule sur l'adresse Render si le sous-domaine ne répond pas. */
export async function ensureApi() {
  const candidates = [...new Set([api.base, ...(api.base === DEFAULT_API ? [FALLBACK_API] : [])])];
  for (const base of candidates) {
    try {
      const res = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(70000) });
      if (res.ok) {
        api.base = base;
        return true;
      }
    } catch {
      /* adresse suivante */
    }
  }
  return false;
}

function headers(extra = {}) {
  const h = { Accept: 'application/json', ...extra };
  if (api.token) h.Authorization = `Bearer ${api.token}`;
  return h;
}

async function parse(res) {
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && api.onUnauthorized) api.onUnauthorized(json.message);
  if (!res.ok || json.ok === false) {
    throw new ApiError(json.message || `Erreur ${res.status}`, res.status, json.details);
  }
  return json;
}

export async function request(method, path, body, { raw = false } = {}) {
  let res;
  try {
    res = await fetch(`${api.base}/api/admin${path}`, {
      method,
      credentials: 'include',
      headers: headers(body !== undefined && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Serveur injoignable. Vérifiez votre connexion internet puis réessayez.', 0);
  }
  if (raw) {
    if (!res.ok) await parse(res);
    return res;
  }
  return parse(res);
}

export const get = (p) => request('GET', p);
export const post = (p, b = {}) => request('POST', p, b);
export const put = (p, b) => request('PUT', p, b);
export const patch = (p, b) => request('PATCH', p, b);
export const del = (p) => request('DELETE', p);

/** Construit une chaîne de requête en ignorant les valeurs vides. */
export function query(params = {}) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, v);
  const s = q.toString();
  return s ? `?${s}` : '';
}

/** Téléchargement d'un export CSV (authentifié). */
export async function download(path, filename) {
  const res = await request('GET', path, undefined, { raw: true });
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Envoi d'un fichier (photo ou vidéo) directement du navigateur vers Cloudinary,
 * puis enregistrement dans la médiathèque. Les grosses vidéos ne passent pas par le serveur.
 * @returns {Promise<{data: object, item: object}>}
 */
export async function uploadFile(file, { folder = 'divers', gallery = 'none', onProgress } = {}) {
  const { data: sig } = await post('/media/signature', { folder });
  const form = new FormData();
  form.append('file', file);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', sig.timestamp);
  form.append('signature', sig.signature);
  form.append('folder', sig.folder);
  const uploaded = await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', sig.uploadUrl);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      let json = {};
      try {
        json = JSON.parse(xhr.responseText);
      } catch {
        /* réponse illisible */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(json);
      else reject(new ApiError(json.error?.message ? `Cloudinary : ${json.error.message}` : `Envoi refusé (${xhr.status}).`, xhr.status));
    };
    xhr.onerror = () => reject(new ApiError("Envoi interrompu. Vérifiez la connexion puis réessayez.", 0));
    xhr.send(form);
  });
  return post('/media/register', { ...uploaded, gallery });
}

/** Lecture de l'API publique (offres publiées avec places restantes, réglages). */
export async function publicGet(path) {
  let res;
  try {
    res = await fetch(`${api.base}/api${path}`, { headers: { Accept: 'application/json' } });
  } catch {
    throw new ApiError('Serveur injoignable.', 0);
  }
  return parse(res);
}
