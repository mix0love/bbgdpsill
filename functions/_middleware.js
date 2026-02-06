import { getCookie, verifySessionCookie } from './_lib/auth.js';

export async function onRequest(context) {
    const { request, env, next } = context;
    const url = new URL(request.url);

    if (!url.pathname.startsWith('/api/admin')) {
        return next();
    }

    if (!env.SESSION_SECRET) {
        return new Response(JSON.stringify({ ok: false, error: 'server_not_configured' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
        });
    }

    const cookieValue = getCookie(request, 'tgbg_session');
    const verified = await verifySessionCookie({
        sessionSecret: env.SESSION_SECRET,
        cookieValue,
    });

    if (!verified.ok) {
        return new Response(JSON.stringify({ ok: false, error: 'unauthorized' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
        });
    }

    return next();
}
