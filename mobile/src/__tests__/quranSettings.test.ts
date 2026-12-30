import { audioUrl, DEFAULT_QURAN_SETTINGS, fontFamily, parseQuranSettings, stepSize } from '../domain/quranSettings';
import { juzOf, pageBlocks, pageOf } from '../domain/quranPages';

describe('Koran-Einstellungen', () => {
  it('Standard bei fehlendem oder kaputtem Stand', () => {
    expect(parseQuranSettings(null)).toEqual(DEFAULT_QURAN_SETTINGS);
    expect(parseQuranSettings('{kaputt')).toEqual(DEFAULT_QURAN_SETTINGS);
  });
  it('übernimmt gültige Werte, verwirft unbekannte', () => {
    const s = parseQuranSettings(JSON.stringify({ font: 'naskh', size: 40, translation: '77', reciter: '3', mode: 'translation', lastPage: 42 }));
    expect(s).toEqual({ font: 'naskh', size: 40, translation: '77', reciter: '3', mode: 'translation', lastPage: 42, openLast: true, redAllah: true, verseHint: true });
    expect(parseQuranSettings(JSON.stringify({ verseHint: false })).verseHint).toBe(false);
    expect(parseQuranSettings(JSON.stringify({ redAllah: false })).redAllah).toBe(false);
    expect(parseQuranSettings(JSON.stringify({ mode: 'flow', openLast: false }))).toMatchObject({ mode: 'flow', openLast: false });
    const bad = parseQuranSettings(JSON.stringify({ font: 'comic', size: 13, translation: '999', reciter: 'x', mode: 'scroll', lastPage: 900 }));
    expect(bad).toEqual(DEFAULT_QURAN_SETTINGS);
  });
  it('alter Wert „mushaf“ wird zur Seitenansicht', () => expect(parseQuranSettings(JSON.stringify({ mode: 'mushaf' })).mode).toBe('page'));
  it('Schriftgröße in festen Stufen, mit Grenzen', () => {
    expect(stepSize(30, 1)).toBe(34);
    expect(stepSize(30, -1)).toBe(26);
    expect(stepSize(22, -1)).toBe(22);
    expect(stepSize(46, 1)).toBe(46);
  });
  it('Schriftfamilie', () => expect(fontFamily('amiri')).toBe('Amiri_400Regular'));
  it('Audio-URLs: relativ, protokollrelativ, absolut', () => {
    expect(audioUrl('Alafasy/mp3/001001.mp3')).toBe('https://verses.quran.com/Alafasy/mp3/001001.mp3');
    expect(audioUrl('//mirrors.quranicaudio.com/everyayah/Husary_64kbps/001001.mp3')).toBe('https://mirrors.quranicaudio.com/everyayah/Husary_64kbps/001001.mp3');
    expect(audioUrl('https://x.example/a.mp3')).toBe('https://x.example/a.mp3');
  });
});

describe('Juz und Seitenaufbau', () => {
  it('Juz bekannter Verse', () => {
    expect(juzOf(1, 1)).toBe(1);
    expect(juzOf(2, 141)).toBe(1);
    expect(juzOf(2, 142)).toBe(2);
    expect(juzOf(2, 255)).toBe(3);
    expect(juzOf(36, 1)).toBe(22);
    expect(juzOf(114, 6)).toBe(30);
  });
  it('Juz 30 beginnt auf Seite 582', () => expect(pageOf(78, 1)).toBe(582));
  it('Seite 1: Kopf al-Fatiha ohne extra Bismillah (es ist Vers 1)', () => {
    expect(pageBlocks(1)[0]).toEqual({ kind: 'header', surah: 1, bismillah: false });
  });
  it('Sure 9 hat keinen Bismillah-Kopf, andere Suren schon', () => {
    const p = pageOf(9, 1);
    expect(pageBlocks(p).find((b) => b.kind === 'header' && b.surah === 9)).toEqual({ kind: 'header', surah: 9, bismillah: false });
    expect(pageBlocks(pageOf(36, 1)).find((b) => b.kind === 'header')).toEqual({ kind: 'header', surah: 36, bismillah: true });
  });
  it('letzte Seite enthält drei Suren mit Köpfen', () => {
    expect(pageBlocks(604).filter((b) => b.kind === 'header').map((b) => (b.kind === 'header' ? b.surah : 0))).toEqual([112, 113, 114]);
  });
});
