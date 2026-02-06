import { dbAll, dbFirst, dbRun, invariantDb } from '../../_lib/db.js';

function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

function parseCreators(value) {
    if (Array.isArray(value)) {
        return value.map((v) => String(v)).filter(Boolean);
    }
    if (typeof value === 'string') {
        const parts = value
            .split(',')
            .map((p) => p.trim())
            .filter(Boolean);
        return parts;
    }
    return [];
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
        const levels = await dbAll(
            db,
            `SELECT 
                l.id,
                l.rank,
                l.gd_id,
                l.name,
                l.author,
                l.creators_json,
                l.verifier,
                l.verification,
                l.showcase,
                l.percent_to_qualify,
                l.password,
                l.category_id,
                l.is_platformer
            FROM levels l
            ORDER BY l.rank ASC`,
        );
        return json({ ok: true, levels });
    }

    let body;
    try {
        body = await request.json();
    } catch {
        return json({ ok: false, error: 'invalid_json' }, 400);
    }

    if (request.method === 'POST') {
        const rank = Number(body?.rank);
        const name = typeof body?.name === 'string' ? body.name.trim() : '';
        if (!Number.isFinite(rank) || rank <= 0) return json({ ok: false, error: 'rank_required' }, 400);
        if (!name) return json({ ok: false, error: 'name_required' }, 400);

        const gdId = body?.gdId ?? body?.id;
        const gd_id = gdId === null || gdId === undefined || gdId === '' ? null : Number(gdId);
        const author = typeof body?.author === 'string' ? body.author.trim() : null;
        const creators = parseCreators(body?.creators);
        const verifier = typeof body?.verifier === 'string' ? body.verifier.trim() : null;
        const verification = typeof body?.verification === 'string' ? body.verification.trim() : null;
        const showcase = typeof body?.showcase === 'string' ? body.showcase.trim() : null;
        const percentToQualify = Number(body?.percentToQualify ?? body?.percent_to_qualify ?? 100);
        const password = typeof body?.password === 'string' ? body.password.trim() : null;
        const categoryIdRaw = body?.categoryId ?? body?.category_id;
        const category_id = categoryIdRaw === null || categoryIdRaw === undefined || categoryIdRaw === '' ? null : Number(categoryIdRaw);
        const is_platformer = body?.isPlatformer ? 1 : body?.is_platformer ? 1 : 0;

        // shift ranks down to make room
        await dbRun(db, 'UPDATE levels SET rank = rank + 1 WHERE rank >= ?', [rank]);

        await dbRun(
            db,
            `INSERT INTO levels(
                rank, gd_id, name, author, creators_json, verifier, verification, showcase, percent_to_qualify, password, category_id, is_platformer, updated_at
            ) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, unixepoch())`,
            [
                rank,
                Number.isFinite(gd_id) ? gd_id : null,
                name,
                author,
                JSON.stringify(creators),
                verifier,
                verification,
                showcase,
                Number.isFinite(percentToQualify) ? percentToQualify : 100,
                password,
                Number.isFinite(category_id) ? category_id : null,
                is_platformer,
            ],
        );

        const level = await dbFirst(db, 'SELECT * FROM levels WHERE rank = ?', [rank]);
        return json({ ok: true, level }, 201);
    }

    if (request.method === 'PUT') {
        const id = Number(body?.id);
        if (!Number.isFinite(id)) return json({ ok: false, error: 'id_required' }, 400);

        const existing = await dbFirst(db, 'SELECT id, rank FROM levels WHERE id = ?', [id]);
        if (!existing) return json({ ok: false, error: 'not_found' }, 404);

        const newRank = body?.rank === undefined ? existing.rank : Number(body.rank);
        if (!Number.isFinite(newRank) || newRank <= 0) return json({ ok: false, error: 'rank_invalid' }, 400);

        // If rank changed, shift others
        if (newRank !== existing.rank) {
            if (newRank > existing.rank) {
                await dbRun(db, 'UPDATE levels SET rank = rank - 1 WHERE rank > ? AND rank <= ?', [existing.rank, newRank]);
            } else {
                await dbRun(db, 'UPDATE levels SET rank = rank + 1 WHERE rank >= ? AND rank < ?', [newRank, existing.rank]);
            }
        }

        const name = typeof body?.name === 'string' ? body.name.trim() : null;
        const gdId = body?.gdId ?? body?.gd_id;
        const gd_id = gdId === null || gdId === undefined || gdId === '' ? null : Number(gdId);
        const author = typeof body?.author === 'string' ? body.author.trim() : null;
        const creators = body?.creators === undefined ? undefined : parseCreators(body.creators);
        const verifier = typeof body?.verifier === 'string' ? body.verifier.trim() : null;
        const verification = typeof body?.verification === 'string' ? body.verification.trim() : null;
        const showcase = typeof body?.showcase === 'string' ? body.showcase.trim() : null;
        const percentToQualify = body?.percentToQualify === undefined ? undefined : Number(body.percentToQualify);
        const password = typeof body?.password === 'string' ? body.password.trim() : null;
        const categoryIdRaw = body?.categoryId ?? body?.category_id;
        const category_id = categoryIdRaw === undefined ? undefined : (categoryIdRaw === null || categoryIdRaw === '' ? null : Number(categoryIdRaw));
        const is_platformer = body?.isPlatformer === undefined ? undefined : (body.isPlatformer ? 1 : 0);

        const updates = [];
        const params = [];

        updates.push('rank = ?');
        params.push(newRank);

        if (name !== null) {
            updates.push('name = ?');
            params.push(name);
        }
        if (gdId !== undefined) {
            updates.push('gd_id = ?');
            params.push(Number.isFinite(gd_id) ? gd_id : null);
        }
        if (author !== null) {
            updates.push('author = ?');
            params.push(author);
        }
        if (creators !== undefined) {
            updates.push('creators_json = ?');
            params.push(JSON.stringify(creators));
        }
        if (verifier !== null) {
            updates.push('verifier = ?');
            params.push(verifier);
        }
        if (verification !== null) {
            updates.push('verification = ?');
            params.push(verification);
        }
        if (showcase !== null) {
            updates.push('showcase = ?');
            params.push(showcase);
        }
        if (percentToQualify !== undefined) {
            updates.push('percent_to_qualify = ?');
            params.push(Number.isFinite(percentToQualify) ? percentToQualify : 100);
        }
        if (password !== null) {
            updates.push('password = ?');
            params.push(password);
        }
        if (category_id !== undefined) {
            updates.push('category_id = ?');
            params.push(Number.isFinite(category_id) ? category_id : null);
        }
        if (is_platformer !== undefined) {
            updates.push('is_platformer = ?');
            params.push(is_platformer);
        }

        updates.push('updated_at = unixepoch()');

        params.push(id);

        await dbRun(db, `UPDATE levels SET ${updates.join(', ')} WHERE id = ?`, params);
        const level = await dbFirst(db, 'SELECT * FROM levels WHERE id = ?', [id]);
        return json({ ok: true, level });
    }

    if (request.method === 'DELETE') {
        const id = Number(body?.id);
        if (!Number.isFinite(id)) return json({ ok: false, error: 'id_required' }, 400);
        const existing = await dbFirst(db, 'SELECT id, rank FROM levels WHERE id = ?', [id]);
        if (!existing) return json({ ok: false, error: 'not_found' }, 404);

        await dbRun(db, 'DELETE FROM records WHERE level_id = ?', [id]);
        await dbRun(db, 'DELETE FROM levels WHERE id = ?', [id]);
        await dbRun(db, 'UPDATE levels SET rank = rank - 1 WHERE rank > ?', [existing.rank]);
        return json({ ok: true });
    }

    return json({ ok: false, error: 'method_not_allowed' }, 405);
}
