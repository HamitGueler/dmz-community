import { parseInline, parseMarkdown } from '../domain/markdown';

describe('Markdown der Beitragstexte', () => {
  it('erkennt Überschriften, Listen mit Nummern, Zitate und Absätze', () => {
    const blocks = parseMarkdown('# Titel\n## Unter\n### Klein\n\nZeile eins\nZeile zwei\n\n- a\n* b\n1. x\n2) y\n\n3. neu\n> Zitat');
    expect(blocks.map((b) => b.type)).toEqual(['h', 'h', 'h', 'p', 'li', 'li', 'li', 'li', 'li', 'quote']);
    expect(blocks.slice(0, 3).map((b) => (b.type === 'h' ? b.level : 0))).toEqual([1, 2, 2]);
    expect(blocks[3]).toEqual({ type: 'p', inline: [{ text: 'Zeile eins Zeile zwei' }] });
    expect(blocks.slice(4, 9).map((b) => (b.type === 'li' ? b.marker : ''))).toEqual(['•', '•', '1.', '2.', '1.']);
  });

  it('nimmt Bilder nur mit eigener Bild-ID, alles andere bleibt Text', () => {
    const id = '0f8fad5b-d9cb-469f-a165-70867728950e';
    expect(parseMarkdown(`![Saal](dmzimg:${id})`)).toEqual([{ type: 'image', id, alt: 'Saal' }]);
    expect(parseMarkdown('![x](https://fremd.example/bild.png)')[0].type).toBe('p');
    expect(parseMarkdown('![x](dmzimg:keine-id)')[0].type).toBe('p');
  });

  it('macht nur http- und https-Adressen zu Links, kein javascript: oder HTML', () => {
    expect(parseInline('[Webseite](https://www.dmzberlin.de/) und **fett** und *kursiv*')).toEqual([
      { text: 'Webseite', href: 'https://www.dmzberlin.de/' }, { text: ' und ' }, { text: 'fett', bold: true },
      { text: ' und ' }, { text: 'kursiv', italic: true },
    ]);
    expect(parseInline('[böse](javascript:alert(1))').some((i) => i.href)).toBe(false);
    expect(parseInline('<b>roh</b>')).toEqual([{ text: '<b>roh</b>' }]);
  });

  it('verträgt leere Eingaben, Windows-Zeilenenden und Sternchen in Wörtern', () => {
    expect(parseMarkdown(null)).toEqual([]);
    expect(parseMarkdown('a\r\nb')).toEqual([{ type: 'p', inline: [{ text: 'a b' }] }]);
    expect(parseInline('2*3*4')).toEqual([{ text: '2*3*4' }]);
  });
});
