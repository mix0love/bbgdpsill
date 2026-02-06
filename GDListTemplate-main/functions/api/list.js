import { dbAll, invariantDb } from '../_lib/db.js';

function parseCreators(creatorsJson) {
    try {
        const val = JSON.parse(creatorsJson || '[]');
        return Array.isArray(val) ? val : [];
    } catch {
        return [];
    }
}

export async function onRequestGet(context) {
    const { env } = context;

    let db;
    try {
        db = invariantDb(env);
    } catch {
        return new Response(JSON.stringify({ ok: false, error: 'db_not_configured' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
        });
    }

    const levels = await dbAll(
        db,
        `SELECT 
            l.id as level_pk,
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
            l.is_platformer,
            c.name as category
        FROM levels l
        LEFT JOIN categories c ON c.id = l.category_id
        ORDER BY l.rank ASC`,
    );

    const records = await dbAll(
        db,
        `SELECT 
            r.id,
            r.level_id,
            r.user,
            r.link,
            r.percent,
            r.time_ms,
            r.hz,
            r.mobile
        FROM records r`,
    );

    const recordsByLevel = new Map();
    for (const r of records) {
        const arr = recordsByLevel.get(r.level_id) || [];
        arr.push({
            user: r.user,
            link: r.link,
            percent: r.percent,
            timeMs: r.time_ms,
            hz: r.hz,
            mobile: !!r.mobile,
        });
        recordsByLevel.set(r.level_id, arr);
    }

    const out = levels.map((l) => {
        const recs = recordsByLevel.get(l.level_pk) || [];
        if (l.is_platformer) {
            recs.sort((a, b) => {
                const at = typeof a.timeMs === 'number' ? a.timeMs : Number.POSITIVE_INFINITY;
                const bt = typeof b.timeMs === 'number' ? b.timeMs : Number.POSITIVE_INFINITY;
                return at - bt;
            });
        } else {
            recs.sort((a, b) => (b.percent || 0) - (a.percent || 0));
        }

        return {
            id: l.gd_id,
            name: l.name,
            author: l.author,
            creators: parseCreators(l.creators_json),
            verifier: l.verifier,
            verification: l.verification,
            showcase: l.showcase,
            percentToQualify: l.percent_to_qualify,
            password: l.password,
            isPlatformer: !!l.is_platformer,
            category: l.category || null,
            records: recs,
        };
    });

    return new Response(JSON.stringify({ ok: true, levels: out }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
    });
}
