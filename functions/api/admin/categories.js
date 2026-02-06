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
        const categories = await dbAll(
            db,
            'SELECT id, name, type FROM categories ORDER BY name ASC',
        );
        return json({ ok: true, categories });
    }

    let body;
    try {
        body = await request.json();
    } catch {
        return json({ ok: false, error: 'invalid_json' }, 400);
    }

    if (request.method === 'POST') {
        const name = typeof body?.name === 'string' ? body.name.trim() : '';
        const type = typeof body?.type === 'string' ? body.type.trim() : 'classic';
        if (!name) return json({ ok: false, error: 'name_required' }, 400);
        try {
            await dbRun(db, 'INSERT INTO categories(name, type) VALUES(?, ?)', [name, type]);
        } catch {
            return json({ ok: false, error: 'insert_failed' }, 400);
        }
        const cat = await dbFirst(db, 'SELECT id, name, type FROM categories WHERE name = ?', [name]);
        return json({ ok: true, category: cat }, 201);
    }

    if (request.method === 'PUT') {
        const id = Number(body?.id);
        const name = typeof body?.name === 'string' ? body.name.trim() : '';
        const type = typeof body?.type === 'string' ? body.type.trim() : '';
        if (!Number.isFinite(id)) return json({ ok: false, error: 'id_required' }, 400);
        if (!name) return json({ ok: false, error: 'name_required' }, 400);
        if (!type) return json({ ok: false, error: 'type_required' }, 400);
        await dbRun(db, 'UPDATE categories SET name = ?, type = ? WHERE id = ?', [name, type, id]);
        const cat = await dbFirst(db, 'SELECT id, name, type FROM categories WHERE id = ?', [id]);
        return json({ ok: true, category: cat });
    }

    if (request.method === 'DELETE') {
        const id = Number(body?.id);
        if (!Number.isFinite(id)) return json({ ok: false, error: 'id_required' }, 400);
        await dbRun(db, 'UPDATE levels SET category_id = NULL WHERE category_id = ?', [id]);
        await dbRun(db, 'DELETE FROM categories WHERE id = ?', [id]);
        return json({ ok: true });
    }

    return json({ ok: false, error: 'method_not_allowed' }, 405);
}
