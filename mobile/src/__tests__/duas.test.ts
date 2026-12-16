import { bareArabic, cleanTranslation, cutTranslation, duaSource, DUAS, segmentArabic, segmentIsPartial } from '../domain/duas';
import { parseRef, SURAHS } from '../domain/quran';

const verseWords = (ref: string) => { const r = parseRef(ref)!; return SURAHS[r.surah - 1].v[r.ayah - 1].split(' '); };

describe('Bittgebete: arabischer Zuschnitt', () => {
  it('jeder Abschnitt verweist auf einen echten Vers mit gültigen Wortgrenzen', () => {
    for (const d of DUAS) for (const s of d.segments) {
      const n = verseWords(s.ref).length;
      expect(parseRef(s.ref)).not.toBeNull();
      expect(s.from ?? 1).toBeGreaterThanOrEqual(1);
      expect(s.to ?? n).toBeLessThanOrEqual(n);
      expect((s.from ?? 1) <= (s.to ?? n)).toBe(true);
    }
  });
  it('jedes Gebet beginnt mit dem ersten Wort der Bitte (Rabbana, Rabbi oder La ilaha)', () => {
    for (const d of DUAS) {
      const first = bareArabic(segmentArabic(d.segments[0]).split(' ')[0]);
      expect([/^ربنا$/, /^رب$/, /^ربي$/, /^رب/, /^لا$/].some((re) => re.test(first))).toBe(true);
      if (d.id !== 'yunus') expect(first.startsWith('رب')).toBe(true);
    }
  });
  it('bekannte Grenzen: Rabbana atina beginnt bei Wort 4 von 2:201 und endet mit „an-nar“', () => {
    const dunya = DUAS.find((d) => d.id === 'dunya')!;
    const t = segmentArabic(dunya.segments[0]);
    expect(bareArabic(t.split(' ')[0])).toBe('ربنا');
    expect(bareArabic(t)).not.toContain('يقول');            // Erzähltext „wa minhum man yaqulu“ ist weg
    expect(bareArabic(t.split(' ').pop()!)).toBe('النار');
    expect(segmentIsPartial(dunya.segments[0])).toBe(true);
  });
  it('Musa (20:25–28) ohne „qala“, Yunus (21:87) ab „la ilaha“', () => {
    const sadr = DUAS.find((d) => d.id === 'sadr')!;
    expect(bareArabic(segmentArabic(sadr.segments[0]))).toBe('رب اشرح لي صدري');
    const yunus = DUAS.find((d) => d.id === 'yunus')!;
    expect(bareArabic(segmentArabic(yunus.segments[0])).startsWith('لا إله إلا أنت')).toBe(true);
  });
  it('Quellenangabe mit Sure und Vers', () => {
    expect(duaSource(DUAS.find((d) => d.id === 'dunya')!)).toBe('Sure 2 (Al-Baqarah), Vers 201');
    expect(duaSource(DUAS.find((d) => d.id === 'sadr')!)).toBe('Sure 20 (Taha), Verse 25–28');
  });
  it('Kennungen sind eindeutig', () => expect(new Set(DUAS.map((d) => d.id)).size).toBe(DUAS.length));
});

describe('Bittgebete: Übersetzung zuschneiden', () => {
  it('entfernt Fußnoten, Tags und Entitäten', () => {
    expect(cleanTranslation('Der Hörende,<sup foot_note=1>1</sup> der &quot;Wissende&quot;.')).toBe('Der Hörende, der "Wissende".');
  });
  it('beginnt mitten im Vers bei „Unser Herr“ (Deutsch)', () => {
    const r = cutTranslation('Unter ihnen gibt es solche, die sagen: „Unser Herr, gib uns Gutes!', 'de', true);
    expect(r).toEqual({ text: 'Unser Herr, gib uns Gutes!', exact: true });
  });
  it('Türkisch: Erzähltext nach dem Zitat fällt weg', () => {
    const r = cutTranslation('&quot;Rabbimiz! Bize iyiyi ver&quot; diyenler vardır.', 'tr', true);
    expect(r.text).toBe('Rabbimiz! Bize iyiyi ver');
  });
  it('„Ey Rabbimiz“ wird dem kürzeren Anfang vorgezogen', () => {
    expect(cutTranslation('Dediler ki: "Ey Rabbimiz! Biz kendimize zulmettik!"', 'tr', true).text).toBe('Ey Rabbimiz! Biz kendimize zulmettik!');
  });
  it('inneres Zitat mit weiterer Bitte danach bleibt vollständig', () => {
    const t = 'Unser Herr, wir hörten einen Rufer: "Glaubt an euren Herrn!" und so glauben wir. Unser Herr, vergib uns.';
    expect(cutTranslation(t, 'de', false).text).toBe(t);
  });
  it('Schlusszeichen vor dem Punkt fällt weg', () => {
    expect(cutTranslation('"Rabbimiz! Günahlarımızı bağışla, canımızı iyilerle beraber al".', 'tr', false).text).toBe('Rabbimiz! Günahlarımızı bağışla, canımızı iyilerle beraber al.');
  });
  it('Englisch: beginnt bei „Our Lord“', () => {
    expect(cutTranslation('They said, "Our Lord, we have wronged ourselves."', 'en', true).text).toBe('Our Lord, we have wronged ourselves.');
  });
  it('Schlusswort für zusammengefasste Verse', () => {
    expect(cutTranslation('Musa: &quot;Rabbim! Göğsümü genişlet, sözümü iyi anlasınlar. Ailemden Harun’u …&quot; dedi.', 'tr', false, 'anlasınlar').text)
      .toBe('Rabbim! Göğsümü genişlet, sözümü iyi anlasınlar.');
  });
  it('ohne gefundenen Anfang: ganzer Vers, als ungenau markiert', () => {
    expect(cutTranslation('Ein Text ohne Anfangswort.', 'de', true)).toEqual({ text: 'Ein Text ohne Anfangswort.', exact: false });
  });
});
