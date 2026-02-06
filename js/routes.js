import List from './pages/List.js';
import Leaderboard from './pages/Leaderboard.js';
import Roulette from './pages/Roulette.js';
import Admin from './pages/Admin.js';
import Player from './pages/Player.js';

export default [
    { path: '/', component: List },
    { path: '/leaderboard', component: Leaderboard },
    { path: '/player/:name', component: Player },
    { path: '/roulette', component: Roulette },
    { path: '/admin', component: Admin },
];
