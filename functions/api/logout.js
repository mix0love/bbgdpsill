import { makeCookieHeader } from '../_lib/auth.js';

export async function onRequestPost() {
    const cookie = makeCookieHeader('tgbg_session', '', {
        httpOnly: true,
        secure: true,
        sameSite: 'Lax',
        path: '/',
        maxAge: 0,
        expires: new Date(0),
    });

    return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: {
            'Content-Type': 'application/json',
            'Set-Cookie': cookie,
        },
    });
}
