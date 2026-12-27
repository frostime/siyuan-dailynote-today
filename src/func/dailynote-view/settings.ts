import { settings } from "@/global-status";

export const DEFAULT_DAILY_NOTE_VIEW_LANE_MIN_WIDTH = '360px';
export const DEFAULT_DAILY_NOTE_VIEW_TILE_MIN_HEIGHT = '260px';
export const DAILY_NOTE_VIEW_LENGTH_PATTERN = /^(?:\d+(?:\.\d+)?|\.\d+)(?:px|rem|em|vw|vh|%)$/i;
// Keep exported aliases for backward compatibility with existing setting validation callers.
export const DAILY_NOTE_VIEW_LANE_MIN_WIDTH_PATTERN = DAILY_NOTE_VIEW_LENGTH_PATTERN;

export function isDailyNoteViewLength(value: unknown): boolean {
    if (typeof value !== 'string') return false;
    return DAILY_NOTE_VIEW_LENGTH_PATTERN.test(value.trim());
}

export function isDailyNoteViewLaneMinWidth(value: unknown): boolean {
    return isDailyNoteViewLength(value);
}

export function normalizeDailyNoteViewLaneMinWidth(value: unknown): string {
    if (typeof value !== 'string') return DEFAULT_DAILY_NOTE_VIEW_LANE_MIN_WIDTH;
    const text = value.trim();
    return isDailyNoteViewLength(text) ? text : DEFAULT_DAILY_NOTE_VIEW_LANE_MIN_WIDTH;
}

export function normalizeDailyNoteViewTileMinHeight(value: unknown): string {
    if (typeof value !== 'string') return DEFAULT_DAILY_NOTE_VIEW_TILE_MIN_HEIGHT;
    const text = value.trim();
    return isDailyNoteViewLength(text) ? text : DEFAULT_DAILY_NOTE_VIEW_TILE_MIN_HEIGHT;
}

export function dailyNoteViewLaneMinWidth(): string {
    return normalizeDailyNoteViewLaneMinWidth(settings.get('DailyNoteViewLaneMinWidth'));
}

export function dailyNoteViewTileMinHeight(): string {
    return normalizeDailyNoteViewTileMinHeight(settings.get('DailyNoteViewTileMinHeight'));
}

export function resolveCssLengthPx(
    value: string,
    referencePx: number,
    fallbackPx: number,
    element?: HTMLElement | null,
): number {
    const match = value.trim().match(/^(\d+(?:\.\d+)?|\.\d+)(px|rem|em|vw|vh|%)$/i);
    if (!match) return fallbackPx;
    const num = Number(match[1]);
    const unit = match[2].toLowerCase();
    if (!Number.isFinite(num) || num <= 0) return fallbackPx;

    if (unit === 'px') return num;
    if (unit === 'rem') {
        const rootFontSize = typeof window !== 'undefined'
            ? parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
            : 16;
        return num * rootFontSize;
    }
    if (unit === 'em') {
        const elFontSize = typeof window !== 'undefined' && element
            ? parseFloat(getComputedStyle(element).fontSize) || 16
            : 16;
        return num * elFontSize;
    }
    if (unit === 'vw') {
        return typeof window !== 'undefined' ? (num / 100) * window.innerWidth : fallbackPx;
    }
    if (unit === 'vh') {
        return typeof window !== 'undefined' ? (num / 100) * window.innerHeight : fallbackPx;
    }
    if (unit === '%') {
        return referencePx > 0 ? (num / 100) * referencePx : fallbackPx;
    }
    return fallbackPx;
}
