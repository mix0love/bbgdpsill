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
        const levelId = request.url ? new URL(request.url).searchParams.get('levelId') : null;
        if (levelId) {
            const records = await dbAll(
                db,
                'SELECT id, level_id, user, link, percent, time_ms, hz, mobile FROM records WHERE level_id = ? ORDER BY id DESC',
                [Number(levelId)],
            );
            return json({ ok: true, records });
        }
        const records = await dbAll(
            db,
            'SELECT id, level_id, user, link, percent, time_ms, hz, mobile FROM records ORDER BY id DESC',
        );
        return json({ ok: true, records });
    }

    let body;
    try {
        body = await request.json();
    } catch {
        return json({ ok: false, error: 'invalid_json' }, 400);
    }

    if (request.method === 'POST') {
        const levelId = Number(body?.levelId ?? body?.level_id);
        const user = typeof body?.user === 'string' ? body.user.trim() : '';
        if (!Number.isFinite(levelId)) return json({ ok: false, error: 'levelId_required' }, 400);
        if (!user) return json({ ok: false, error: 'user_required' }, 400);

        const link = typeof body?.link === 'string' ? body.link.trim() : null;
        const percentRaw = body?.percent;
        const timeRaw = body?.timeMs ?? body?.time_ms;
        const hzRaw = body?.hz;
        const mobile = body?.mobile ? 1 : 0;

        const percent = percentRaw === null || percentRaw === undefined || percentRaw === '' ? null : Number(percentRaw);
        const time_ms = timeRaw === null || timeRaw === undefined || timeRaw === '' ? null : Number(timeRaw);
        const hz = hzRaw === null || hzRaw === undefined || hzRaw === '' ? null : Number(hzRaw);

        await dbRun(
            db,
            'INSERT INTO records(level_id, user, link, percent, time_ms, hz, mobile) VALUES(?, ?, ?, ?, ?, ?, ?)',
            [levelId, user, link, Number.isFinite(percent) ? percent : null, Number.isFinite(time_ms) ? time_ms : null, Number.isFinite(hz) ? hz : null, mobile],
        );
        const record = await dbFirst(db, 'SELECT * FROM records WHERE level_id = ? ORDER BY id DESC LIMIT 1', [levelId]);
        return json({ ok: true, record }, 201);
    }

    if (request.method === 'PUT') {
        const id = Number(body?.id);
        if (!Number.isFinite(id)) return json({ ok: false, error: 'id_required' }, 400);

        const record = await dbFirst(db, 'SELECT id FROM records WHERE id = ?', [id]);
        if (!record) return json({ ok: false, error: 'not_found' }, 404);

        const user = typeof body?.user === 'string' ? body.user.trim() : null;
        const link = typeof body?.link === 'string' ? body.link.trim() : null;
        const percentRaw = body?.percent;
        const timeRaw = body?.timeMs ?? body?.time_ms;
        const hzRaw = body?.hz;
        const mobileRaw = body?.mobile;

        const updates = [];
        const params = [];

        if (user !== null) {
            updates.push('user = ?');
            params.push(user);
        }
        if (link !== null) {
            updates.push('link = ?');
            params.push(link);
        }
        if (percentRaw !== undefined) {
            const percent = percentRaw === null || percentRaw === '' ? null : Number(percentRaw);
            updates.push('percent = ?');
            params.push(Number.isFinite(percent) ? percent : null);
        }
        if (timeRaw !== undefined) {
            const time_ms = timeRaw === null || timeRaw === '' ? null : Number(timeRaw);
            updates.push('time_ms = ?');
            params.push(Number.isFinite(time_ms) ? time_ms : null);
        }
        if (hzRaw !== undefined) {
            const hz = hzRaw === null || hzRaw === '' ? null : Number(hzRaw);
            updates.push('hz = ?');
            params.push(Number.isFinite(hz) ? hz : null);
        }
        if (mobileRaw !== undefined) {
            updates.push('mobile = ?');
            params.push(mobileRaw ? 1 : 0);
        }

        if (updates.length === 0) {
            return json({ ok: true });
        }

        params.push(id);
        await dbRun(db, `UPDATE records SET ${updates.join(', ')} WHERE id = ?`, params);
        const updated = await dbFirst(db, 'SELECT * FROM records WHERE id = ?', [id]);
        return json({ ok: true, record: updated });
    }

    if (request.method === 'DELETE') {
        const id = Number(body?.id);
        if (!Number.isFinite(id)) return json({ ok: false, error: 'id_required' }, 400);
        await dbRun(db, 'DELETE FROM records WHERE id = ?', [id]);
        return json({ ok: true });
    }

    return json({ ok: false, error: 'method_not_allowed' }, 405);
}
