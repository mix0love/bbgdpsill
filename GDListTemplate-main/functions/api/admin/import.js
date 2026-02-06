import { dbAll, dbFirst, dbRun, invariantDb } from '../../_lib/db.js';

function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

async function fetchLocalJson(request, path) {
    const url = new URL(path, request.url);
    const res = await fetch(url.toString());
    if (!res.ok) {
        throw new Error(`fetch_failed:${path}`);
    }
    return await res.json();
}

export async function onRequestPost(context) {
    const { request, env } = context;

    let db;
    try {
        db = invariantDb(env);
    } catch {
        return json({ ok: false, error: 'db_not_configured' }, 500);
    }

    let body;
    try {
        body = await request.json();
    } catch {
        body = {};
    }

    const wipe = !!body?.wipe;

    try {
        if (wipe) {
            await dbRun(db, 'DELETE FROM records');
            await dbRun(db, 'DELETE FROM levels');
            await dbRun(db, 'DELETE FROM categories');
            await dbRun(db, 'DELETE FROM players');
        }

        const list = await fetchLocalJson(request, '/data/_list.json');
        if (!Array.isArray(list)) {
            return json({ ok: false, error: 'invalid_list_json' }, 400);
        }

        // cache categories
        const catRows = await dbAll(db, 'SELECT id, name, type FROM categories');
        const catMap = new Map(catRows.map((c) => [String(c.name).toLowerCase(), c]));

        let imported = 0;
        const errors = [];

        for (let i = 0; i < list.length; i++) {
            const path = list[i];
            if (typeof path !== 'string' || !path) continue;

            let level;
            try {
                level = await fetchLocalJson(request, `/data/${path}.json`);
            } catch (e) {
                errors.push(String(e?.message || path));
                continue;
            }

            const rank = i + 1;
            const name = typeof level?.name === 'string' ? level.name.trim() : path;
            const gd_id = level?.id === undefined || level?.id === null ? null : Number(level.id);
            const author = typeof level?.author === 'string' ? level.author.trim() : null;
            const creators = Array.isArray(level?.creators)
                ? level.creators.map((x) => String(x)).filter(Boolean)
                : [];
            const verifier = typeof level?.verifier === 'string' ? level.verifier.trim() : null;
            const verification = typeof level?.verification === 'string' ? level.verification.trim() : null;
            const showcase = typeof level?.showcase === 'string' ? level.showcase.trim() : null;
            const percentToQualify = Number(level?.percentToQualify ?? 100);
            const password = typeof level?.password === 'string' ? level.password.trim() : null;
            const is_platformer = level?.isPlatformer ? 1 : 0;

            // Optional category support if present in JSON
            let category_id = null;
            const categoryName = typeof level?.category === 'string' ? level.category.trim() : '';
            if (categoryName) {
                const key = categoryName.toLowerCase();
                let cat = catMap.get(key);
                if (!cat) {
                    const type = is_platformer ? 'platformer' : 'classic';
                    await dbRun(db, 'INSERT INTO categories(name, type) VALUES(?, ?)', [categoryName, type]);
                    cat = await dbFirst(db, 'SELECT id, name, type FROM categories WHERE name = ?', [categoryName]);
                    catMap.set(key, cat);
                }
                category_id = cat?.id ?? null;
            }

            // Upsert by rank
            const existing = await dbFirst(db, 'SELECT id FROM levels WHERE rank = ?', [rank]);
            if (existing) {
                await dbRun(
                    db,
                    `UPDATE levels SET
                        gd_id = ?,
                        name = ?,
                        author = ?,
                        creators_json = ?,
                        verifier = ?,
                        verification = ?,
                        showcase = ?,
                        percent_to_qualify = ?,
                        password = ?,
                        category_id = ?,
                        is_platformer = ?,
                        updated_at = unixepoch()
                    WHERE id = ?`,
                    [
                        Number.isFinite(gd_id) ? gd_id : null,
                        name,
                        author,
                        JSON.stringify(creators),
                        verifier,
                        verification,
                        showcase,
                        Number.isFinite(percentToQualify) ? percentToQualify : 100,
                        password,
                        category_id,
                        is_platformer,
                        existing.id,
                    ],
                );
            } else {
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
                        category_id,
                        is_platformer,
                    ],
                );
            }

            const lvlRow = await dbFirst(db, 'SELECT id FROM levels WHERE rank = ?', [rank]);
            if (!lvlRow) continue;

            // Replace records for this level
            await dbRun(db, 'DELETE FROM records WHERE level_id = ?', [lvlRow.id]);

            const records = Array.isArray(level?.records) ? level.records : [];
            for (const r of records) {
                const user = typeof r?.user === 'string' ? r.user.trim() : '';
                if (!user) continue;
                const link = typeof r?.link === 'string' ? r.link.trim() : null;
                const hz = r?.hz === undefined || r?.hz === null ? null : Number(r.hz);
                const mobile = r?.mobile ? 1 : 0;

                // Platformer support if record has timeMs
                const time_ms = r?.timeMs === undefined || r?.timeMs === null ? null : Number(r.timeMs);
                const percent = r?.percent === undefined || r?.percent === null ? null : Number(r.percent);

                await dbRun(
                    db,
                    'INSERT INTO records(level_id, user, link, percent, time_ms, hz, mobile) VALUES(?, ?, ?, ?, ?, ?, ?)',
                    [
                        lvlRow.id,
                        user,
                        link,
                        Number.isFinite(percent) ? percent : null,
                        Number.isFinite(time_ms) ? time_ms : null,
                        Number.isFinite(hz) ? hz : null,
                        mobile,
                    ],
                );
            }

            imported++;
        }

        return json({ ok: true, imported, errors });
    } catch (e) {
        return json({ ok: false, error: 'import_failed', details: String(e?.message || e) }, 500);
    }
}
