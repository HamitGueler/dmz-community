import { inputFromRich, isWebUrl, parseYoutube, repeatLabel, richFromInput } from '../domain/rich';
import { EMPTY_RICH } from '../domain/types';

describe('Bild, Links, Video und Wiederholung eines Eintrags', () => {
  it('liest YouTube-IDs wie das Backend', () => {
    for (const url of ['dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ?t=5',
      'https://m.youtube.com/watch?feature=x&v=dQw4w9WgXcQ', 'https://www.youtube.com/shorts/dQw4w9WgXcQ', 'https://youtube.com/live/dQw4w9WgXcQ']) {
      expect(parseYoutube(url)).toBe('dQw4w9WgXcQ');
    }
    for (const bad of ['', null, 'https://vimeo.com/123', 'https://evil.example/watch?v=dQw4w9WgXcQ', 'zu-kurz']) expect(parseYoutube(bad)).toBeNull();
  });

  it('lässt nur Webadressen als Links zu', () => {
    expect(isWebUrl('https://a.de/x')).toBe(true);
    expect(isWebUrl('javascript:alert(1)')).toBe(false);
    expect(isWebUrl('https://mit leerzeichen.de')).toBe(false);
    expect(isWebUrl(null)).toBe(false);
  });

  it('baut im Demo-Modus dasselbe Modell wie der Server und zurück', () => {
    expect(richFromInput(undefined)).toBe(EMPTY_RICH);
    const rich = richFromInput({
      details: '  Text  ', imageId: null, youtube: 'https://youtu.be/dQw4w9WgXcQ', repeatEveryDays: 7, nextRepeatAt: '2027-01-01T18:00:00Z',
      links: [{ title: ' Seite ', url: ' https://a.de ' }, { title: 'kaputt', url: 'ftp://a.de' }, { title: null, url: null }],
    });
    expect(rich).toEqual({ details: 'Text', imageId: null, links: [{ title: 'Seite', url: 'https://a.de' }], youtubeId: 'dQw4w9WgXcQ', repeatEveryDays: 7, nextRepeatAt: '2027-01-01T18:00:00Z' });
    expect(inputFromRich(rich).youtube).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  });

  it('beschreibt den Rhythmus in Worten', () => {
    expect([null, 1, 7, 21, 10].map(repeatLabel)).toEqual(['Nicht wiederholen', 'Jeden Tag', 'Jede Woche', 'Alle 3 Wochen', 'Alle 10 Tage']);
  });
});
