import { fetchLeaderboard } from '../content.js';
import { localize } from '../util.js';

import Spinner from '../components/Spinner.js';

export default {
    components: { Spinner },
    template: `
        <main v-if="loading">
            <Spinner></Spinner>
        </main>
        <main v-else class="page-player">
            <div class="player-container" v-if="entry">
                <div class="player-card">
                    <h1>{{ entry.user }}</h1>
                    <h3>{{ localize(entry.total) }}</h3>

                    <h2 v-if="entry.verified.length > 0">Verified ({{ entry.verified.length }})</h2>
                    <table class="table">
                        <tr v-for="score in entry.verified">
                            <td class="rank"><p>#{{ score.rank }}</p></td>
                            <td class="level"><a class="type-label-lg" target="_blank" :href="score.link">{{ score.level }}</a></td>
                            <td class="score"><p>+{{ localize(score.score) }}</p></td>
                        </tr>
                    </table>

                    <h2 v-if="entry.completed.length > 0">Completed ({{ entry.completed.length }})</h2>
                    <table class="table">
                        <tr v-for="score in entry.completed">
                            <td class="rank"><p>#{{ score.rank }}</p></td>
                            <td class="level">
                                <a class="type-label-lg" target="_blank" :href="score.link">
                                    <span v-if="score.timeMs !== undefined">{{ score.timeText }} {{ score.level }}</span>
                                    <span v-else>{{ score.level }}</span>
                                </a>
                            </td>
                            <td class="score"><p>+{{ localize(score.score) }}</p></td>
                        </tr>
                    </table>

                    <h2 v-if="entry.progressed.length > 0">Progressed ({{ entry.progressed.length }})</h2>
                    <table class="table">
                        <tr v-for="score in entry.progressed">
                            <td class="rank"><p>#{{ score.rank }}</p></td>
                            <td class="level"><a class="type-label-lg" target="_blank" :href="score.link">{{ score.percent }}% {{ score.level }}</a></td>
                            <td class="score"><p>+{{ localize(score.score) }}</p></td>
                        </tr>
                    </table>
                </div>
            </div>
            <div v-else class="player-container">
                <p>Player not found.</p>
            </div>
        </main>
    `,
    data: () => ({
        loading: true,
        entry: null,
    }),
    async mounted() {
        const user = this.$route.params.name;
        const [leaderboard] = await fetchLeaderboard();
        const entry = leaderboard.find(
            (e) => e.user.toLowerCase() === String(user).toLowerCase(),
        );
        this.entry = entry || null;
        this.loading = false;
    },
    methods: {
        localize,
    },
};
