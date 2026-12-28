<script lang="ts">
    import { createEventDispatcher, onDestroy, onMount } from "svelte";
    import { eventBus } from "@/event-bus";
    import {
        GRID_GAP_PX,
        computeAdaptiveGrid,
        dailyNoteViewLaneMinWidth,
        dailyNoteViewTileMinHeight,
        dateKey,
        resolveCssLengthPx,
        todayDate,
        weekdayBadgeLabel,
    } from "@/func/dailynote-view";
    import { i18n } from "@/utils";
    import DailyNoteLane from "./daily-note-lane.svelte";

    export let app: any;
    export let lanes: DailyNoteLane[] = [];
    export let focusedUid = '';
    export let spotlightUid: string | null = null;
    export let spotlightRatio = 54;
    export let railHidden = false;
    export let compactDensity = true;
    export let statusRevision = 0;

    const dispatch = createEventDispatcher<{
        showRail: void;
        openCalendar: void;
        focusLane: string;
        stepLaneDate: { uid: string; offset: number };
        selectLaneNotebook: { uid: string; notebook: Notebook; cell?: DailyNoteCell };
        jumpToday: void;
        toggleSpotlight: string;
        spotlightRatio: number;
        toggleCompact: void;
        addSplit: void;
        closeLane: string;
        created: { laneKey: string; cell: DailyNoteCell };
    }>();

    let bodyEl: HTMLDivElement;
    let stageWidth = 960;
    let stageHeight = 560;
    let minWidthCss = dailyNoteViewLaneMinWidth();
    let minHeightCss = dailyNoteViewTileMinHeight();
    let draggingSplit = false;
    let resizeObserver: ResizeObserver | null = null;

    function syncSettings() {
        minWidthCss = dailyNoteViewLaneMinWidth();
        minHeightCss = dailyNoteViewTileMinHeight();
    }

    function onSettingChanged(data: { key: SettingKey }) {
        if (data.key === 'DailyNoteViewLaneMinWidth' || data.key === 'DailyNoteViewTileMinHeight') {
            syncSettings();
        }
    }

    onMount(() => {
        eventBus.subscribe(eventBus.EventSetting, onSettingChanged);
        syncSettings();
        if (bodyEl) {
            const rect = bodyEl.getBoundingClientRect();
            if (rect.width > 0) stageWidth = rect.width;
            if (rect.height > 0) stageHeight = rect.height;
            resizeObserver = new ResizeObserver((entries) => {
                const entry = entries[0];
                if (!entry) return;
                stageWidth = entry.contentRect.width;
                stageHeight = entry.contentRect.height;
            });
            resizeObserver.observe(bodyEl);
        }
    });

    onDestroy(() => {
        eventBus.unSubscribe(eventBus.EventSetting, onSettingChanged);
        resizeObserver?.disconnect();
    });

    $: focusedLane = lanes.find((lane) => lane.uid === focusedUid) || lanes[0];
    $: isFocusedToday = focusedLane ? dateKey(focusedLane.date) === dateKey(todayDate()) : true;
    $: availW = Math.max(240, stageWidth - 20);
    $: availH = Math.max(220, stageHeight - 20);
    $: minW = resolveCssLengthPx(minWidthCss, availW, 360, bodyEl);
    $: minH = resolveCssLengthPx(minHeightCss, availH, 260, bodyEl);

    $: spotlightLane = spotlightUid && lanes.length > 1
        ? lanes.find((lane) => lane.uid === spotlightUid) || null
        : null;
    $: otherLanes = spotlightLane ? lanes.filter((lane) => lane.uid !== spotlightLane.uid) : [];
    $: spotlightVertical = availW < Math.max(600, minW * 1.7);

    $: otherAvailW = spotlightVertical
        ? availW
        : Math.max(220, (availW - GRID_GAP_PX) * (100 - spotlightRatio) / 100);
    $: otherAvailH = spotlightVertical
        ? Math.max(180, (availH - GRID_GAP_PX) * (100 - spotlightRatio) / 100)
        : availH;

    $: normalLayout = computeAdaptiveGrid(lanes.length, availW, availH, minW, minH, GRID_GAP_PX);
    $: otherLayout = computeAdaptiveGrid(otherLanes.length, otherAvailW, otherAvailH, minW, minH, GRID_GAP_PX);
    $: normalCompact = compactDensity && lanes.length > 1 && (normalLayout.rows >= 2 || normalLayout.cellW < 480);

    function startSpotlightResize(event: MouseEvent) {
        if (!bodyEl) return;
        event.preventDefault();
        draggingSplit = true;
        const rect = bodyEl.getBoundingClientRect();
        const onMove = (moveEvent: MouseEvent) => {
            const pct = spotlightVertical
                ? ((moveEvent.clientY - rect.top) / rect.height) * 100
                : ((moveEvent.clientX - rect.left) / rect.width) * 100;
            dispatch('spotlightRatio', Math.max(32, Math.min(72, Math.round(pct))));
        };
        const onUp = () => {
            draggingSplit = false;
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
    }
</script>

<main class="dnt-view__stage">
    <header class="dnt-view__stage-bar">
        {#if railHidden}
            <button class="dnt-view__chipbtn dnt-view__chipbtn--on" on:click={() => dispatch('showRail')}>
                ⇥ {i18n.DailyNoteView.NavRail}
            </button>
            <button class="dnt-view__chipbtn" on:click={() => dispatch('openCalendar')}>
                {i18n.DailyNoteView.BigCalendar}
            </button>
            <div class="dnt-view__divider"></div>
            {#if focusedLane}
                <div class="dnt-view__datenav">
                    <button
                        class="dnt-view__iconbtn dnt-view__iconbtn--xs"
                        aria-label="prev"
                        on:click={() => dispatch('stepLaneDate', { uid: focusedLane.uid, offset: -1 })}
                    >‹</button>
                    <span class="dnt-view__stage-date">{dateKey(focusedLane.date)} {weekdayBadgeLabel(focusedLane.date)}</span>
                    <button
                        class="dnt-view__iconbtn dnt-view__iconbtn--xs"
                        aria-label="next"
                        on:click={() => dispatch('stepLaneDate', { uid: focusedLane.uid, offset: 1 })}
                    >›</button>
                </div>
                <button class="dnt-view__chipbtn" disabled={isFocusedToday} on:click={() => dispatch('jumpToday')}>
                    {i18n.DailyNoteView.Today}
                </button>
            {/if}
        {:else if focusedLane}
            <span class="dnt-view__stage-hint">
                {#if lanes.length > 1}
                    {i18n.DailyNoteView.FocusedTileHint}: <strong>{focusedLane.notebook.name} / {dateKey(focusedLane.date)}</strong>
                {:else}
                    <strong>{focusedLane.notebook.name} / {dateKey(focusedLane.date)}</strong> ({weekdayBadgeLabel(focusedLane.date)})
                {/if}
            </span>
        {/if}

        <div class="dnt-view__spacer"></div>

        {#if spotlightLane}
            <button class="dnt-view__chipbtn" on:click={() => dispatch('toggleSpotlight', spotlightLane.uid)}>
                ⤡ {i18n.DailyNoteView.RestoreGrid}
            </button>
        {/if}

        {#if lanes.length > 1}
            <button
                class="dnt-view__chipbtn"
                class:dnt-view__chipbtn--on={compactDensity}
                title={i18n.DailyNoteView.CompactHint}
                on:click={() => dispatch('toggleCompact')}
            >{i18n.DailyNoteView.Compact}</button>
        {/if}

        <button class="b3-button b3-button--outline dnt-view__add-split" on:click={() => dispatch('addSplit')}>
            + {i18n.DailyNoteView.AddSplit}
        </button>
    </header>

    <div class="dnt-view__stage-body" bind:this={bodyEl}>
        {#if spotlightLane}
            <div class="dnt-view__spotlight" class:dnt-view__spotlight--vertical={spotlightVertical}>
                <div class="dnt-view__spotlight-master" style="flex: 0 0 {spotlightRatio}%;">
                    <DailyNoteLane
                        {app}
                        lane={spotlightLane}
                        focused={spotlightLane.uid === focusedUid}
                        compact={false}
                        canSpotlight={true}
                        spotlighted={true}
                        canClose={lanes.length > 1}
                        {statusRevision}
                        on:focus={() => dispatch('focusLane', spotlightLane.uid)}
                        on:stepDate={(event) => dispatch('stepLaneDate', { uid: spotlightLane.uid, offset: event.detail })}
                        on:selectNotebook={(event) => dispatch('selectLaneNotebook', { uid: spotlightLane.uid, notebook: event.detail.notebook, cell: event.detail.cell })}
                        on:toggleSpotlight={() => dispatch('toggleSpotlight', spotlightLane.uid)}
                        on:close={() => dispatch('closeLane', spotlightLane.uid)}
                        on:created={(event) => dispatch('created', event.detail)}
                    />
                </div>

                <!-- svelte-ignore a11y-no-static-element-interactions -->
                <div
                    class="dnt-view__spotlight-handle"
                    class:dnt-view__spotlight-handle--dragging={draggingSplit}
                    title={i18n.DailyNoteView.ResizeHint}
                    on:mousedown={startSpotlightResize}
                ></div>

                <div
                    class="dnt-view__spotlight-others"
                    style="grid-template-columns: {otherLayout.gridTemplateColumns}; grid-template-rows: {otherLayout.gridTemplateRows};"
                >
                    {#each otherLanes as lane (lane.uid)}
                        <DailyNoteLane
                            {app}
                            {lane}
                            focused={lane.uid === focusedUid}
                            compact={compactDensity}
                            canSpotlight={true}
                            spotlighted={false}
                            canClose={lanes.length > 1}
                            {statusRevision}
                            on:focus={() => dispatch('focusLane', lane.uid)}
                            on:stepDate={(event) => dispatch('stepLaneDate', { uid: lane.uid, offset: event.detail })}
                            on:selectNotebook={(event) => dispatch('selectLaneNotebook', { uid: lane.uid, notebook: event.detail.notebook, cell: event.detail.cell })}
                            on:toggleSpotlight={() => dispatch('toggleSpotlight', lane.uid)}
                            on:close={() => dispatch('closeLane', lane.uid)}
                            on:created={(event) => dispatch('created', event.detail)}
                        />
                    {/each}
                </div>
            </div>
        {:else}
            <div
                class="dnt-view__grid"
                style="grid-template-columns: {normalLayout.gridTemplateColumns}; grid-template-rows: {normalLayout.gridTemplateRows};"
            >
                {#each lanes as lane (lane.uid)}
                    <DailyNoteLane
                        {app}
                        {lane}
                        focused={lane.uid === focusedUid}
                        compact={normalCompact}
                        canSpotlight={lanes.length > 1}
                        spotlighted={false}
                        canClose={lanes.length > 1}
                        {statusRevision}
                        on:focus={() => dispatch('focusLane', lane.uid)}
                        on:stepDate={(event) => dispatch('stepLaneDate', { uid: lane.uid, offset: event.detail })}
                        on:selectNotebook={(event) => dispatch('selectLaneNotebook', { uid: lane.uid, notebook: event.detail.notebook, cell: event.detail.cell })}
                        on:toggleSpotlight={() => dispatch('toggleSpotlight', lane.uid)}
                        on:close={() => dispatch('closeLane', lane.uid)}
                        on:created={(event) => dispatch('created', event.detail)}
                    />
                {/each}
            </div>
        {/if}
    </div>
</main>
