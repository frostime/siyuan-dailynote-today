<script lang="ts">
    import { createEventDispatcher } from "svelte";
    import { Menu, showMessage } from "siyuan";
    import {
        buildCellFromIndexDocs,
        createDailyNoteCell,
        listDailyNoteIndex,
        resolveDailyNoteCell,
    } from "@/func/dailynote-view";
    import { dateKey, notebookAccentColor, visibleNotebooks, weekdayBadgeLabel } from "@/func/dailynote-view/state";
    import { i18n } from "@/utils";
    import ProtyleHost from "./protyle-host.svelte";
    import MissingDailyNote from "./missing-daily-note.svelte";
    import DuplicateDailyNote from "./duplicate-daily-note.svelte";

    export let app: any;
    export let lane: DailyNoteLane;
    export let focused = false;
    export let compact = false;
    export let canSpotlight = false;
    export let spotlighted = false;
    export let canClose = false;
    export let showDateStep = true;
    export let hideHeader = false;
    export let statusRevision = 0;

    const dispatch = createEventDispatcher<{
        focus: void;
        stepDate: number;
        selectNotebook: { notebook: Notebook; cell?: DailyNoteCell };
        toggleSpotlight: void;
        close: void;
        created: { laneKey: string; cell: DailyNoteCell };
    }>();

    let loading = true;
    let cell: DailyNoteCell | null = null;
    let resolvedKey = '';
    let resolvingKey = '';
    let creating = false;
    let failed = false;
    let openingMenu = false;
    let lastRevision = statusRevision;

    $: accent = lane ? notebookAccentColor(lane.notebook.id) : '';

    async function refresh(force = false) {
        const key = lane.key;
        if (!force && (key === resolvedKey || key === resolvingKey)) {
            return;
        }

        resolvingKey = key;
        loading = true;
        failed = false;
        try {
            const resolved = await resolveDailyNoteCell(lane.notebook, lane.date);
            if (lane.key !== key) return;
            cell = resolved;
            resolvedKey = key;
        } catch (error) {
            if (lane.key === key) failed = true;
            console.error(error);
        } finally {
            if (lane.key === key) {
                resolvingKey = '';
                loading = false;
            }
        }
    }

    function reportCreateFailure(error?: unknown) {
        if (error) console.error(error);
        showMessage(i18n.DailyNoteView.CreateFailed, 5000, 'error');
    }

    async function createDailyNote() {
        if (creating) return;
        creating = true;
        try {
            const createdCell = await createDailyNoteCell(lane.notebook, lane.date);
            if (!createdCell) {
                reportCreateFailure();
                return;
            }
            cell = createdCell;
            resolvedKey = lane.key;
            dispatch('created', { laneKey: lane.key, cell: createdCell });
        } catch (error) {
            reportCreateFailure(error);
        } finally {
            creating = false;
        }
    }

    function statusText(currentCell: DailyNoteCell) {
        if (currentCell.status === 'single') return i18n.DailyNoteView.exists;
        if (currentCell.status === 'missing') return i18n.DailyNoteView.Missing;
        return i18n.DailyNoteView.Duplicate;
    }

    async function openNotebookMenu(event: MouseEvent) {
        if (openingMenu || !lane) return;
        const trigger = event.currentTarget as HTMLElement | null;
        const rect = trigger?.getBoundingClientRect();
        const targetDate = lane.date;
        const currentNotebookId = lane.notebook.id;
        openingMenu = true;
        try {
            const available = visibleNotebooks();
            const allowed = new Set(available.map((nb) => nb.id));
            const map = await listDailyNoteIndex(targetDate, targetDate, allowed);
            const byNotebook = map.get(dateKey(targetDate));

            const existing = available
                .map((notebook) => ({ notebook, docs: byNotebook?.get(notebook.id) || [] }))
                .filter((entry) => entry.docs.length > 0);
            const missing = available.filter((notebook) => (byNotebook?.get(notebook.id)?.length || 0) === 0);

            const menu = new Menu('dnt-view-lane-notebook');
            if (existing.length > 0) {
                menu.addItem({
                    type: 'readonly',
                    label: `${i18n.DailyNoteView.SectionExisting} (${existing.length})`,
                });
                for (const entry of existing) {
                    const color = notebookAccentColor(entry.notebook.id, available);
                    menu.addItem({
                        label: entry.notebook.name,
                        current: entry.notebook.id === currentNotebookId,
                        accelerator: entry.docs.length > 1 ? `⚠ ${entry.docs.length}` : undefined,
                        iconHTML: `<span class="dnt-view__menu-dot"><span class="dnt-view__dot" style="background: ${color};"></span></span>`,
                        click: () => dispatch('selectNotebook', {
                            notebook: entry.notebook,
                            cell: buildCellFromIndexDocs(entry.docs),
                        }),
                    });
                }
            }

            if (existing.length > 0 && missing.length > 0) {
                menu.addSeparator();
            }

            if (missing.length > 0) {
                menu.addItem({
                    type: 'readonly',
                    label: `${i18n.DailyNoteView.SectionMissing} (${missing.length})`,
                });
                for (const notebook of missing) {
                    const color = notebookAccentColor(notebook.id, available);
                    menu.addItem({
                        label: notebook.name,
                        current: notebook.id === currentNotebookId,
                        iconHTML: `<span class="dnt-view__menu-dot"><span class="dnt-view__dot dnt-view__dot--hollow" style="border-color: ${color};"></span></span>`,
                        click: () => dispatch('selectNotebook', { notebook }),
                    });
                }
            }

            menu.open({
                x: rect ? rect.left : event.clientX,
                y: rect ? rect.bottom + 4 : event.clientY,
            });
        } catch (error) {
            console.error(error);
        } finally {
            openingMenu = false;
        }
    }

    $: if (lane?.key && lane.cell && lane.key !== resolvedKey) {
        cell = lane.cell;
        resolvedKey = lane.key;
        resolvingKey = '';
        loading = false;
        failed = false;
    } else if (lane?.key && lane.key !== resolvedKey && lane.key !== resolvingKey) {
        refresh();
    }

    // Re-check missing/failed tiles silently when external Daily Note changes occur,
    // without disturbing already-mounted live Protyle editors.
    $: if (statusRevision !== lastRevision) {
        lastRevision = statusRevision;
        if (!loading && !creating && (failed || cell?.status === 'missing')) {
            refresh(true);
        }
    }
