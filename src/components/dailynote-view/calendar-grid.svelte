<script lang="ts">
    import { createEventDispatcher } from "svelte";
    import { showMessage } from "siyuan";
    import {
        addDays,
        buildCellFromIndexDocs,
        buildMonthGridCells,
        buildWeekDates,
        createDailyNoteCell,
        createLane,
        dateKey,
        listDailyNoteIndex,
        monthKey,
        notebookAccentColor,
        startOfWeek,
        todayDate,
        visibleNotebooks,
        weekdayBadgeLabel,
    } from "@/func/dailynote-view";
    import type { DailyNoteDateMap, DailyNoteIndexEntry } from "@/func/dailynote-view";
    import { i18n } from "@/utils";
    import DailyNoteLane from "./daily-note-lane.svelte";

    type CalendarNotebookEntry = { notebook: Notebook; docs: DailyNoteIndexEntry[] };
    type CalendarCell = { date: Date; key: string; inMonth: boolean; entries: CalendarNotebookEntry[] };

    const WEEKDAYS_ZH = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    const WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    export let app: any;
    export let span: DailyNoteViewSpan = 'month';
    export let anchorDate: Date = todayDate();
    export let filterNotebookId: NotebookId | 'all' = 'all';
    export let drawerWidth = 420;
    export let openLaneCount = 1;
    export let peek: DailyNoteViewCalendarPeek = null;
    export let statusRevision = 0;

    const dispatch = createEventDispatcher<{
        backToWorkspace: void;
        span: DailyNoteViewSpan;
        navigate: number;
        today: void;
        selectMonth: Date;
        filterNotebook: NotebookId | 'all';
        peek: DailyNoteViewCalendarPeek;
        drawerWidth: number;
        openInWorkspace: { date: Date; notebook: Notebook; split: boolean; cell?: DailyNoteCell };
        openDayAllInWorkspace: { date: Date; entries: { notebook: Notebook; cell?: DailyNoteCell }[] };
        created: void;
    }>();

    let notebooks: Notebook[] = visibleNotebooks();
    let indexMap: DailyNoteDateMap = new Map();
    let loading = false;
    let queryGeneration = 0;
    let lastQueryKey = '';
    let creatingNotebookId: NotebookId | null = null;
    let draggingDrawer = false;

    $: isZh = (window?.siyuan?.config?.lang || 'zh_CN').startsWith('zh');
    $: weekdays = isZh ? WEEKDAYS_ZH : WEEKDAYS_EN;
    $: todayKey = dateKey(todayDate());

    $: rawDates = span === 'year'
        ? []
        : span === 'week'
            ? buildWeekDates(anchorDate).map((date) => ({ date, key: dateKey(date), inMonth: true }))
            : buildMonthGridCells(anchorDate.getFullYear(), anchorDate.getMonth()).map((cell) => ({
                date: cell.date,
                key: cell.key,
                inMonth: cell.inMonth,
            }));

    $: periodLabel = (() => {
        if (span === 'week') {
            const start = startOfWeek(anchorDate);
            return `${dateKey(start)} ~ ${dateKey(addDays(start, 6))}`;
        }
        if (span === 'month') return monthKey(anchorDate);
        return `${anchorDate.getFullYear()}`;
    })();

    $: isCurrentPeriod = (() => {
        const today = todayDate();
        if (span === 'week') return dateKey(startOfWeek(anchorDate)) === dateKey(startOfWeek(today));
        if (span === 'month') return monthKey(anchorDate) === monthKey(today);
        return anchorDate.getFullYear() === today.getFullYear();
    })();

    $: refreshCalendar(span, anchorDate, statusRevision);

    $: filteredNotebooks = filterNotebookId === 'all'
        ? notebooks
        : notebooks.filter((nb) => nb.id === filterNotebookId);

    $: calendarCells = buildCalendarCells(rawDates, filteredNotebooks, indexMap);
    $: peekNotebook = peek && peek.kind === 'note'
        ? notebooks.find((nb) => nb.id === peek.notebookId) || null
        : null;
    $: peekLane = peek && peek.kind === 'note' && peekNotebook
        ? createLane('cal-peek', peek.date, peekNotebook, peek.cell)
        : null;
    $: peekDayEntries = buildDayEntries(peek && peek.kind === 'day' ? peek.date : null, notebooks, indexMap);
    $: peekDayExisting = peekDayEntries.filter((entry) => entry.docs.length > 0);

    async function refreshCalendar(currentSpan: DailyNoteViewSpan, currentAnchor: Date, revision: number) {
        const key = `${currentSpan}:${dateKey(currentAnchor)}:${revision}`;
        if (key === lastQueryKey) return;
        lastQueryKey = key;
        const generation = ++queryGeneration;
        notebooks = visibleNotebooks();

        if (currentSpan === 'year') {
            indexMap = new Map();
            loading = false;
            return;
        }

        const dates = currentSpan === 'week'
            ? buildWeekDates(currentAnchor)
            : buildMonthGridCells(currentAnchor.getFullYear(), currentAnchor.getMonth()).map((cell) => cell.date);
        if (dates.length === 0) {
            indexMap = new Map();
            loading = false;
            return;
        }

        const allowed = new Set(notebooks.map((nb) => nb.id));
        loading = true;
        try {
            const map = await listDailyNoteIndex(dates[0], dates[dates.length - 1], allowed);
            if (generation !== queryGeneration) return;
            indexMap = map;
        } catch (error) {
            if (generation === queryGeneration) indexMap = new Map();
            console.error(error);
        } finally {
            if (generation === queryGeneration) loading = false;
        }
    }

    function buildCalendarCells(
        dates: { date: Date; key: string; inMonth: boolean }[],
        nbs: Notebook[],
        map: DailyNoteDateMap,
    ): CalendarCell[] {
        return dates.map((item) => {
            const byNotebook = map.get(item.key);
            const entries = byNotebook
                ? nbs
                    .filter((nb) => (byNotebook.get(nb.id)?.length || 0) > 0)
                    .map((nb) => ({ notebook: nb, docs: byNotebook.get(nb.id) || [] }))
                : [];
            return { ...item, entries };
        });
    }

    function buildDayEntries(date: Date | null, nbs: Notebook[], map: DailyNoteDateMap): CalendarNotebookEntry[] {
        if (!date) return [];
        const byNotebook = map.get(dateKey(date));
        return nbs.map((notebook) => ({
            notebook,
            docs: byNotebook?.get(notebook.id) || [],
        }));
    }

    function shortDate(date: Date): string {
        return `${date.getMonth() + 1}/${date.getDate()}`;
    }

    function docPreview(doc?: DailyNoteIndexEntry): string {
        if (!doc) return '';
        const content = (doc.content || '').trim();
        if (content) return content;
        return (doc.hpath || '').trim();
    }

    function selectTag(date: Date, notebook: Notebook, docs?: DailyNoteIndexEntry[]) {
        const cell = buildCellFromIndexDocs(docs);
        dispatch('peek', { kind: 'note', date, notebookId: notebook.id, cell });
    }

    function selectDayCell(date: Date) {
        dispatch('peek', { kind: 'day', date });
    }

    async function createFromDayList(date: Date, notebook: Notebook) {
        if (creatingNotebookId) return;
        creatingNotebookId = notebook.id;
        try {
            const createdCell = await createDailyNoteCell(notebook, date);
            if (!createdCell) {
                showMessage(i18n.DailyNoteView.CreateFailed, 5000, 'error');
                return;
            }
            dispatch('peek', { kind: 'note', date, notebookId: notebook.id, cell: createdCell });
            dispatch('created');
        } catch (error) {
            console.error(error);
            showMessage(i18n.DailyNoteView.CreateFailed, 5000, 'error');
        } finally {
            creatingNotebookId = null;
        }
    }

    function startDrawerResize(event: MouseEvent) {
        event.preventDefault();
        draggingDrawer = true;
        const startX = event.clientX;
        const startWidth = drawerWidth;
        const onMove = (moveEvent: MouseEvent) => {
            const nextWidth = Math.max(300, Math.min(720, startWidth - (moveEvent.clientX - startX)));
            dispatch('drawerWidth', nextWidth);
        };
        const onUp = () => {
            draggingDrawer = false;
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
    }
</script>

<div class="dnt-view__calpage">
    <header class="dnt-view__cal-toolbar">
        <button class="b3-button b3-button--outline dnt-view__back-btn" on:click={() => dispatch('backToWorkspace')}>
            ← {i18n.DailyNoteView.BackToWorkspace} ({openLaneCount})
        </button>

        <div class="dnt-view__divider"></div>

        <div class="dnt-view__seg">
            <button class:dnt-view__seg-item--on={span === 'week'} on:click={() => dispatch('span', 'week')}>{i18n.DailyNoteView.Week}</button>
            <button class:dnt-view__seg-item--on={span === 'month'} on:click={() => dispatch('span', 'month')}>{i18n.DailyNoteView.Month}</button>
            <button class:dnt-view__seg-item--on={span === 'year'} on:click={() => dispatch('span', 'year')}>{i18n.DailyNoteView.Year}</button>
        </div>

        <div class="dnt-view__datenav">
            <button class="dnt-view__iconbtn dnt-view__iconbtn--sm" aria-label="prev" on:click={() => dispatch('navigate', -1)}>‹</button>
            <span class="dnt-view__datenav-label">{periodLabel}</span>
            <button class="dnt-view__iconbtn dnt-view__iconbtn--sm" aria-label="next" on:click={() => dispatch('navigate', 1)}>›</button>
        </div>
        <button class="dnt-view__chipbtn" disabled={isCurrentPeriod} on:click={() => dispatch('today')}>{i18n.DailyNoteView.Today}</button>

        <div class="dnt-view__spacer"></div>

        <div class="dnt-view__cal-filters">
            <button
                class="dnt-view__chipbtn"
                class:dnt-view__chipbtn--on={filterNotebookId === 'all'}
                on:click={() => dispatch('filterNotebook', 'all')}
            >{i18n.DailyNoteView.All}</button>
            {#each notebooks as nb (nb.id)}
                <button
                    class="dnt-view__chipbtn"
                    class:dnt-view__chipbtn--on={filterNotebookId === nb.id}
                    on:click={() => dispatch('filterNotebook', nb.id)}
                >
                    <span class="dnt-view__dot" style="background: {notebookAccentColor(nb.id, notebooks)};"></span>
                    <span>{nb.name}</span>
                </button>
            {/each}
        </div>
    </header>

    <div class="dnt-view__cal-split">
        <section class="dnt-view__calendar dnt-view__calendar--{span}">
            {#if span === 'year'}
                <div class="dnt-view__calendar-year">
                    {#each Array.from({ length: 12 }, (_, index) => index) as month}
                        <button on:click={() => dispatch('selectMonth', new Date(anchorDate.getFullYear(), month, 1))}>
                            {month + 1} {i18n.DailyNoteView.Month}
                        </button>
                    {/each}
                </div>
            {:else}
                <div class="dnt-view__calendar-grid dnt-view__calendar-grid--{span}">
                    {#if span === 'month'}
                        {#each weekdays as day}
                            <div class="dnt-view__calendar-cell dnt-view__calendar-dow">{day}</div>
                        {/each}
                    {/if}
                    {#each calendarCells as cell, index (cell.key)}
                        {@const isSelectedDay = peek && dateKey(peek.date) === cell.key}
                        <div
                            class="dnt-view__calendar-cell dnt-view__calendar-day"
                            class:dnt-view__calendar-cell--today={cell.key === todayKey}
                            class:dnt-view__calendar-cell--selected={isSelectedDay}
                            class:dnt-view__calendar-cell--dim={span === 'month' && !cell.inMonth}
                            class:dnt-view__week-card={span === 'week'}
                            role="button"
                            tabindex="0"
                            on:click={() => selectDayCell(cell.date)}
                            on:keydown={(event) => event.key === 'Enter' && selectDayCell(cell.date)}
                        >
                            {#if span === 'week'}
                                <header class="dnt-view__week-card-head">
                                    <span class="dnt-view__week-card-dow">{weekdays[index]}</span>
                                    <span class="dnt-view__week-card-date">{shortDate(cell.date)}</span>
                                    {#if cell.key === todayKey}
                                        <span class="dnt-view__week-card-today">{i18n.DailyNoteView.Today}</span>
                                    {/if}
                                </header>
                            {:else}
                                <span class="dnt-view__calendar-date">{cell.date.getDate()}</span>
                            {/if}

                            <div class="dnt-view__calendar-notebook-list">
                                {#each cell.entries.slice(0, 5) as entry (entry.notebook.id)}
                                    {@const isPeeking = peek && peek.kind === 'note' && dateKey(peek.date) === cell.key && peek.notebookId === entry.notebook.id}
                                    <button
                                        class="dnt-view__calendar-notebook-label"
                                        class:dnt-view__calendar-notebook-label--duplicate={entry.docs.length > 1}
                                        class:dnt-view__calendar-notebook-label--peeking={isPeeking}
                                        on:click|stopPropagation={() => selectTag(cell.date, entry.notebook, entry.docs)}
                                    >
                                        <span class="dnt-view__dot" style="background: {notebookAccentColor(entry.notebook.id, notebooks)};"></span>
                                        <span class="dnt-view__calendar-tag-text">
                                            {entry.docs.length > 1 ? '⚠ ' : ''}{entry.notebook.name}
                                        </span>
                                    </button>
                                {/each}
                                {#if cell.entries.length > 5}
                                    <span class="dnt-view__calendar-more">+{cell.entries.length - 5}</span>
                                {/if}
                            </div>
                        </div>
                    {/each}
                </div>
                {#if loading}<div class="dnt-view__calendar-loading">Loading...</div>{/if}
            {/if}
        </section>

        {#if peek}
            <!-- svelte-ignore a11y-no-static-element-interactions -->
            <div
                class="dnt-view__resizer"
                class:dnt-view__resizer--dragging={draggingDrawer}
                title={i18n.DailyNoteView.ResizeHint}
                on:mousedown={startDrawerResize}
            ></div>

            <aside class="dnt-view__peek-drawer" style="width: {drawerWidth}px;">
                {#if peek.kind === 'note' && peekLane && peekNotebook}
                    <header class="dnt-view__peek-head">
                        <span class="dnt-view__nb-badge">
                            <span class="dnt-view__dot" style="background: {notebookAccentColor(peekNotebook.id, notebooks)};"></span>
                            <span class="dnt-view__nb-badge-text">{peekNotebook.name}</span>
                        </span>
                        <span class="dnt-view__lane-date">{dateKey(peek.date)}</span>
                        <span class="dnt-view__lane-dow">{weekdayBadgeLabel(peek.date)}</span>
                        <div class="dnt-view__spacer"></div>
                        <button
                            class="dnt-view__chipbtn dnt-view__chipbtn--on"
                            on:click={() => dispatch('openInWorkspace', { date: peek.date, notebook: peekNotebook, split: false, cell: peek.cell })}
                        >↗ {i18n.DailyNoteView.OpenInWorkspace}</button>
                        <button
                            class="dnt-view__chipbtn"
                            on:click={() => dispatch('openInWorkspace', { date: peek.date, notebook: peekNotebook, split: true, cell: peek.cell })}
                        >+ {i18n.DailyNoteView.AddToSplit}</button>
                        <button
                            class="dnt-view__iconbtn dnt-view__iconbtn--xs dnt-view__iconbtn--ghost"
                            aria-label="close-drawer"
                            on:click={() => dispatch('peek', null)}
                        >×</button>
                    </header>
                    <div class="dnt-view__peek-body">
                        <DailyNoteLane
                            {app}
                            lane={peekLane}
                            hideHeader={true}
                            {statusRevision}
                            on:created={() => dispatch('created')}
                        />
                    </div>
                {:else if peek.kind === 'day'}
                    <header class="dnt-view__peek-head">
                        <strong>{dateKey(peek.date)} ({weekdayBadgeLabel(peek.date)})</strong>
                        <div class="dnt-view__spacer"></div>
                        {#if peekDayExisting.length > 1}
                            <button
                                class="dnt-view__chipbtn dnt-view__chipbtn--on"
                                on:click={() => dispatch('openDayAllInWorkspace', {
                                    date: peek.date,
                                    entries: peekDayExisting.map((entry) => ({
                                        notebook: entry.notebook,
                                        cell: buildCellFromIndexDocs(entry.docs),
                                    })),
                                })}
                            >↗ {i18n.DailyNoteView.OpenDayAllShort} ({peekDayExisting.length})</button>
                        {/if}
                        <button
                            class="dnt-view__iconbtn dnt-view__iconbtn--xs dnt-view__iconbtn--ghost"
                            aria-label="close-drawer"
                            on:click={() => dispatch('peek', null)}
                        >×</button>
                    </header>
                    <div class="dnt-view__peek-daylist">
                        {#each peekDayEntries as entry (entry.notebook.id)}
                            <div class="dnt-view__peek-daycard">
                                <div class="dnt-view__peek-dayinfo">
                                    <div class="dnt-view__peek-daytitle">
                                        <span
                                            class="dnt-view__dot"
                                            class:dnt-view__dot--hollow={entry.docs.length === 0}
                                            class:dnt-view__dot--dup={entry.docs.length > 1}
                                            style="background: {notebookAccentColor(entry.notebook.id, notebooks)};"
                                        ></span>
                                        <strong>{entry.notebook.name}</strong>
                                        <span class="dnt-view__ctx-label">
                                            {entry.docs.length > 1
                                                ? `${i18n.DailyNoteView.Duplicate} ${entry.docs.length}`
                                                : entry.docs.length === 1
                                                    ? i18n.DailyNoteView.exists
                                                    : i18n.DailyNoteView.Missing}
                                        </span>
                                    </div>
                                    {#if entry.docs.length > 0}
                                        <div class="dnt-view__peek-daysnip">{docPreview(entry.docs[0])}</div>
                                    {/if}
                                </div>

                                {#if entry.docs.length > 0}
                                    <button
                                        class="b3-button b3-button--outline"
                                        on:click={() => selectTag(peek.date, entry.notebook, entry.docs)}
                                    >{i18n.DailyNoteView.EditHere}</button>
                                {:else}
                                    <button
                                        class="b3-button b3-button--outline"
                                        disabled={creatingNotebookId !== null}
                                        on:click={() => createFromDayList(peek.date, entry.notebook)}
                                    >
                                        {creatingNotebookId === entry.notebook.id
                                            ? i18n.DailyNoteView.Creating
                                            : `+ ${i18n.DailyNoteView.CreateDailyNote}`}
                                    </button>
                                {/if}
                            </div>
                        {/each}
                    </div>
                {/if}
            </aside>
        {/if}
    </div>
</div>
