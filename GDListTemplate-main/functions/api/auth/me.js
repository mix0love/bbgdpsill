import { getCookie, verifySessionCookie } from '../../_lib/auth.js';

export async function onRequestGet(context) {
    const { request, env } = context;

    if (!env.SESSION_SECRET) {
        return new Response(JSON.stringify({ ok: false, error: 'server_not_configured' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
        });
    }

    const cookieValue = getCookie(request, 'tgbg_session');
    const res = await verifySessionCookie({
        sessionSecret: env.SESSION_SECRET,
        cookieValue,
    });

    return new Response(
        JSON.stringify({ ok: true, authenticated: res.ok }),
        {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        },
    );
}
