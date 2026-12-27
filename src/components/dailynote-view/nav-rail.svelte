<script lang="ts">
    import { createEventDispatcher, onDestroy, tick } from "svelte";
    import { Menu } from "siyuan";
    import {
        addDays,
        buildMonthGridCells,
        dateKey,
        laneKey,
        monthKey,
        normalizeDate,
        notebookAccentColor,
        notebookShortLabel,
        shortWeekdayLabel,
        todayDate,
        visibleNotebooks,
    } from "@/func/dailynote-view/state";
    import {
        buildCellFromIndexDocs,
        listDailyNoteIndex,
        mergeDailyNoteDateMaps,
    } from "@/func/dailynote-view/resolver";
    import type { DailyNoteDateMap, DailyNoteIndexEntry } from "@/func/dailynote-view/resolver";
    import { i18n } from "@/utils";

    type FeedItem = {
        date: Date;
        dateStr: string;
        notebook: Notebook;
        docs: DailyNoteIndexEntry[];
    };

    type FeedGroup = {
        date: Date;
        dateStr: string;
        items: FeedItem[];
    };

    type ScrubPreview = {
        date: Date;
        dateStr: string;
        notebook: Notebook;
        cell?: DailyNoteCell;
    };

    const WEEKDAYS_ZH = ['一', '二', '三', '四', '五', '六', '日'];
    const WEEKDAYS_EN = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    const INITIAL_DAYS = 30;
    const LOAD_MORE_STEP = 30;
    const SCROLL_PREFETCH_THRESHOLD = 72;
    const WHEEL_STEP_THROTTLE_MS = 90;
    const WHEEL_COMMIT_DEBOUNCE_MS = 220;

    export let hidden = false;
    export let width = 218;
    export let miniCalOpen = true;
    export let railTab: DailyNoteViewRailTab = 'matrix';
    export let wheelScrub = false;
    export let lanes: DailyNoteLane[] = [];
    export let focusedUid = '';
    export let statusRevision = 0;

    const dispatch = createEventDispatcher<{
        openCalendar: void;
        refresh: void;
        hide: void;
        resize: number;
        toggleMiniCal: void;
        railTab: DailyNoteViewRailTab;
        toggleWheelScrub: void;
        openNote: { date: Date; notebook: Notebook; split: boolean; cell?: DailyNoteCell };
        openDayAll: { date: Date; entries: { notebook: Notebook; cell?: DailyNoteCell }[] };
    }>();

    let notebooks: Notebook[] = visibleNotebooks();
    let miniCalMonth: Date = normalizeDate(new Date(todayDate().getFullYear(), todayDate().getMonth(), 1));

    // Decoupled window state for Matrix / Feed (incremental backwards chunks + re-anchoring on far mini-cal jumps).
    let rangeEnd: Date = addDays(todayDate(), 1);
    let rangeStart: Date = addDays(rangeEnd, -(INITIAL_DAYS - 1));
    let rangeMap: DailyNoteDateMap = new Map();
    let loadingRange = false;
    let loadingEarlier = false;
    let rangeGeneration = 0;

    // Decoupled month-only cache for Mini Calendar (never drags a huge multi-month gap into one query).
    let miniCalCache = new Map<string, DailyNoteDateMap>();
    let miniCalMap: DailyNoteDateMap = new Map();
    let miniCalGeneration = 0;
    let lastMiniCalKey = '';
    let lastRevision = -1;

    // Decoupled instant scrub cursor + debounced Protyle mount (Feed only, zero layout shift).
    let feedScrollEl: HTMLDivElement;
    let scrubPreview: ScrubPreview | null = null;
    let scrubTimer: ReturnType<typeof setTimeout> | null = null;
    let lastWheelAt = 0;

    let feedFilterNotebookId: NotebookId | 'all' = 'all';
    let dragging = false;

    $: isZh = (window?.siyuan?.config?.lang || 'zh_CN').startsWith('zh');
    $: dowHeaders = isZh ? WEEKDAYS_ZH : WEEKDAYS_EN;
    $: todayKey = dateKey(todayDate());
    $: defaultTopDate = addDays(todayDate(), 1);
    $: isReanchoredEarlier = dateKey(rangeEnd) < dateKey(defaultTopDate);

    $: focusedLane = lanes.find((lane) => lane.uid === focusedUid) || lanes[0];
    $: effectiveDateKey = scrubPreview ? scrubPreview.dateStr : (focusedLane ? dateKey(focusedLane.date) : todayKey);
    $: effectiveCellKey = scrubPreview
        ? laneKey(scrubPreview.date, scrubPreview.notebook.id)
        : (focusedLane?.key || '');
    $: openKeys = new Set(lanes.map((lane) => lane.key));
    $: openDates = new Set(lanes.map((lane) => dateKey(lane.date)));

    $: rangeDates = buildDescendingDateList(rangeStart, rangeEnd);
    $: miniCalCells = buildMonthGridCells(miniCalMonth.getFullYear(), miniCalMonth.getMonth());

    $: if (statusRevision !== lastRevision) {
        lastRevision = statusRevision;
        notebooks = visibleNotebooks();
        miniCalCache = new Map();
        lastMiniCalKey = '';
        void refreshFullCurrentRange();
        void refreshMiniCalMonth(miniCalMonth, true);
    }

    $: void refreshMiniCalMonth(miniCalMonth, false);

    $: feedItems = buildFeedItems(rangeDates, notebooks, feedFilterNotebookId, rangeMap);
    $: feedGroups = groupFeedItems(feedItems);

    onDestroy(() => {
        clearScrubTimer();
    });

    function clearScrubTimer() {
        if (scrubTimer !== null) {
            clearTimeout(scrubTimer);
            scrubTimer = null;
        }
    }

    function cancelScrub() {
        clearScrubTimer();
        scrubPreview = null;
    }

    function buildDescendingDateList(start: Date, end: Date): Date[] {
        const result: Date[] = [];
        const startTime = normalizeDate(start).getTime();
        let cursor = normalizeDate(end);
        while (cursor.getTime() >= startTime && result.length < 1200) {
            result.push(cursor);
            cursor = addDays(cursor, -1);
        }
        return result;
    }

    // ── Decoupled Mini Calendar query (42 days only, cached per month) ───────

    async function refreshMiniCalMonth(monthDate: Date, force: boolean) {
        const key = `${monthKey(monthDate)}:${statusRevision}`;
        if (!force && key === lastMiniCalKey) return;
        lastMiniCalKey = key;

        const cached = !force ? miniCalCache.get(key) : undefined;
        if (cached) {
            miniCalMap = cached;
            return;
        }

        const cells = buildMonthGridCells(monthDate.getFullYear(), monthDate.getMonth());
        if (cells.length === 0) return;

        const generation = ++miniCalGeneration;
        const allowed = new Set(notebooks.map((nb) => nb.id));
        try {
            const map = await listDailyNoteIndex(cells[0].date, cells[cells.length - 1].date, allowed);
            if (generation !== miniCalGeneration) return;
            miniCalCache.set(key, map);
            miniCalMap = map;
        } catch (error) {
            if (generation === miniCalGeneration) miniCalMap = new Map();
            console.error(error);
        }
    }

    // ── Incremental Matrix / Feed range queries ──────────────────────────────

    async function refreshFullCurrentRange() {
        const generation = ++rangeGeneration;
        const allowed = new Set(notebooks.map((nb) => nb.id));
        loadingRange = true;
        loadingEarlier = false;
        try {
            const map = await listDailyNoteIndex(rangeStart, rangeEnd, allowed);
            if (generation !== rangeGeneration) return;
            rangeMap = map;
        } catch (error) {
            if (generation === rangeGeneration) rangeMap = new Map();
            console.error(error);
        } finally {
            if (generation === rangeGeneration) loadingRange = false;
        }
    }

    async function loadEarlierChunk() {
        if (loadingRange || loadingEarlier) return;
        const chunkEnd = addDays(rangeStart, -1);
        const chunkStart = addDays(rangeStart, -LOAD_MORE_STEP);
        const generation = rangeGeneration;
        const allowed = new Set(notebooks.map((nb) => nb.id));
        loadingEarlier = true;
        try {
            const incoming = await listDailyNoteIndex(chunkStart, chunkEnd, allowed);
            if (generation !== rangeGeneration) return;
            rangeStart = chunkStart;
            rangeMap = mergeDailyNoteDateMaps(rangeMap, incoming);
        } catch (error) {
            console.error(error);
        } finally {
            if (generation === rangeGeneration) loadingEarlier = false;
        }
    }

    function reanchorRangeAround(anchor: Date) {
        const tomorrow = addDays(todayDate(), 1);
        const candidateEnd = addDays(normalizeDate(anchor), 7);
        rangeEnd = candidateEnd > tomorrow ? tomorrow : candidateEnd;
        rangeStart = addDays(rangeEnd, -(INITIAL_DAYS - 1));
        rangeMap = new Map();
        void refreshFullCurrentRange();
    }

    function resetRangeToRecent() {
        rangeEnd = addDays(todayDate(), 1);
        rangeStart = addDays(rangeEnd, -(INITIAL_DAYS - 1));
        rangeMap = new Map();
        void refreshFullCurrentRange();
    }

    function handleListScroll(event: Event) {
        const target = event.currentTarget as HTMLElement | null;
        if (!target) return;
        const remaining = target.scrollHeight - target.scrollTop - target.clientHeight;
        if (remaining <= SCROLL_PREFETCH_THRESHOLD) {
            void loadEarlierChunk();
        }
    }

    // ── Projections ──────────────────────────────────────────────────────────

    function docsAt(dateStr: string, notebookId: NotebookId, map: DailyNoteDateMap): DailyNoteIndexEntry[] {
        return map.get(dateStr)?.get(notebookId) || [];
    }

    function notebooksWithDocsOn(dateStr: string, list: Notebook[], map: DailyNoteDateMap): Notebook[] {
        const byNotebook = map.get(dateStr);
        if (!byNotebook) return [];
        return list.filter((nb) => (byNotebook.get(nb.id)?.length || 0) > 0);
    }

    function buildDayEntries(dateStr: string, list: Notebook[], map: DailyNoteDateMap) {
        return notebooksWithDocsOn(dateStr, list, map).map((notebook) => ({
            notebook,
            cell: buildCellFromIndexDocs(docsAt(dateStr, notebook.id, map)),
        }));
    }

    function buildFeedItems(
        dates: Date[],
        list: Notebook[],
        filterId: NotebookId | 'all',
        map: DailyNoteDateMap,
    ): FeedItem[] {
        const targetNotebooks = filterId === 'all' ? list : list.filter((nb) => nb.id === filterId);
        const items: FeedItem[] = [];
        for (const date of dates) {
            const key = dateKey(date);
            const byNotebook = map.get(key);
            if (!byNotebook) continue;
            for (const notebook of targetNotebooks) {
                const docs = byNotebook.get(notebook.id);
                if (docs && docs.length > 0) {
                    items.push({ date, dateStr: key, notebook, docs });
                }
            }
        }
        return items;
    }

    function groupFeedItems(items: FeedItem[]): FeedGroup[] {
        const groups: FeedGroup[] = [];
        for (const item of items) {
            const last = groups[groups.length - 1];
            if (!last || last.dateStr !== item.dateStr) {
                groups.push({ date: item.date, dateStr: item.dateStr, items: [item] });
            } else {
                last.items.push(item);
            }
        }
        return groups;
    }

    function snippetLabel(doc: DailyNoteIndexEntry): string {
        const title = (doc.content || '').trim();
        if (title) return title;
        const hpath = (doc.hpath || '').trim();
        return hpath ? hpath.split('/').filter(Boolean).pop() || hpath : doc.id;
    }

    // ── Immediate click navigation (passes cached cell to skip redundant API) ─

    function emitOpenImmediate(date: Date, notebook: Notebook, split: boolean, sourceMap: DailyNoteDateMap) {
        cancelScrub();
        const docs = docsAt(dateKey(date), notebook.id, sourceMap);
        const cell = buildCellFromIndexDocs(docs);
        dispatch('openNote', { date, notebook, split, cell });
    }

    function emitOpenDayAll(date: Date, entries: { notebook: Notebook; cell?: DailyNoteCell }[]) {
        cancelScrub();
        if (entries.length === 0) return;
        if (entries.length === 1) {
            dispatch('openNote', { date, notebook: entries[0].notebook, split: false, cell: entries[0].cell });
            return;
        }
        dispatch('openDayAll', { date, entries });
    }

    function shiftMiniMonth(offset: number) {
        miniCalMonth = new Date(miniCalMonth.getFullYear(), miniCalMonth.getMonth() + offset, 1);
    }

    function jumpToday() {
        const today = todayDate();
        miniCalMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        if (isReanchoredEarlier) {
            resetRangeToRecent();
        }
        const targetNotebook = focusedLane?.notebook || notebooks[0];
        if (targetNotebook) {
            emitOpenImmediate(today, targetNotebook, false, miniCalMap.has(todayKey) ? miniCalMap : rangeMap);
        }
    }

    function pickMiniDay(date: Date, event: MouseEvent) {
        const key = dateKey(date);
        const normalized = normalizeDate(date);
        const currentNotebook = focusedLane?.notebook || notebooks[0];
        if (!currentNotebook) return;

        if (normalized < rangeStart || normalized > rangeEnd) {
            reanchorRangeAround(normalized);
        }

        const hasCurrent = docsAt(key, currentNotebook.id, miniCalMap).length > 0;
        const fallbackExisting = notebooksWithDocsOn(key, notebooks, miniCalMap)[0];
        const targetNotebook = hasCurrent ? currentNotebook : (fallbackExisting || currentNotebook);
        emitOpenImmediate(normalized, targetNotebook, event.shiftKey || event.ctrlKey || event.metaKey, miniCalMap);
    }

    function pickMatrixCell(date: Date, notebook: Notebook, event: MouseEvent) {
        emitOpenImmediate(date, notebook, event.shiftKey || event.ctrlKey || event.metaKey, rangeMap);
    }

    // Clicking a matrix row date label opens all existing daily notes of that day at once.
    function pickMatrixDate(date: Date) {
        const key = dateKey(date);
        const entries = buildDayEntries(key, notebooks, rangeMap);
        if (entries.length > 0) {
            emitOpenDayAll(date, entries);
            return;
        }
        const currentNotebook = focusedLane?.notebook || notebooks[0];
        if (currentNotebook) {
            emitOpenImmediate(date, currentNotebook, false, rangeMap);
        }
    }

    function pickNotebookColumn(notebook: Notebook) {
        const currentDate = focusedLane?.date || todayDate();
        if (docsAt(dateKey(currentDate), notebook.id, rangeMap).length > 0) {
            emitOpenImmediate(currentDate, notebook, false, rangeMap);
            return;
        }
        for (const date of rangeDates) {
            if (docsAt(dateKey(date), notebook.id, rangeMap).length > 0) {
                emitOpenImmediate(date, notebook, false, rangeMap);
                return;
            }
        }
        emitOpenImmediate(currentDate, notebook, false, rangeMap);
    }

    function openCellContextMenu(event: MouseEvent, date: Date, notebook: Notebook) {
        event.preventDefault();
        event.stopPropagation();
        const key = dateKey(date);
        const dayEntries = buildDayEntries(key, notebooks, rangeMap);
        const menu = new Menu('dnt-view-matrix-cell');
        menu.addItem({
            label: i18n.DailyNoteView.OpenInFocused,
            icon: 'iconFocus',
            click: () => emitOpenImmediate(date, notebook, false, rangeMap),
        });
        menu.addItem({
            label: i18n.DailyNoteView.OpenInNewSplit,
            icon: 'iconSplitLR',
            click: () => emitOpenImmediate(date, notebook, true, rangeMap),
        });
        if (dayEntries.length > 0) {
            menu.addSeparator();
            menu.addItem({
                label: `${i18n.DailyNoteView.OpenAllOfDay} (${dayEntries.length})`,
                icon: 'iconLayout',
                click: () => emitOpenDayAll(date, dayEntries),
            });
        }
        menu.open({ x: event.clientX, y: event.clientY });
    }

    // ── Feed-only Wheel Scrub (0ms highlight + auto scrollIntoView + 220ms Protyle mount) ──

    async function scrollActiveFeedItemIntoView(itemKey: string) {
        await tick();
        if (!feedScrollEl) return;
        const target = feedScrollEl.querySelector(`[data-feed-key="${CSS.escape(itemKey)}"]`) as HTMLElement | null;
        target?.scrollIntoView({ block: 'nearest' });
    }

    function scheduleScrubCommit(preview: ScrubPreview) {
        scrubPreview = preview;
        void scrollActiveFeedItemIntoView(laneKey(preview.date, preview.notebook.id));
        clearScrubTimer();
        scrubTimer = setTimeout(() => {
            scrubTimer = null;
            const target = scrubPreview;
            scrubPreview = null;
            if (!target) return;
            dispatch('openNote', {
                date: target.date,
                notebook: target.notebook,
                split: false,
                cell: target.cell,
            });
        }, WHEEL_COMMIT_DEBOUNCE_MS);
    }

    function handleFeedWheel(event: WheelEvent) {
        if ((!wheelScrub && !event.altKey) || feedItems.length === 0) return;
        event.preventDefault();
        const now = Date.now();
        if (now - lastWheelAt < WHEEL_STEP_THROTTLE_MS) return;
        lastWheelAt = now;

        const currentDateStr = scrubPreview ? scrubPreview.dateStr : (focusedLane ? dateKey(focusedLane.date) : todayKey);
        const currentNotebookId = scrubPreview ? scrubPreview.notebook.id : focusedLane?.notebook.id;
        const currentIndex = feedItems.findIndex(
            (item) => item.dateStr === currentDateStr && item.notebook.id === currentNotebookId,
        );
        const step = event.deltaY > 0 ? 1 : -1;

        let nextIndex: number;
        if (currentIndex === -1) {
            if (step < 0) return;
            nextIndex = 0;
        } else {
            nextIndex = Math.max(0, Math.min(feedItems.length - 1, currentIndex + step));
            if (nextIndex === currentIndex) return;
        }

        if (step > 0 && nextIndex >= feedItems.length - 3) {
            void loadEarlierChunk();
        }

        const next = feedItems[nextIndex];
        if (!next) return;
        scheduleScrubCommit({
            date: next.date,
            dateStr: next.dateStr,
            notebook: next.notebook,
            cell: buildCellFromIndexDocs(next.docs),
        });
    }

    function startResize(event: MouseEvent) {
        event.preventDefault();
        dragging = true;
        const startX = event.clientX;
        const startWidth = width;
        const onMove = (moveEvent: MouseEvent) => {
            const nextWidth = Math.max(176, Math.min(360, startWidth + (moveEvent.clientX - startX)));
            dispatch('resize', nextWidth);
        };
        const onUp = () => {
            dragging = false;
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
    }
</script>

{#if !hidden}
    <aside class="dnt-view__rail" style="width: {width}px;">
        <header class="dnt-view__rail-top">
            <button class="b3-button b3-button--outline dnt-view__rail-calbtn" on:click={() => dispatch('openCalendar')}>
                {i18n.DailyNoteView.BigCalendar}
            </button>
            <button
                class="dnt-view__iconbtn dnt-view__iconbtn--sm"
                title={i18n.DailyNoteView.Refresh}
                aria-label={i18n.DailyNoteView.Refresh}
                on:click={() => dispatch('refresh')}
            >↻</button>
            <button
                class="dnt-view__iconbtn dnt-view__iconbtn--sm"
                title={i18n.DailyNoteView.HideNav}
                aria-label={i18n.DailyNoteView.HideNav}
                on:click={() => dispatch('hide')}
            >⇤</button>
        </header>

        <section class="dnt-view__minical-wrap">
            <div class="dnt-view__minical-bar">
                <button class="dnt-view__textbtn" on:click={() => dispatch('toggleMiniCal')}>
                    <span>{miniCalOpen ? '▾' : '▸'}</span>
                    <strong>{monthKey(miniCalMonth)}</strong>
                </button>
                <div class="dnt-view__minical-nav">
                    <button class="dnt-view__iconbtn dnt-view__iconbtn--xs" aria-label="prev-month" on:click={() => shiftMiniMonth(-1)}>‹</button>
                    <button class="dnt-view__textbtn" on:click={jumpToday}>{i18n.DailyNoteView.Today}</button>
                    <button class="dnt-view__iconbtn dnt-view__iconbtn--xs" aria-label="next-month" on:click={() => shiftMiniMonth(1)}>›</button>
                </div>
            </div>

            {#if miniCalOpen}
                <div class="dnt-view__minical-grid">
                    {#each dowHeaders as dow}
                        <div class="dnt-view__minical-dow">{dow}</div>
                    {/each}
                    {#each miniCalCells as cell (cell.key)}
                        {@const dayNbs = notebooksWithDocsOn(cell.key, notebooks, miniCalMap)}
                        <button
                            class="dnt-view__minical-day"
                            class:dnt-view__minical-day--dim={!cell.inMonth}
                            class:dnt-view__minical-day--today={cell.key === todayKey}
                            class:dnt-view__minical-day--active={cell.key === effectiveDateKey}
                            title={cell.key}
                            on:click={(event) => pickMiniDay(cell.date, event)}
                        >
                            <span>{cell.dayNum}</span>
                            <span class="dnt-view__minical-dots">
                                {#each dayNbs.slice(0, 3) as nb}
                                    <span style="background: {notebookAccentColor(nb.id, notebooks)};"></span>
                                {/each}
                            </span>
                        </button>
                    {/each}
                </div>
            {/if}
        </section>

        <div class="dnt-view__rail-subbar">
            <div class="dnt-view__seg dnt-view__seg--compact">
                <button
                    class:dnt-view__seg-item--on={railTab === 'matrix'}
                    on:click={() => { cancelScrub(); dispatch('railTab', 'matrix'); }}
                >{i18n.DailyNoteView.Matrix}</button>
                <button
                    class:dnt-view__seg-item--on={railTab === 'feed'}
                    on:click={() => dispatch('railTab', 'feed')}
                >{i18n.DailyNoteView.Feed}</button>
            </div>
            {#if railTab === 'feed'}
                <button
                    class="dnt-view__chipbtn"
                    class:dnt-view__chipbtn--on={wheelScrub}
                    title={i18n.DailyNoteView.WheelScrubHint}
                    on:click={() => dispatch('toggleWheelScrub')}
                >⚡{i18n.DailyNoteView.WheelScrub}</button>
            {/if}
        </div>

        {#if isReanchoredEarlier}
            <div class="dnt-view__rail-reanchor">
                <button class="dnt-view__textbtn" on:click={resetRangeToRecent}>
                    ↑ {i18n.DailyNoteView.BackToRecent}
                </button>
            </div>
        {/if}

        {#if railTab === 'matrix'}
            <div class="dnt-view__matrix-scroll" on:scroll={handleListScroll}>
                <div class="dnt-view__matrix-inner">
                    <div class="dnt-view__matrix-head">
                        <span class="dnt-view__matrix-datecol">{i18n.DailyNoteView.DateColumn}</span>
                        {#each notebooks as nb (nb.id)}
                            <button
                                class="dnt-view__matrix-nbcol"
                                title={nb.name}
                                on:click={() => pickNotebookColumn(nb)}
                            >
                                <span class="dnt-view__dot" style="background: {notebookAccentColor(nb.id, notebooks)};"></span>
                                <span>{notebookShortLabel(nb.name)}</span>
                            </button>
                        {/each}
                    </div>

                    {#each rangeDates as date (dateKey(date))}
                        {@const key = dateKey(date)}
                        {@const dayDocCount = notebooksWithDocsOn(key, notebooks, rangeMap).length}
                        <div
                            class="dnt-view__matrix-row"
                            class:dnt-view__matrix-row--focus={key === effectiveDateKey}
                            class:dnt-view__matrix-row--open={key !== effectiveDateKey && openDates.has(key)}
                        >
                            <button
                                class="dnt-view__matrix-datebtn"
                                class:dnt-view__matrix-datebtn--today={key === todayKey}
                                title={dayDocCount > 1 ? `${key} · ${i18n.DailyNoteView.OpenAllOfDay} (${dayDocCount})` : key}
                                on:click={() => pickMatrixDate(date)}
                            >
                                {key.slice(5)} {shortWeekdayLabel(date)}
                            </button>
                            {#each notebooks as nb (nb.id)}
                                {@const docs = docsAt(key, nb.id, rangeMap)}
                                {@const cellKey = `${key}:${nb.id}`}
                                {@const isFocused = effectiveCellKey === cellKey}
                                {@const isOpen = openKeys.has(cellKey)}
                                {@const color = notebookAccentColor(nb.id, notebooks)}
                                <button
                                    class="dnt-view__matrix-cell"
                                    class:dnt-view__matrix-cell--exists={docs.length > 0}
                                    class:dnt-view__matrix-cell--missing={docs.length === 0}
                                    class:dnt-view__matrix-cell--dup={docs.length > 1}
                                    class:dnt-view__matrix-cell--open={isOpen && !isFocused}
                                    class:dnt-view__matrix-cell--focused={isFocused}
                                    style={docs.length > 0 ? `background: ${color};` : ''}
                                    title={`${key} · ${nb.name} (${docs.length > 1 ? `${i18n.DailyNoteView.Duplicate} ${docs.length}` : docs.length === 1 ? i18n.DailyNoteView.exists : i18n.DailyNoteView.Missing})`}
                                    on:click={(event) => pickMatrixCell(date, nb, event)}
                                    on:contextmenu={(event) => openCellContextMenu(event, date, nb)}
                                ></button>
                            {/each}
                        </div>
                    {/each}

                    <div class="dnt-view__rail-more">
                        <button class="dnt-view__textbtn" disabled={loadingRange || loadingEarlier} on:click={loadEarlierChunk}>
                            {loadingRange || loadingEarlier ? '…' : i18n.DailyNoteView.LoadEarlier}
                        </button>
                    </div>
                </div>
            </div>
        {:else}
            <div class="dnt-view__feed-filters">
                <button
                    class="dnt-view__chipbtn"
                    class:dnt-view__chipbtn--on={feedFilterNotebookId === 'all'}
                    on:click={() => feedFilterNotebookId = 'all'}
                >{i18n.DailyNoteView.All}</button>
                {#each notebooks as nb (nb.id)}
                    <button
                        class="dnt-view__chipbtn"
                        class:dnt-view__chipbtn--on={feedFilterNotebookId === nb.id}
                        on:click={() => feedFilterNotebookId = nb.id}
                    >
                        <span class="dnt-view__dot" style="background: {notebookAccentColor(nb.id, notebooks)};"></span>
                        <span>{nb.name}</span>
                    </button>
                {/each}
            </div>

            <div class="dnt-view__feed-scroll" bind:this={feedScrollEl} on:wheel|nonpassive={handleFeedWheel} on:scroll={handleListScroll}>
                {#if feedGroups.length === 0 && !loadingRange}
                    <div class="dnt-view__rail-empty">{i18n.DailyNoteView.NoExistingNotes}</div>
                {:else}
                    {#each feedGroups as group (group.dateStr)}
                        <div class="dnt-view__feed-day">
                            <span>{group.dateStr.slice(5)} {shortWeekdayLabel(group.date)}{group.dateStr === todayKey ? ` · ${i18n.DailyNoteView.Today}` : ''}</span>
                            {#if group.items.length > 1}
                                <button
                                    class="dnt-view__textbtn dnt-view__feed-day-openall"
                                    title={`${i18n.DailyNoteView.OpenAllOfDay} (${group.items.length})`}
                                    on:click={() => emitOpenDayAll(
                                        group.date,
                                        group.items.map((item) => ({ notebook: item.notebook, cell: buildCellFromIndexDocs(item.docs) })),
                                    )}
                                >{i18n.DailyNoteView.OpenDayAllShort}</button>
                            {/if}
                        </div>
                        {#each group.items as item (`${item.dateStr}:${item.notebook.id}`)}
                            {@const itemKey = `${item.dateStr}:${item.notebook.id}`}
                            {@const isFocused = effectiveCellKey === itemKey}
                            {@const isOpen = openKeys.has(itemKey)}
                            <div
                                class="dnt-view__feed-item"
                                class:dnt-view__feed-item--focused={isFocused}
                                class:dnt-view__feed-item--open={isOpen && !isFocused}
                                data-feed-key={itemKey}
                                role="button"
                                tabindex="0"
                                on:click={(event) => emitOpenImmediate(item.date, item.notebook, event.shiftKey || event.ctrlKey || event.metaKey, rangeMap)}
                                on:keydown={(event) => event.key === 'Enter' && emitOpenImmediate(item.date, item.notebook, false, rangeMap)}
                            >
                                <span
                                    class="dnt-view__dot"
                                    class:dnt-view__dot--dup={item.docs.length > 1}
                                    style="background: {notebookAccentColor(item.notebook.id, notebooks)}; margin-top: 5px;"
                                ></span>
                                <div class="dnt-view__feed-body">
                                    <div class="dnt-view__feed-top">
                                        <span>{item.notebook.name}</span>
                                        {#if item.docs.length > 1}
                                            <span class="dnt-view__status--duplicate">⚠{item.docs.length}</span>
                                        {/if}
                                    </div>
                                    <div class="dnt-view__feed-snip">{snippetLabel(item.docs[0])}</div>
                                </div>
                                <button
                                    class="dnt-view__iconbtn dnt-view__iconbtn--xs dnt-view__feed-add"
                                    title={i18n.DailyNoteView.OpenInNewSplit}
                                    on:click|stopPropagation={() => emitOpenImmediate(item.date, item.notebook, true, rangeMap)}
                                >+</button>
                            </div>
                        {/each}
                    {/each}
                {/if}
                <div class="dnt-view__rail-more">
                    <button class="dnt-view__textbtn" disabled={loadingRange || loadingEarlier} on:click={loadEarlierChunk}>
                        {loadingRange || loadingEarlier ? '…' : i18n.DailyNoteView.LoadEarlier}
                    </button>
                </div>
            </div>
        {/if}
    </aside>

    <!-- svelte-ignore a11y-no-static-element-interactions -->
    <div
        class="dnt-view__resizer"
        class:dnt-view__resizer--dragging={dragging}
        title={i18n.DailyNoteView.ResizeHint}
        on:mousedown={startResize}
    ></div>
{/if}
