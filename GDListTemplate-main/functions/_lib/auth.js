function base64UrlEncode(bytes) {
    let str = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        str += String.fromCharCode(bytes[i]);
    }
    return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecodeToBytes(b64url) {
    const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '==='.slice((b64.length + 3) % 4);
    const str = atob(padded);
    const bytes = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) {
        bytes[i] = str.charCodeAt(i);
    }
    return bytes;
}

async function hmacSign(secret, data) {
    const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
    );
    const sig = await crypto.subtle.sign('HMAC', key, data);
    return new Uint8Array(sig);
}

function timingSafeEqual(a, b) {
    if (a.length !== b.length) return false;
    let res = 0;
    for (let i = 0; i < a.length; i++) {
        res |= a[i] ^ b[i];
    }
    return res === 0;
}

function bytesFromUtf8(str) {
    return new TextEncoder().encode(str);
}

export function decodeBase64UrlToBytes(b64url) {
    return base64UrlDecodeToBytes(b64url);
}

export function encodeBytesToBase64Url(bytes) {
    return base64UrlEncode(bytes);
}

export async function derivePasswordHashBase64Url({
    password,
    salt,
    iterations = 150000,
}) {
    const keyMaterial = await crypto.subtle.importKey(
        'raw',
        bytesFromUtf8(password),
        'PBKDF2',
        false,
        ['deriveBits'],
    );

    const bits = await crypto.subtle.deriveBits(
        {
            name: 'PBKDF2',
            salt: bytesFromUtf8(salt),
            iterations,
            hash: 'SHA-256',
        },
        keyMaterial,
        256,
    );

    return base64UrlEncode(new Uint8Array(bits));
}

export function getCookie(request, name) {
    const cookie = request.headers.get('Cookie') || '';
    const parts = cookie.split(';').map((p) => p.trim());
    for (const part of parts) {
        if (!part) continue;
        const eq = part.indexOf('=');
        if (eq === -1) continue;
        const k = part.slice(0, eq).trim();
        if (k !== name) continue;
        return part.slice(eq + 1);
    }
    return null;
}

export function makeCookieHeader(name, value, opts = {}) {
    const {
        httpOnly = true,
        secure = true,
        sameSite = 'Lax',
        path = '/',
        maxAge,
        expires,
    } = opts;

    const parts = [`${name}=${value}`];
    if (path) parts.push(`Path=${path}`);
    if (httpOnly) parts.push('HttpOnly');
    if (secure) parts.push('Secure');
    if (sameSite) parts.push(`SameSite=${sameSite}`);
    if (typeof maxAge === 'number') parts.push(`Max-Age=${maxAge}`);
    if (expires instanceof Date) parts.push(`Expires=${expires.toUTCString()}`);
    return parts.join('; ');
}

export async function createSessionCookie({ sessionSecret, ttlSeconds = 60 * 60 * 24 * 7 }) {
    const now = Math.floor(Date.now() / 1000);
    const payload = {
        iat: now,
        exp: now + ttlSeconds,
    };
    const payloadBytes = new TextEncoder().encode(JSON.stringify(payload));
    const payloadB64 = base64UrlEncode(payloadBytes);
    const sigBytes = await hmacSign(sessionSecret, new TextEncoder().encode(payloadB64));
    const sigB64 = base64UrlEncode(sigBytes);
    return `${payloadB64}.${sigB64}`;
}

export async function verifySessionCookie({ sessionSecret, cookieValue }) {
    if (!cookieValue) return { ok: false, reason: 'missing' };
    const dot = cookieValue.indexOf('.');
    if (dot === -1) return { ok: false, reason: 'format' };

    const payloadB64 = cookieValue.slice(0, dot);
    const sigB64 = cookieValue.slice(dot + 1);

    const expectedSig = await hmacSign(sessionSecret, new TextEncoder().encode(payloadB64));
    const gotSig = base64UrlDecodeToBytes(sigB64);

    if (!timingSafeEqual(new Uint8Array(expectedSig), gotSig)) {
        return { ok: false, reason: 'signature' };
    }

    let payload;
    try {
        const payloadBytes = base64UrlDecodeToBytes(payloadB64);
        payload = JSON.parse(new TextDecoder().decode(payloadBytes));
    } catch {
        return { ok: false, reason: 'payload' };
    }

    const now = Math.floor(Date.now() / 1000);
    if (!payload?.exp || typeof payload.exp !== 'number') {
        return { ok: false, reason: 'exp' };
    }
    if (payload.exp <= now) {
        return { ok: false, reason: 'expired' };
    }

    return { ok: true, payload };
}
