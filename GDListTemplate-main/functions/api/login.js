import {
    createSessionCookie,
    derivePasswordHashBase64Url,
    makeCookieHeader,
} from '../_lib/auth.js';
import { dbAll, dbRun, invariantDb } from '../_lib/db.js';

export async function onRequestPost(context) {
    const { request, env } = context;

    let body;
    try {
        body = await request.json();
    } catch {
        return new Response(JSON.stringify({ ok: false, error: 'invalid_json' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
        });
    }

    const password = typeof body?.password === 'string' ? body.password : '';

    // Rate limit (best-effort). If DB isn't configured yet, skip limiting.
    try {
        const db = invariantDb(env);
        const ip =
            request.headers.get('CF-Connecting-IP') ||
            request.headers.get('X-Forwarded-For') ||
            'unknown';
        const now = Math.floor(Date.now() / 1000);
        const windowSeconds = 10 * 60;
        const limit = 10;

        const rows = await dbAll(
            db,
            'SELECT COUNT(*) as cnt FROM login_attempts WHERE ip = ? AND created_at > ?',
            [ip, now - windowSeconds],
        );
        const cnt = Number(rows?.[0]?.cnt ?? 0);
        if (cnt >= limit) {
            return new Response(JSON.stringify({ ok: false, error: 'rate_limited' }), {
                status: 429,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        await dbRun(db, 'INSERT INTO login_attempts(ip) VALUES (?)', [ip]);
    } catch {
        // ignore
    }

    if (!env.ADMIN_PASSWORD_HASH || !env.ADMIN_PASSWORD_SALT || !env.SESSION_SECRET) {
        return new Response(JSON.stringify({ ok: false, error: 'server_not_configured' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
        });
    }

    const iterationsRaw = env.ADMIN_PASSWORD_ITERATIONS;
    const iterations = iterationsRaw ? Number(iterationsRaw) : undefined;
    if (iterationsRaw && (!Number.isFinite(iterations) || iterations <= 0)) {
        return new Response(JSON.stringify({ ok: false, error: 'server_not_configured' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
        });
    }

    const deriveOpts = {
        password,
        salt: env.ADMIN_PASSWORD_SALT,
    };
    if (iterations) {
        deriveOpts.iterations = iterations;
    }
    const hash = await derivePasswordHashBase64Url(deriveOpts);

    if (hash !== env.ADMIN_PASSWORD_HASH) {
        return new Response(JSON.stringify({ ok: false, error: 'invalid_credentials' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
        });
    }

    const cookieValue = await createSessionCookie({ sessionSecret: env.SESSION_SECRET });
    const cookie = makeCookieHeader('tgbg_session', cookieValue, {
        httpOnly: true,
        secure: true,
        sameSite: 'Lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
    });

    return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: {
            'Content-Type': 'application/json',
            'Set-Cookie': cookie,
        },
    });
}
