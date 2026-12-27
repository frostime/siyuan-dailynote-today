<script lang="ts">
    import { createEventDispatcher } from "svelte";
    import { showMessage } from "siyuan";
    import { createDailyNoteCell, resolveDailyNoteCell } from "@/func/dailynote-view";
    import { dateKey, notebookAccentColor, weekdayBadgeLabel } from "@/func/dailynote-view/state";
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
            <span class="dnt-view__nb-badge" title={lane.notebook.name}>
                <span class="dnt-view__dot" style="background: {accent};"></span>
                <span class="dnt-view__nb-badge-text">{lane.notebook.name}</span>
            </span>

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
