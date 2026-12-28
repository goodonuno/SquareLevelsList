import { firstVictorOf } from './content.js';
import {
    consumeInAppNavigation,
    markInAppNavigation,
    setMeta,
} from './util.js';


export function syncFromRoute() {
    if (this.$route.params.level === undefined) {
        this.updateMeta();
        return;
    }

    const param = String(this.$route.params.level);

    // Either a level file name ("Coefficient") or a rank ("5" / "#5")
    let i = this.list.findIndex(
        ([level]) => level && level.path === param,
    );
    if (i < 0 && /^#?\d+$/.test(param)) {
        const rank = parseInt(param.replace('#', ''), 10);
        if (rank >= 1 && rank <= this.list.length) {
            i = rank - 1;
        }
    }

    if (i >= 0) {
        // Clicking a level inside the app just opens its info; only a
        // URL (address bar / reload) scrolls the list to the level
        const fromClick = consumeInAppNavigation(this.$route.path);

        this.selected = i;
        // A search filter would hide the deep linked level
        this.query = '';
        this.jumpError = '';

        if (!fromClick) {
            this.$nextTick(() => this.scrollToSelected());
        }
    }

    this.updateMeta();
}


export function select(i, scroll = false) {
    const [level] = this.list[i] || [];
    if (!level) {
        return;
    }

    this.selected = i;
    const path = '/level/' + encodeURIComponent(level.path);
    if (this.$route.path !== path) {
        markInAppNavigation(path);
        this.$router.push(path).catch(() => {});
    }

    this.$nextTick(() => {
        if (scroll) {
            this.scrollToSelected();
        }
    });
}


export function scrollToSelected() {
    document
        .querySelector('.page-list .list .level.active')
        ?.scrollIntoView({ block: 'start' });
}


export function onSearch() {
    const q = this.query.trim();

    // "#42" or "42" on Enter jumps straight to that rank
    const jumpMatch = q.match(/^#?\d+$/);
    if (jumpMatch) {
        const n = parseInt(q.replace('#', ''), 10);
        if (isNaN(n) || n < 1 || n > this.list.length) {
            this.jumpError = `No level at #${n}. This list has ${this.list.length} levels.`;
            return;
        }

        this.jumpError = '';
        this.query = '';
        this.select(n - 1, true);
    }
}


export async function copyId() {
    const id = String(this.level.id);

    try {
        await navigator.clipboard.writeText(id);
    } catch {
        // Clipboard unavailable, there is nothing we can do
        return;
    }

    this.copied = true;
    clearTimeout(this._copyTimer);
    this._copyTimer = setTimeout(() => (this.copied = false), 1500);
}


export function playerHref(user) {
    return '#/player/' + encodeURIComponent(user);
}


export function updateMeta() {
    const level = this.level;
    if (this.loading) {
        return;
    }

    if (!level || this.$route.params.level === undefined) {
        setMeta({
            title: 'List',
            description: `The Square Levels List — ${this.list.length} ranked Geometry Dash levels with records, creators and verifiers.`,
            url: '#/',
        });
        return;
    }

    const creators = [
        ...new Set([...(level.creators || []), level.author].filter(Boolean)),
    ].join(', ');
    const first = firstVictorOf(level);

    setMeta({
        title: `#${this.selected + 1} ${level.name}`,
        description: `${level.name} — rank #${this.selected + 1}${creators ? ` by ${creators}` : ''}${level.verifier ? `, verified by ${level.verifier}` : ''}${first ? `, first victor ${first.user}` : ''}. ${(level.records || []).length} records on the Square Levels List.`,
        url: `#/level/${encodeURIComponent(level.path)}`,
    });
}


// Only shows and counts the first record of each player on a level, duplicate records logged to browser console 
export function isFirstRecordOfPlayer(levelName, rank) {
    const seen = new Set();

    return (record) => {
        const name = String(record.user || '').toLowerCase();
        if (seen.has(name)) {
            console.error(
                `Duplicate record for ${record.user} on level #${rank + 1} ${levelName}.`,
            );
            return false;
        }

        seen.add(name);
        return true;
    };
}
