import notebooks from "@/global-notebooks";
import { settings } from "@/global-status";

const NOTEBOOK_PALETTE = [
    '#3478f6',
    '#16a34a',
    '#9333ea',
    '#ea580c',
    '#0891b2',
    '#db2777',
    '#65a30d',
    '#ca8a04',
    '#6366f1',
    '#0d9488',
];

export type MonthGridCell = {
    date: Date;
    key: string;
    inMonth: boolean;
    dayNum: number;
}

export function dateKey(date: Date): string {
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function parseDateKey(key: string): Date {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day);
}

export function normalizeDate(date: Date): Date {
    const normalized = new Date(date);
    normalized.setHours(0, 0, 0, 0);
    return normalized;
}

export function todayDate(): Date {
    return normalizeDate(new Date());
}

export function addDays(date: Date, days: number): Date {
    const next = normalizeDate(date);
    next.setDate(next.getDate() + days);
    return next;
}

export function startOfWeek(date: Date): Date {
    const start = normalizeDate(date);
    const day = start.getDay() || 7;
    start.setDate(start.getDate() - day + 1);
    return start;
}

export function monthKey(date: Date): string {
    return `${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, '0')}`;
}

export function buildMonthGridCells(year: number, monthIndex: number): MonthGridCell[] {
    const first = new Date(year, monthIndex, 1);
    const start = startOfWeek(first);
    return Array.from({ length: 42 }, (_, index) => {
        const date = addDays(start, index);
        return {
            date,
            key: dateKey(date),
            inMonth: date.getMonth() === monthIndex,
            dayNum: date.getDate(),
        };
    });
}

export function buildWeekDates(anchor: Date): Date[] {
    const start = startOfWeek(anchor);
    return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function shortWeekdayLabel(date: Date): string {
    const lang = window?.siyuan?.config?.lang || 'zh_CN';
    const zh = ['日', '一', '二', '三', '四', '五', '六'];
    const en = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dow = date.getDay();
    return lang.startsWith('zh') ? zh[dow] : en[dow];
}

export function weekdayBadgeLabel(date: Date): string {
    const lang = window?.siyuan?.config?.lang || 'zh_CN';
    const short = shortWeekdayLabel(date);
    return lang.startsWith('zh') ? `周${short}` : short;
}

export function visibleNotebooks(): Notebook[] {
    const blacklist = settings.get('NotebookBlacklist');
    return notebooks.notebooks.filter((notebook) => blacklist?.[notebook.id] !== true);
}

export function defaultVisibleNotebook(): Notebook | undefined {
    const available = visibleNotebooks();
    return available.find((item) => item.id === notebooks.default?.id) || available[0];
}

export function findNotebook(notebookId: NotebookId): Notebook | undefined {
    const available = visibleNotebooks();
    return available.find((notebook) => notebook.id === notebookId) || available[0];
}

export function notebookAccentColor(notebookId: NotebookId, available = visibleNotebooks()): string {
    const index = available.findIndex((item) => item.id === notebookId);
    const safeIndex = index >= 0 ? index : 0;
    return NOTEBOOK_PALETTE[safeIndex % NOTEBOOK_PALETTE.length];
}

export function notebookShortLabel(name: string): string {
    const trimmed = name.trim();
    if (!trimmed) return '?';
    const firstChar = Array.from(trimmed)[0];
    return /[\u4e00-\u9fa5]/.test(firstChar) ? firstChar : Array.from(trimmed).slice(0, 2).join('').toUpperCase();
}

export function laneKey(date: Date, notebookId: NotebookId): string {
    return `${dateKey(date)}:${notebookId}`;
}

export function createLane(uid: string, date: Date, notebook: Notebook, cell?: DailyNoteCell): DailyNoteLane {
    const normalized = normalizeDate(date);
    return {
        uid,
        key: laneKey(normalized, notebook.id),
        date: normalized,
        notebook,
        cell,
    };
}

export function defaultDailyNoteViewState(): DailyNoteViewState {
    return {
        form: 'workspace',
        railHidden: false,
        railWidth: 218,
        miniCalOpen: true,
        railTab: 'matrix',
        wheelScrub: false,
        compactDensity: true,
        spotlightRatio: 54,
        calSpan: 'month',
        calAnchorDate: todayDate(),
        calFilterNotebookId: 'all',
        calDrawerWidth: 420,
    };
}