</script>

<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
<article
    class="dnt-view__lane"
    class:dnt-view__lane--focused={focused}
    class:dnt-view__lane--compact={compact}
    on:mousedown={() => dispatch('focus')}
>
    {#if !hideHeader}
        <header
            class="dnt-view__lane-head"
            title={canSpotlight ? i18n.DailyNoteView.SpotlightDoubleClickHint : `${lane.notebook.name} / ${dateKey(lane.date)}`}
            on:dblclick={() => canSpotlight && dispatch('toggleSpotlight')}
        >
            {#if spotlighted}
                <span class="dnt-view__spot-pill">{i18n.DailyNoteView.Enlarged}</span>
            {/if}
            <button
                class="dnt-view__nb-badge dnt-view__nb-badge--btn"
                title={i18n.DailyNoteView.SwitchNotebookHint}
                on:click|stopPropagation={openNotebookMenu}
                on:dblclick|stopPropagation
            >
                <span class="dnt-view__dot" style="background: {accent};"></span>
                <span class="dnt-view__nb-badge-text">{lane.notebook.name}</span>
                <span class="dnt-view__nb-caret">▾</span>
            </button>

            <div class="dnt-view__lane-datewrap">
                {#if showDateStep}
                    <button
                        class="dnt-view__iconbtn dnt-view__iconbtn--xs dnt-view__iconbtn--ghost"
                        aria-label="prev-day"
                        on:click|stopPropagation={() => dispatch('stepDate', -1)}
                    >‹</button>
                {/if}
                <span class="dnt-view__lane-date">{dateKey(lane.date)}</span>
                <span class="dnt-view__lane-dow">{weekdayBadgeLabel(lane.date)}</span>
                {#if showDateStep}
                    <button
                        class="dnt-view__iconbtn dnt-view__iconbtn--xs dnt-view__iconbtn--ghost"
                        aria-label="next-day"
                        on:click|stopPropagation={() => dispatch('stepDate', 1)}
                    >›</button>
                {/if}
            </div>

            <div class="dnt-view__spacer"></div>

            {#if cell && cell.status !== 'single'}
                <span class="dnt-view__status dnt-view__status--{cell.status}">{statusText(cell)}</span>
            {/if}

            {#if canSpotlight}
                <button
                    class="dnt-view__chipbtn"
                    class:dnt-view__chipbtn--on={spotlighted}
                    title={spotlighted ? i18n.DailyNoteView.RestoreGrid : i18n.DailyNoteView.EnlargeHalf}
                    on:click|stopPropagation={() => dispatch('toggleSpotlight')}
                >{spotlighted ? `⤡ ${i18n.DailyNoteView.Restore}` : `⤢ ${i18n.DailyNoteView.Enlarge}`}</button>
            {/if}

            {#if canClose}
                <button
                    class="dnt-view__iconbtn dnt-view__iconbtn--xs dnt-view__iconbtn--ghost"
                    title={i18n.DailyNoteView.CloseTile}
                    aria-label={i18n.DailyNoteView.CloseTile}
                    on:click|stopPropagation={() => dispatch('close')}
                >×</button>
            {/if}
        </header>
    {/if}

    {#if loading}
        <div class="dnt-view__empty">Loading...</div>
    {:else if failed}
        <div class="dnt-view__empty"><button class="b3-button b3-button--outline" on:click={() => refresh(true)}>{i18n.DailyNoteView.Retry}</button></div>
    {:else if cell?.status === 'missing'}
        <MissingDailyNote cell={cell} {creating} on:create={createDailyNote} />
    {:else if cell?.status === 'single'}
        <ProtyleHost {app} docId={cell.doc.id} />
    {:else if cell?.status === 'duplicate'}
        <DuplicateDailyNote {app} cell={cell} />
    {/if}
</article>
