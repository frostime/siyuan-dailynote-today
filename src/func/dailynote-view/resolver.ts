import { getDailynoteHpath, listDailynote, searchDailynote } from "@frostime/siyuan-plugin-kits";
import type { Block as KitBlock } from "@frostime/siyuan-plugin-kits";

import * as serverApi from "@/serverApi";
import { createDailyNote } from "@/func/dailynote/create-dn";
import { repeatRun } from "@/utils";

export type DailyNoteIndexEntry = KitBlock & {
    value?: string;
}

export type DailyNoteDateMap = Map<string, Map<NotebookId, DailyNoteIndexEntry[]>>;

export function mergeDailyNoteDateMaps(
    base: DailyNoteDateMap,
    incoming: DailyNoteDateMap,
): DailyNoteDateMap {
    const merged: DailyNoteDateMap = new Map(base);
    incoming.forEach((byNotebook, key) => {
        merged.set(key, byNotebook);
    });
    return merged;
}

export function buildCellFromIndexDocs(docs: DailyNoteIndexEntry[] | undefined): DailyNoteCell | undefined {
    if (!docs || docs.length === 0) return undefined;
    const normalized = normalizeDailyNoteDocs(docs);
    if (normalized.length === 0) return undefined;
    const sorted = sortDocsByCreated(normalized);
    const hpath = sorted[0].hpath || '';
    if (sorted.length === 1) {
        return { status: 'single', doc: sorted[0], hpath };
    }
    return {
        status: 'duplicate',
        primary: sorted[0],
        docs: sorted,
        hpath,
    };
}

// ── Shared date-range daily note index ───────────────────────────────────────

export async function listDailyNoteIndex(
    after: Date,
    before: Date,
    allowedNotebookIds?: Set<NotebookId>,
): Promise<DailyNoteDateMap> {
    const docs: DailyNoteIndexEntry[] = await listDailynote({
        after,
        before,
        limit: 2048,
    }) || [];

    const result: DailyNoteDateMap = new Map();
    for (const doc of docs) {
        if (!doc.value || doc.value.length < 8) continue;
        if (allowedNotebookIds && !allowedNotebookIds.has(doc.box)) continue;
        const key = `${doc.value.slice(0, 4)}-${doc.value.slice(4, 6)}-${doc.value.slice(6, 8)}`;
        let byNotebook = result.get(key);
        if (!byNotebook) {
            byNotebook = new Map();
            result.set(key, byNotebook);
        }
        const list = byNotebook.get(doc.box);
        if (list) {
            list.push(doc);
        } else {
            byNotebook.set(doc.box, [doc]);
        }
    }
    return result;
}

// ── Daily Note cell resolution ───────────────────────────────────────────────

export async function resolveDailyNoteCell(notebook: Notebook, date: Date): Promise<DailyNoteCell> {
    const [hpath, result] = await Promise.all([
        getDailynoteHpath(notebook.id, date),
        searchDailynote(notebook.id, date, { returnAll: true }),
    ]);

    const docs = normalizeDailyNoteDocs(result);
    if (docs.length === 0) {
        return { status: 'missing', hpath };
    }

    const sorted = sortDocsByCreated(docs);
    if (sorted.length === 1) {
        return { status: 'single', doc: sorted[0], hpath };
    }

    return {
        status: 'duplicate',
        primary: sorted[0],
        docs: sorted,
        hpath,
    };
}

function sortDocsByCreated(docs: DocBlock[]): DocBlock[] {
    return docs.slice().sort((a, b) => a.created.localeCompare(b.created));
}

function normalizeDailyNoteDocs(result: KitBlock | KitBlock[] | null | undefined): DocBlock[] {
    const blocks = Array.isArray(result) ? result : result ? [result] : [];
    return blocks.filter((block) => block.type === 'd') as unknown as DocBlock[];
}

// ── Daily Note creation ──────────────────────────────────────────────────────

export async function createDailyNoteCell(notebook: Notebook, date: Date): Promise<DailyNoteCell | null> {
    const docId = await createDailyNote(notebook, date);

    const resolved = await repeatRun(async () => {
        try {
            const cell = await resolveDailyNoteCell(notebook, date);
            return cell.status === 'missing' ? null : cell;
        } catch (error) {
            console.error(error);
            return null;
        }
    }, 500, 6) as DailyNoteCell | null;
    if (resolved) return resolved;

    const [doc, hpath] = await Promise.all([
        repeatRun(() => serverApi.getBlockByID(docId), 500, 6),
        getDailynoteHpath(notebook.id, date),
    ]);
    return {
        status: 'single',
        doc: (doc || { id: docId, hpath }) as DocBlock,
        hpath,
    };
}
