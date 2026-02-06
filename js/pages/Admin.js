import Spinner from '../components/Spinner.js';
import Btn from '../components/Btn.js';

async function api(path, opts = {}) {
    const res = await fetch(path, {
        headers: {
            'Content-Type': 'application/json',
            ...(opts.headers || {}),
        },
        credentials: 'include',
        ...opts,
    });

    let body = null;
    try {
        body = await res.json();
    } catch {
        body = null;
    }

    return { res, body };
}

function formatCreators(val) {
    try {
        const arr = JSON.parse(val || '[]');
        if (!Array.isArray(arr)) return '';
        return arr.join(', ');
    } catch {
        return '';
    }
}

export default {
    components: { Spinner, Btn },
    template: `
        <main class="page-admin">
            <div class="admin-container">
                <h1>Admin Panel</h1>

                <div v-if="loading" class="admin-loading">
                    <Spinner></Spinner>
                </div>

                <div v-else>
                    <div v-if="!authenticated" class="admin-login">
                        <h2>Login</h2>
                        <form @submit.prevent="onLogin" class="admin-form">
                            <label class="type-title-sm">Password</label>
                            <input type="password" v-model="password" autocomplete="current-password" />
                            <Btn>Login</Btn>
                        </form>
                        <p v-if="error" class="admin-error">{{ error }}</p>
                    </div>

                    <div v-else class="admin-authed">
                        <div class="admin-actions">
                            <Btn @click.prevent="reloadAll">Reload</Btn>
                            <Btn @click.prevent="onLogout" style="background-color: var(--color-error);">Logout</Btn>
                        </div>

                        <div class="admin-grid">
                            <section class="admin-section">
                                <h2>Categories</h2>
                                <form class="admin-form" @submit.prevent="createCategory">
                                    <input placeholder="Name" v-model="newCategory.name" />
                                    <select v-model="newCategory.type">
                                        <option value="classic">classic</option>
                                        <option value="platformer">platformer</option>
                                        <option value="challenge">challenge</option>
                                    </select>
                                    <Btn>Add</Btn>
                                </form>
                                <table class="admin-table">
                                    <tr>
                                        <th>Name</th>
                                        <th>Type</th>
                                        <th></th>
                                    </tr>
                                    <tr v-for="c in categories" :key="c.id">
                                        <td><input v-model="c.name" /></td>
                                        <td>
                                            <select v-model="c.type">
                                                <option value="classic">classic</option>
                                                <option value="platformer">platformer</option>
                                                <option value="challenge">challenge</option>
                                            </select>
                                        </td>
                                        <td class="admin-row-actions">
                                            <Btn @click.prevent="saveCategory(c)">Save</Btn>
                                            <Btn @click.prevent="deleteCategory(c)" style="background-color: var(--color-error);">Delete</Btn>
                                        </td>
                                    </tr>
                                </table>
                            </section>

                            <section class="admin-section">
                                <h2>Players</h2>
                                <form class="admin-form" @submit.prevent="createPlayer">
                                    <input placeholder="Name" v-model="newPlayer.name" />
                                    <input placeholder="Link" v-model="newPlayer.link" />
                                    <input placeholder="Country" v-model="newPlayer.country" />
                                    <Btn>Add</Btn>
                                </form>
                                <table class="admin-table">
                                    <tr>
                                        <th>Name</th>
                                        <th>Link</th>
                                        <th>Country</th>
                                        <th></th>
                                    </tr>
                                    <tr v-for="p in players" :key="p.name">
                                        <td><input v-model="p.name" disabled /></td>
                                        <td><input v-model="p.link" /></td>
                                        <td><input v-model="p.country" /></td>
                                        <td class="admin-row-actions">
                                            <Btn @click.prevent="savePlayer(p)">Save</Btn>
                                            <Btn @click.prevent="deletePlayer(p)" style="background-color: var(--color-error);">Delete</Btn>
                                        </td>
                                    </tr>
                                </table>
                            </section>

                            <section class="admin-section admin-section-wide">
                                <h2>Levels</h2>
                                <form class="admin-form admin-form-level" @submit.prevent="createLevel">
                                    <input placeholder="Rank" type="number" min="1" v-model.number="newLevel.rank" />
                                    <input placeholder="Name" v-model="newLevel.name" />
                                    <input placeholder="GD ID" type="number" v-model.number="newLevel.gdId" />
                                    <input placeholder="Author" v-model="newLevel.author" />
                                    <input placeholder="Creators (comma separated)" v-model="newLevel.creators" />
                                    <input placeholder="Verifier" v-model="newLevel.verifier" />
                                    <input placeholder="Verification link" v-model="newLevel.verification" />
                                    <input placeholder="Showcase link (optional)" v-model="newLevel.showcase" />
                                    <input placeholder="Percent to qualify" type="number" min="0" max="100" v-model.number="newLevel.percentToQualify" />
                                    <input placeholder="Password" v-model="newLevel.password" />
                                    <select v-model="newLevel.categoryId">
                                        <option :value="null">No category</option>
                                        <option v-for="c in categories" :value="c.id">{{ c.name }}</option>
                                    </select>
                                    <label class="admin-check">
                                        <input type="checkbox" v-model="newLevel.isPlatformer" />
                                        Platformer
                                    </label>
                                    <Btn>Add</Btn>
                                </form>

                                <div class="admin-levels">
                                    <table class="admin-table">
                                        <tr>
                                            <th>Rank</th>
                                            <th>Name</th>
                                            <th>Type</th>
                                            <th>Category</th>
                                            <th></th>
                                        </tr>
                                        <tr v-for="l in levels" :key="l.id" :class="{ active: selectedLevelId === l.id }">
                                            <td><input type="number" v-model.number="l.rank" style="width: 6rem;" /></td>
                                            <td><input v-model="l.name" /></td>
                                            <td>
                                                <select v-model.number="l.is_platformer">
                                                    <option :value="0">classic</option>
                                                    <option :value="1">platformer</option>
                                                </select>
                                            </td>
                                            <td>
                                                <select v-model="l.category_id">
                                                    <option :value="null">None</option>
                                                    <option v-for="c in categories" :value="c.id">{{ c.name }}</option>
                                                </select>
                                            </td>
                                            <td class="admin-row-actions">
                                                <Btn @click.prevent="selectLevel(l)">Records</Btn>
                                                <Btn @click.prevent="saveLevel(l)">Save</Btn>
                                                <Btn @click.prevent="deleteLevel(l)" style="background-color: var(--color-error);">Delete</Btn>
                                            </td>
                                        </tr>
                                    </table>

                                    <div class="admin-records" v-if="selectedLevel">
                                        <h3>Records for #{{ selectedLevel.rank }} {{ selectedLevel.name }}</h3>

                                        <form class="admin-form admin-form-record" @submit.prevent="createRecord">
                                            <input placeholder="User" v-model="newRecord.user" />
                                            <input placeholder="Link" v-model="newRecord.link" />
                                            <template v-if="selectedLevel.is_platformer">
                                                <input placeholder="Time (ms)" type="number" min="0" v-model.number="newRecord.timeMs" />
                                            </template>
                                            <template v-else>
                                                <input placeholder="Percent" type="number" min="0" max="100" v-model.number="newRecord.percent" />
                                            </template>
                                            <input placeholder="Hz" type="number" v-model.number="newRecord.hz" />
                                            <label class="admin-check">
                                                <input type="checkbox" v-model="newRecord.mobile" />
                                                Mobile
                                            </label>
                                            <Btn>Add</Btn>
                                        </form>

                                        <table class="admin-table">
                                            <tr>
                                                <th>User</th>
                                                <th v-if="selectedLevel.is_platformer">Time (ms)</th>
                                                <th v-else>Percent</th>
                                                <th>Hz</th>
                                                <th>Mobile</th>
                                                <th>Link</th>
                                                <th></th>
                                            </tr>
                                            <tr v-for="r in records" :key="r.id">
                                                <td><input v-model="r.user" /></td>
                                                <td v-if="selectedLevel.is_platformer"><input type="number" v-model.number="r.time_ms" /></td>
                                                <td v-else><input type="number" v-model.number="r.percent" /></td>
                                                <td><input type="number" v-model.number="r.hz" /></td>
                                                <td><input type="checkbox" v-model="r.mobile" /></td>
                                                <td><input v-model="r.link" /></td>
                                                <td class="admin-row-actions">
                                                    <Btn @click.prevent="saveRecord(r)">Save</Btn>
                                                    <Btn @click.prevent="deleteRecord(r)" style="background-color: var(--color-error);">Delete</Btn>
                                                </td>
                                            </tr>
                                        </table>
                                    </div>
                                </div>

                            </section>
                        </div>

                        <p v-if="error" class="admin-error">{{ error }}</p>
                    </div>
                </div>
            </div>
        </main>
    `,
    data: () => ({
        loading: true,
        authenticated: false,
        password: '',
        error: '',
        categories: [],
        players: [],
        levels: [],
        records: [],
        selectedLevelId: null,
        newCategory: { name: '', type: 'classic' },
        newPlayer: { name: '', link: '', country: '' },
        newLevel: {
            rank: 1,
            name: '',
            gdId: null,
            author: '',
            creators: '',
            verifier: '',
            verification: '',
            showcase: '',
            percentToQualify: 100,
            password: '',
            categoryId: null,
            isPlatformer: false,
        },
        newRecord: { user: '', link: '', percent: 100, timeMs: 0, hz: 360, mobile: false },
    }),
    computed: {
        selectedLevel() {
            return this.levels.find((l) => l.id === this.selectedLevelId) || null;
        },
    },
    async mounted() {
        await this.checkAuth();
        if (this.authenticated) {
            await this.reloadAll();
        }
        this.loading = false;
    },
    methods: {
        formatCreators,
        async checkAuth() {
            const { body } = await api('/api/auth/me', { method: 'GET' });
            this.authenticated = !!body?.authenticated;
        },
        async onLogin() {
            this.error = '';
            const { res, body } = await api('/api/login', {
                method: 'POST',
                body: JSON.stringify({ password: this.password }),
            });
            if (!res.ok || !body?.ok) {
                this.error = body?.error || 'login_failed';
                return;
            }
            this.password = '';
            this.authenticated = true;
            await this.reloadAll();
        },
        async onLogout() {
            await api('/api/logout', { method: 'POST', body: '{}' });
            this.authenticated = false;
            this.selectedLevelId = null;
            this.records = [];
        },
        async reloadAll() {
            this.error = '';
            const cats = await api('/api/admin/categories', { method: 'GET' });
            if (cats.res.ok && cats.body?.ok) {
                this.categories = cats.body.categories || [];
            }
            const pls = await api('/api/admin/players', { method: 'GET' });
            if (pls.res.ok && pls.body?.ok) {
                this.players = pls.body.players || [];
            }
            const lvls = await api('/api/admin/levels', { method: 'GET' });
            if (lvls.res.ok && lvls.body?.ok) {
                this.levels = (lvls.body.levels || []).map((l) => ({
                    ...l,
                    creatorsDisplay: formatCreators(l.creators_json),
                }));
            }
            if (this.selectedLevelId) {
                await this.loadRecords(this.selectedLevelId);
            }
        },

        async createCategory() {
            const { res, body } = await api('/api/admin/categories', {
                method: 'POST',
                body: JSON.stringify(this.newCategory),
            });
            if (!res.ok || !body?.ok) {
                this.error = body?.error || 'category_create_failed';
                return;
            }
            this.newCategory.name = '';
            await this.reloadAll();
        },
        async saveCategory(c) {
            const { res, body } = await api('/api/admin/categories', {
                method: 'PUT',
                body: JSON.stringify(c),
            });
            if (!res.ok || !body?.ok) {
                this.error = body?.error || 'category_save_failed';
                return;
            }
            await this.reloadAll();
        },
        async deleteCategory(c) {
            if (!window.confirm('Delete category?')) return;
            const { res, body } = await api('/api/admin/categories', {
                method: 'DELETE',
                body: JSON.stringify({ id: c.id }),
            });
            if (!res.ok || !body?.ok) {
                this.error = body?.error || 'category_delete_failed';
                return;
            }
            await this.reloadAll();
        },

        async createPlayer() {
            const { res, body } = await api('/api/admin/players', {
                method: 'POST',
                body: JSON.stringify(this.newPlayer),
            });
            if (!res.ok || !body?.ok) {
                this.error = body?.error || 'player_create_failed';
                return;
            }
            this.newPlayer = { name: '', link: '', country: '' };
            await this.reloadAll();
        },
        async savePlayer(p) {
            const { res, body } = await api('/api/admin/players', {
                method: 'PUT',
                body: JSON.stringify(p),
            });
            if (!res.ok || !body?.ok) {
                this.error = body?.error || 'player_save_failed';
                return;
            }
            await this.reloadAll();
        },
        async deletePlayer(p) {
            if (!window.confirm('Delete player?')) return;
            const { res, body } = await api('/api/admin/players', {
                method: 'DELETE',
                body: JSON.stringify({ name: p.name }),
            });
            if (!res.ok || !body?.ok) {
                this.error = body?.error || 'player_delete_failed';
                return;
            }
            await this.reloadAll();
        },

        async createLevel() {
            const payload = {
                ...this.newLevel,
                creators: this.newLevel.creators,
            };
            const { res, body } = await api('/api/admin/levels', {
                method: 'POST',
                body: JSON.stringify(payload),
            });
            if (!res.ok || !body?.ok) {
                this.error = body?.error || 'level_create_failed';
                return;
            }
            this.newLevel.name = '';
            await this.reloadAll();
        },
        async saveLevel(l) {
            const payload = {
                id: l.id,
                rank: l.rank,
                name: l.name,
                gdId: l.gd_id,
                author: l.author,
                creators: l.creatorsDisplay,
                verifier: l.verifier,
                verification: l.verification,
                showcase: l.showcase,
                percentToQualify: l.percent_to_qualify,
                password: l.password,
                categoryId: l.category_id,
                isPlatformer: !!l.is_platformer,
            };
            const { res, body } = await api('/api/admin/levels', {
                method: 'PUT',
                body: JSON.stringify(payload),
            });
            if (!res.ok || !body?.ok) {
                this.error = body?.error || 'level_save_failed';
                return;
            }
            await this.reloadAll();
        },
        async deleteLevel(l) {
            if (!window.confirm('Delete level (and its records)?')) return;
            const { res, body } = await api('/api/admin/levels', {
                method: 'DELETE',
                body: JSON.stringify({ id: l.id }),
            });
            if (!res.ok || !body?.ok) {
                this.error = body?.error || 'level_delete_failed';
                return;
            }
            if (this.selectedLevelId === l.id) {
                this.selectedLevelId = null;
                this.records = [];
            }
            await this.reloadAll();
        },

        async selectLevel(l) {
            this.selectedLevelId = l.id;
            await this.loadRecords(l.id);
        },
        async loadRecords(levelId) {
            const { res, body } = await api(`/api/admin/records?levelId=${encodeURIComponent(levelId)}`, {
                method: 'GET',
            });
            if (!res.ok || !body?.ok) {
                this.error = body?.error || 'records_load_failed';
                return;
            }
            this.records = body.records || [];
            this.newRecord = { user: '', link: '', percent: 100, timeMs: 0, hz: 360, mobile: false };
        },
        async createRecord() {
            if (!this.selectedLevelId) return;
            const payload = {
                levelId: this.selectedLevelId,
                user: this.newRecord.user,
                link: this.newRecord.link,
                hz: this.newRecord.hz,
                mobile: this.newRecord.mobile,
            };
            if (this.selectedLevel?.is_platformer) {
                payload.timeMs = this.newRecord.timeMs;
            } else {
                payload.percent = this.newRecord.percent;
            }

            const { res, body } = await api('/api/admin/records', {
                method: 'POST',
                body: JSON.stringify(payload),
            });
            if (!res.ok || !body?.ok) {
                this.error = body?.error || 'record_create_failed';
                return;
            }
            await this.loadRecords(this.selectedLevelId);
        },
        async saveRecord(r) {
            const payload = {
                id: r.id,
                user: r.user,
                link: r.link,
                hz: r.hz,
                mobile: !!r.mobile,
            };
            if (this.selectedLevel?.is_platformer) {
                payload.time_ms = r.time_ms;
            } else {
                payload.percent = r.percent;
            }
            const { res, body } = await api('/api/admin/records', {
                method: 'PUT',
                body: JSON.stringify(payload),
            });
            if (!res.ok || !body?.ok) {
                this.error = body?.error || 'record_save_failed';
                return;
            }
            await this.loadRecords(this.selectedLevelId);
        },
        async deleteRecord(r) {
            if (!window.confirm('Delete record?')) return;
            const { res, body } = await api('/api/admin/records', {
                method: 'DELETE',
                body: JSON.stringify({ id: r.id }),
            });
            if (!res.ok || !body?.ok) {
                this.error = body?.error || 'record_delete_failed';
                return;
            }
            await this.loadRecords(this.selectedLevelId);
        },
    },
};
