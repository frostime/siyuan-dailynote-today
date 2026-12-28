<script lang="ts">
    import { onDestroy, onMount } from "svelte";
    import { eventBus } from "@/event-bus";
    import { plugin } from "@/utils";
    import {
        addDays,
        createLane,
        defaultDailyNoteViewState,
        defaultVisibleNotebook,
        laneKey,
        normalizeDate,
        todayDate,
        visibleNotebooks,
    } from "@/func/dailynote-view/state";
    import NavRail from "./nav-rail.svelte";
    import AdaptiveGrid from "./adaptive-grid.svelte";
    import CalendarGrid from "./calendar-grid.svelte";

    const DOC_TREE_WS_CMDS = new Set([
        'create',
        'created',
        'removeDoc',
        'rename',
        'moveDoc',
        'reloadFiletree',
        'mount',
        'unmount',
    ]);

    export let app: any;

    let state: DailyNoteViewState = defaultDailyNoteViewState();
    let uidSeq = 1;
    let lanes: DailyNoteLane[] = buildInitialLanes();
    let focusedUid = lanes[0]?.uid || '';
    let spotlightUid: string | null = null;
    let calendarPeek: DailyNoteViewCalendarPeek = null;
    let statusRevision = 0;
    let externalRefreshTimer: ReturnType<typeof setTimeout> | null = null;

    function nextUid(): string {
        return `lane-${uidSeq++}`;
    }

    function buildInitialLanes(): DailyNoteLane[] {
        const notebook = defaultVisibleNotebook();
        if (!notebook) return [];
        return [createLane(nextUid(), todayDate(), notebook)];
    }

    function patchState(partial: Partial<DailyNoteViewState>) {
        state = { ...state, ...partial };
    }

    function focusedLane(): DailyNoteLane | undefined {
        return lanes.find((lane) => lane.uid === focusedUid) || lanes[0];
    }

    // ── Workspace lane transitions ───────────────────────────────────────────

    function openNote(date: Date, notebook: Notebook, split: boolean, cell?: DailyNoteCell) {
        const normalized = normalizeDate(date);
        const key = laneKey(normalized, notebook.id);
        const existing = lanes.find((lane) => lane.key === key);
        if (existing) {
            focusedUid = existing.uid;
            if (cell) {
                lanes = lanes.map((lane) => lane.uid === existing.uid ? { ...lane, cell } : lane);
            }
            return;
        }

        if (split || lanes.length === 0) {
            const added = createLane(nextUid(), normalized, notebook, cell);
            lanes = [...lanes, added];
            focusedUid = added.uid;
            return;
        }

        const target = focusedLane();
        if (!target) {
            const added = createLane(nextUid(), normalized, notebook, cell);
            lanes = [added];
            focusedUid = added.uid;
            return;
        }

        lanes = lanes.map((lane) => lane.uid === target.uid
            ? createLane(lane.uid, normalized, notebook, cell)
            : lane);
        focusedUid = target.uid;
    }

    function openDayAll(date: Date, entries: { notebook: Notebook; cell?: DailyNoteCell }[]) {
        if (entries.length === 0) return;
        const normalized = normalizeDate(date);
        const next = entries.map((entry) => createLane(nextUid(), normalized, entry.notebook, entry.cell));
        lanes = next;
        focusedUid = next[0].uid;
        spotlightUid = null;
    }

    function addSmartSplit() {
        const available = visibleNotebooks();
        if (available.length === 0) return;
        const current = focusedLane();
        if (!current) {
            const fallback = defaultVisibleNotebook() || available[0];
            openNote(todayDate(), fallback, true);
            return;
        }

        const openKeys = new Set(lanes.map((lane) => lane.key));
        // Prefer another notebook on the same date if unopened; otherwise previous day of same notebook.
        const anotherNotebook = available.find(
            (nb) => nb.id !== current.notebook.id && !openKeys.has(laneKey(current.date, nb.id)),
        );
        if (anotherNotebook) {
            openNote(current.date, anotherNotebook, true);
            return;
        }

        let offset = -1;
        while (offset >= -30) {
            const candidateDate = addDays(current.date, offset);
            if (!openKeys.has(laneKey(candidateDate, current.notebook.id))) {
                openNote(candidateDate, current.notebook, true);
                return;
            }
            offset -= 1;
        }
        openNote(addDays(current.date, -1), current.notebook, true);
    }

    function stepLaneDate(uid: string, offset: number) {
        const target = lanes.find((lane) => lane.uid === uid);
        if (!target) return;
        focusedUid = uid;
        const nextDate = addDays(target.date, offset);
        lanes = lanes.map((lane) => lane.uid === uid
            ? createLane(lane.uid, nextDate, lane.notebook)
            : lane);
    }

    function selectLaneNotebook(uid: string, notebook: Notebook, cell?: DailyNoteCell) {
        const target = lanes.find((lane) => lane.uid === uid);
        if (!target) return;
        if (target.notebook.id === notebook.id) {
            focusedUid = uid;
            return;
        }
        const nextKey = laneKey(target.date, notebook.id);
        const existing = lanes.find((lane) => lane.uid !== uid && lane.key === nextKey);
        if (existing) {
            focusedUid = existing.uid;
            if (cell) {
                lanes = lanes.map((lane) => lane.uid === existing.uid ? { ...lane, cell } : lane);
            }
            return;
        }
        lanes = lanes.map((lane) => lane.uid === uid
            ? createLane(lane.uid, target.date, notebook, cell)
            : lane);
        focusedUid = uid;
    }

    function jumpFocusedToday() {
        const current = focusedLane();
        if (!current) return;
        lanes = lanes.map((lane) => lane.uid === current.uid
            ? createLane(lane.uid, todayDate(), lane.notebook)
            : lane);
    }

    function toggleSpotlight(uid: string) {
        if (lanes.length <= 1) {
            spotlightUid = null;
            return;
        }
        if (spotlightUid === uid) {
            spotlightUid = null;
        } else {
            spotlightUid = uid;
            focusedUid = uid;
        }
    }

    function closeLane(uid: string) {
        if (lanes.length <= 1) return;
        lanes = lanes.filter((lane) => lane.uid !== uid);
        if (spotlightUid === uid || lanes.length <= 1) {
            spotlightUid = null;
        }
        if (!lanes.some((lane) => lane.uid === focusedUid)) {
            focusedUid = lanes[0]?.uid || '';
        }
    }

    function onLaneCreated(detail: { laneKey: string; cell: DailyNoteCell }) {
        lanes = lanes.map((lane) => lane.key === detail.laneKey ? { ...lane, cell: detail.cell } : lane);
        statusRevision += 1;
    }

    // ── Calendar navigation ──────────────────────────────────────────────────

    function enterCalendar() {
        const current = focusedLane();
        const anchor = current ? normalizeDate(current.date) : todayDate();
        calendarPeek = current
            ? { kind: 'note', date: anchor, notebookId: current.notebook.id, cell: current.cell }
            : null;
        patchState({ form: 'calendar', calAnchorDate: anchor });
    }

    function navigateCalendar(offset: number) {
        const date = new Date(state.calAnchorDate);
        if (state.calSpan === 'week') date.setDate(date.getDate() + offset * 7);
        else if (state.calSpan === 'month') date.setMonth(date.getMonth() + offset, 1);
        else date.setFullYear(date.getFullYear() + offset, 0, 1);
        patchState({ calAnchorDate: normalizeDate(date) });
    }

    function openFromCalendar(detail: { date: Date; notebook: Notebook; split: boolean; cell?: DailyNoteCell }) {
        patchState({ form: 'workspace' });
        openNote(detail.date, detail.notebook, detail.split, detail.cell);
    }

    function openDayAllFromCalendar(detail: { date: Date; entries: { notebook: Notebook; cell?: DailyNoteCell }[] }) {
        patchState({ form: 'workspace' });
        openDayAll(detail.date, detail.entries);
    }

    function triggerManualRefresh() {
        if (externalRefreshTimer !== null) {
            clearTimeout(externalRefreshTimer);
            externalRefreshTimer = null;
        }
        statusRevision += 1;
    }

    function scheduleExternalRefresh(delayMs = 700) {
        if (externalRefreshTimer !== null) {
            clearTimeout(externalRefreshTimer);
        }
        externalRefreshTimer = setTimeout(() => {
            externalRefreshTimer = null;
            statusRevision += 1;
        }, delayMs);
    }

    function onWsMain(event: CustomEvent<{ cmd?: string }>) {
        const cmd = event?.detail?.cmd;
        if (cmd && DOC_TREE_WS_CMDS.has(cmd)) {
            scheduleExternalRefresh(700);
        }
    }

    function onExternalStructureEvent() {
        scheduleExternalRefresh(700);
    }

    function onPluginDailyNoteChanged() {
        scheduleExternalRefresh(500);
    }

    function handleKeydown(event: KeyboardEvent) {
        if (event.key === 'Escape' && state.form === 'workspace' && spotlightUid) {
            spotlightUid = null;
        }
    }

    onMount(() => {
        window.addEventListener('keydown', handleKeydown);
        eventBus.subscribe(eventBus.EventDailyNoteChanged, onPluginDailyNoteChanged);
        eventBus.subscribe(eventBus.EventUpdateAll, onPluginDailyNoteChanged);
        plugin?.eventBus.on('ws-main', onWsMain);
        plugin?.eventBus.on('sync-end', onExternalStructureEvent);
        plugin?.eventBus.on('opened-notebook', onExternalStructureEvent);
        plugin?.eventBus.on('closed-notebook', onExternalStructureEvent);
    });

    onDestroy(() => {
        window.removeEventListener('keydown', handleKeydown);
        eventBus.unSubscribe(eventBus.EventDailyNoteChanged, onPluginDailyNoteChanged);
        eventBus.unSubscribe(eventBus.EventUpdateAll, onPluginDailyNoteChanged);
        plugin?.eventBus.off('ws-main', onWsMain);
        plugin?.eventBus.off('sync-end', onExternalStructureEvent);
        plugin?.eventBus.off('opened-notebook', onExternalStructureEvent);
        plugin?.eventBus.off('closed-notebook', onExternalStructureEvent);
        if (externalRefreshTimer !== null) {
            clearTimeout(externalRefreshTimer);
            externalRefreshTimer = null;
        }
    });
