import { dbAll, dbFirst, dbRun, invariantDb } from '../../_lib/db.js';

function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

export async function onRequest(context) {
    const { request, env } = context;
    let db;
    try {
        db = invariantDb(env);
    } catch {
        return json({ ok: false, error: 'db_not_configured' }, 500);
    }

    if (request.method === 'GET') {
        const players = await dbAll(
            db,
            'SELECT name, link, country FROM players ORDER BY name ASC',
        );
        return json({ ok: true, players });
    }

    let body;
    try {
        body = await request.json();
    } catch {
        return json({ ok: false, error: 'invalid_json' }, 400);
    }

    if (request.method === 'POST') {
        const name = typeof body?.name === 'string' ? body.name.trim() : '';
        const link = typeof body?.link === 'string' ? body.link.trim() : null;
        const country = typeof body?.country === 'string' ? body.country.trim() : null;
        if (!name) return json({ ok: false, error: 'name_required' }, 400);
        try {
            await dbRun(db, 'INSERT INTO players(name, link, country) VALUES(?, ?, ?)', [name, link, country]);
        } catch {
            return json({ ok: false, error: 'insert_failed' }, 400);
        }
        const player = await dbFirst(db, 'SELECT name, link, country FROM players WHERE name = ?', [name]);
        return json({ ok: true, player }, 201);
    }

    if (request.method === 'PUT') {
        const name = typeof body?.name === 'string' ? body.name.trim() : '';
        const link = typeof body?.link === 'string' ? body.link.trim() : null;
        const country = typeof body?.country === 'string' ? body.country.trim() : null;
        if (!name) return json({ ok: false, error: 'name_required' }, 400);
        await dbRun(db, 'UPDATE players SET link = ?, country = ? WHERE name = ?', [link, country, name]);
        const player = await dbFirst(db, 'SELECT name, link, country FROM players WHERE name = ?', [name]);
        return json({ ok: true, player });
    }

    if (request.method === 'DELETE') {
        const name = typeof body?.name === 'string' ? body.name.trim() : '';
        if (!name) return json({ ok: false, error: 'name_required' }, 400);
        await dbRun(db, 'DELETE FROM players WHERE name = ?', [name]);
        return json({ ok: true });
    }

    return json({ ok: false, error: 'method_not_allowed' }, 405);
}
