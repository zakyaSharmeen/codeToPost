// ── JWT helpers ───────────────────────────────────────────────────────────────

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((n, a) => n + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) { out.set(a, offset); offset += a.length; }
  return out;
}

function derTlv(tag: number, value: Uint8Array): Uint8Array {
  const len = value.length;
  let lenBytes: Uint8Array;
  if (len < 0x80)        lenBytes = new Uint8Array([len]);
  else if (len <= 0xff)  lenBytes = new Uint8Array([0x81, len]);
  else                   lenBytes = new Uint8Array([0x82, (len >> 8) & 0xff, len & 0xff]);
  return concatBytes(new Uint8Array([tag]), lenBytes, value);
}

// GitHub App private keys are PKCS#1 (-----BEGIN RSA PRIVATE KEY-----)
// Web Crypto only accepts PKCS#8, so we wrap the DER in an AlgorithmIdentifier SEQUENCE.
function pkcs1ToPkcs8(pkcs1: Uint8Array): Uint8Array {
  const algId = new Uint8Array([
    0x30, 0x0d,
    0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01,
    0x05, 0x00,
  ]);
  const version  = new Uint8Array([0x02, 0x01, 0x00]);
  const octetStr = derTlv(0x04, pkcs1);
  return derTlv(0x30, concatBytes(version, algId, octetStr));
}

async function importPrivateKey(pem: string): Promise<CryptoKey> {
  const isPkcs8 = pem.includes("BEGIN PRIVATE KEY");
  const normalised = pem.replace(/\\n/g, "\n");
  const b64 = normalised.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  if (!b64) throw new Error("importPrivateKey: PEM produced empty base64 — key env var may be blank");
  let der: Uint8Array;
  try {
    der = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  } catch (e) {
    throw new Error(`importPrivateKey: base64 decode failed (${e}). b64 prefix: ${b64.slice(0, 40)}`);
  }
  const pkcs8 = isPkcs8 ? der : pkcs1ToPkcs8(der);
  try {
    return await crypto.subtle.importKey(
      "pkcs8",
      pkcs8,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"]
    );
  } catch (e) {
    throw new Error(`importPrivateKey: crypto.subtle.importKey failed (${e}). pkcs8 length: ${pkcs8.length}`);
  }
}

function b64url(str: string): string {
  return btoa(str).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function b64urlBuf(buf: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

export async function createGitHubJWT(appId: string, privateKeyPem: string): Promise<string> {
  if (!appId) throw new Error("GITHUB_APP_ID env var is not set");
  if (!privateKeyPem) throw new Error("GITHUB_APP_PRIVATE_KEY env var is not set");
  const now = Math.floor(Date.now() / 1000);
  const header  = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = b64url(JSON.stringify({ iss: appId, iat: now - 60, exp: now + 600 }));
  const signingInput = `${header}.${payload}`;
  const key = await importPrivateKey(privateKeyPem);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${b64urlBuf(sig)}`;
}

// ── GitHub API calls ──────────────────────────────────────────────────────────

const UA = "CodeToPost/1.0";

async function ghFetch(url: string, token: string, opts: RequestInit = {}): Promise<Response> {
  return fetch(url, {
    ...opts,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github.v3+json",
      "User-Agent": UA,
      ...(opts.headers ?? {}),
    },
  });
}

export async function getAppSlug(appId: string, privateKeyPem: string): Promise<string> {
  const jwt = await createGitHubJWT(appId, privateKeyPem);
  const res = await ghFetch("https://api.github.com/app", jwt);
  const text = await res.text();
  if (!res.ok) throw new Error(`GitHub /app returned ${res.status}: ${text.slice(0, 200)}`);
  const data = JSON.parse(text) as { slug: string };
  if (!data.slug) throw new Error(`GitHub /app response has no slug field: ${text.slice(0, 200)}`);
  return data.slug;
}

export async function getInstallationToken(
  appId: string,
  privateKeyPem: string,
  installationId: string
): Promise<string> {
  const jwt = await createGitHubJWT(appId, privateKeyPem);
  const res = await ghFetch(
    `https://api.github.com/app/installations/${installationId}/access_tokens`,
    jwt,
    { method: "POST" }
  );
  const data = await res.json() as { token: string };
  return data.token;
}

export async function listInstallationRepos(token: string): Promise<GitHubRepo[]> {
  const all: GitHubRepo[] = [];
  let page = 1;
  while (true) {
    const res = await ghFetch(
      `https://api.github.com/installation/repositories?per_page=100&page=${page}`,
      token
    );
    const data = await res.json() as { repositories: GitHubRepo[]; total_count: number };
    const batch = data.repositories ?? [];
    all.push(...batch);
    if (all.length >= data.total_count || batch.length < 100) break;
    page++;
  }
  return all;
}

export async function getRecentCommits(
  token: string,
  owner: string,
  repo: string,
  limit = 10
): Promise<GitHubCommit[]> {
  const res = await ghFetch(
    `https://api.github.com/repos/${owner}/${repo}/commits?per_page=${limit}`,
    token
  );
  const data = await res.json() as GitHubCommit[];
  return Array.isArray(data) ? data : [];
}

export async function getCommitDetail(
  token: string,
  owner: string,
  repo: string,
  sha: string
): Promise<GitHubCommitDetail> {
  const res = await ghFetch(
    `https://api.github.com/repos/${owner}/${repo}/commits/${sha}`,
    token
  );
  return res.json() as Promise<GitHubCommitDetail>;
}

// ── Types ─────────────────────────────────────────────────────────────────────

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  owner: { login: string };
  private: boolean;
  description: string | null;
}

export interface GitHubCommit {
  sha: string;
  commit: {
    message: string;
    author: { name: string; date: string };
  };
}

export interface GitHubCommitDetail extends GitHubCommit {
  files: Array<{
    filename: string;
    status: string;
    additions: number;
    deletions: number;
    patch?: string;
  }>;
}