</script>

<div class="dnt-view fn__flex-1 fn__flex-column">
    {#if state.form === 'workspace'}
        <div class="dnt-view__workspace">
            <NavRail
                hidden={state.railHidden}
                width={state.railWidth}
                miniCalOpen={state.miniCalOpen}
                railTab={state.railTab}
                wheelScrub={state.wheelScrub}
                {lanes}
                {focusedUid}
                {statusRevision}
                on:openCalendar={enterCalendar}
                on:refresh={triggerManualRefresh}
                on:hide={() => patchState({ railHidden: true })}
                on:resize={(event) => patchState({ railWidth: event.detail })}
                on:toggleMiniCal={() => patchState({ miniCalOpen: !state.miniCalOpen })}
                on:railTab={(event) => patchState({ railTab: event.detail })}
                on:toggleWheelScrub={() => patchState({ wheelScrub: !state.wheelScrub })}
                on:openNote={(event) => openNote(event.detail.date, event.detail.notebook, event.detail.split, event.detail.cell)}
                on:openDayAll={(event) => openDayAll(event.detail.date, event.detail.entries)}
            />

            <AdaptiveGrid
                {app}
                {lanes}
                {focusedUid}
                {spotlightUid}
                spotlightRatio={state.spotlightRatio}
                railHidden={state.railHidden}
                compactDensity={state.compactDensity}
                {statusRevision}
                on:showRail={() => patchState({ railHidden: false })}
                on:openCalendar={enterCalendar}
                on:focusLane={(event) => focusedUid = event.detail}
                on:stepLaneDate={(event) => stepLaneDate(event.detail.uid, event.detail.offset)}
                on:selectLaneNotebook={(event) => selectLaneNotebook(event.detail.uid, event.detail.notebook, event.detail.cell)}
                on:jumpToday={jumpFocusedToday}
                on:toggleSpotlight={(event) => toggleSpotlight(event.detail)}
                on:spotlightRatio={(event) => patchState({ spotlightRatio: event.detail })}
                on:toggleCompact={() => patchState({ compactDensity: !state.compactDensity })}
                on:addSplit={addSmartSplit}
                on:closeLane={(event) => closeLane(event.detail)}
                on:created={(event) => onLaneCreated(event.detail)}
            />
        </div>
    {:else}
        <CalendarGrid
            {app}
            span={state.calSpan}
            anchorDate={state.calAnchorDate}
            filterNotebookId={state.calFilterNotebookId}
            drawerWidth={state.calDrawerWidth}
            openLaneCount={lanes.length}
            peek={calendarPeek}
            {statusRevision}
            on:backToWorkspace={() => patchState({ form: 'workspace' })}
            on:span={(event) => patchState({ calSpan: event.detail })}
            on:navigate={(event) => navigateCalendar(event.detail)}
            on:today={() => patchState({ calAnchorDate: todayDate() })}
            on:selectMonth={(event) => patchState({ calSpan: 'month', calAnchorDate: event.detail })}
            on:filterNotebook={(event) => patchState({ calFilterNotebookId: event.detail })}
            on:peek={(event) => calendarPeek = event.detail}
            on:drawerWidth={(event) => patchState({ calDrawerWidth: event.detail })}
            on:openInWorkspace={(event) => openFromCalendar(event.detail)}
            on:openDayAllInWorkspace={(event) => openDayAllFromCalendar(event.detail)}
            on:created={() => statusRevision += 1}
        />
    {/if}
</div>
