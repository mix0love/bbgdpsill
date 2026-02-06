export function invariantDb(env) {
    if (!env?.DB) {
        throw new Error('D1 binding DB is missing');
    }
    return env.DB;
}

export async function dbAll(db, sql, params = []) {
    const res = await db.prepare(sql).bind(...params).all();
    return res.results || [];
}

export async function dbFirst(db, sql, params = []) {
    const res = await db.prepare(sql).bind(...params).first();
    return res || null;
}

export async function dbRun(db, sql, params = []) {
    return await db.prepare(sql).bind(...params).run();
}
