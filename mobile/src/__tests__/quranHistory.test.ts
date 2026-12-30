import { addVisit, EMPTY_QURAN_LOG, MAX_HISTORY, parseQuranLog } from '../domain/quranHistory';

describe('Verlauf „Zuletzt gelesen“', () => {
  it('zeigt nur die letzten fünf Seiten, neueste oben, jede Seite einmal', () => {
    let log = EMPTY_QURAN_LOG;
    for (const p of [1, 2, 3, 4, 5, 6, 7, 3]) log = addVisit(log, p, '2026-12-16T10:00:00Z');
    expect(MAX_HISTORY).toBe(5);
    expect(log.history.map((h) => h.page)).toEqual([3, 7, 6, 5, 4]);
  });
  it('ältere gespeicherte Stände mit 20 Einträgen werden beim Lesen gekürzt', () => {
    const history = Array.from({ length: 20 }, (_, i) => ({ page: i + 1, at: '2026-12-16T10:00:00Z' }));
    expect(parseQuranLog(JSON.stringify({ history, bookmarks: [] })).history).toHaveLength(5);
  });
});
