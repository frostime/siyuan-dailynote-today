import * as serverApi from '@/serverApi';
import { eventBus } from '@/event-bus';
import { app } from '@/utils';

import { formatDate } from './basic';

/**
 * 创建指定日期的日记。日期、模板与文档属性均由思源内核处理。
 * @param notebook 目标笔记本
 * @param date 日记日期；省略时按今天处理，并保留真实当前时刻
 */
export async function createDailyNote(notebook: Notebook, date?: Date): Promise<string> {
    const today = new Date();
    const isToday = date === undefined || date.toDateString() === today.toDateString();
    const dateStr = isToday ? undefined : formatDate(date, '-');

    const response = await serverApi.createDailyNote(notebook.id, dateStr, app.appId);
    const docId = response.data?.id;
    if (response.code !== 0 || typeof docId !== 'string' || !docId) {
        throw new Error(`创建日记失败: ${response.msg || '未返回文档 ID'}`);
    }
    eventBus.publish(eventBus.EventDailyNoteChanged, { notebookId: notebook.id, docId });
    return docId;
}
