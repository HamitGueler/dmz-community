/** Kleines, sicheres Markdown für Beitragstexte: Überschriften, fett, kursiv, Listen, Zitate, Links, Bilder (`dmzimg:<id>`). Kein HTML. */
export type Inline = { text: string; bold?: boolean; italic?: boolean; href?: string };
export type Block =
  | { type: 'p'; inline: Inline[] }
  | { type: 'h'; level: 1 | 2; inline: Inline[] }
  | { type: 'li'; inline: Inline[]; marker: string }
  | { type: 'quote'; inline: Inline[] }
  | { type: 'image'; id: string; alt: string };

const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
const IMAGE = new RegExp(`^!\\[([^\\]]*)\\]\\(dmzimg:(${UUID})\\)$`);

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  const re = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|(?<![*\w])\*([^*\s][^*]*)\*(?!\w)/g;
  let last = 0; let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m.index > last) out.push({ text: src.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ text: m[1], href: m[2] });
    else if (m[3] !== undefined) out.push({ text: m[3], bold: true });
    else out.push({ text: m[4], italic: true });
    last = re.lastIndex;
  }
  if (last < src.length) out.push({ text: src.slice(last) });
  return out;
}

export function parseMarkdown(src: string | null | undefined): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => { if (para.length) { blocks.push({ type: 'p', inline: parseInline(para.join(' ')) }); para = []; } };
  let n = 0;
  for (const raw of (src ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    let m: RegExpMatchArray | null;
    if (!line) { flush(); n = 0; continue; }
    if ((m = line.match(IMAGE))) { flush(); blocks.push({ type: 'image', id: m[2], alt: m[1] }); }
    else if ((m = line.match(/^(#{1,3})\s+(.+)$/))) { flush(); blocks.push({ type: 'h', level: m[1].length === 1 ? 1 : 2, inline: parseInline(m[2]) }); }
    else if ((m = line.match(/^[-*]\s+(.+)$/))) { flush(); blocks.push({ type: 'li', marker: '•', inline: parseInline(m[1]) }); }
    else if ((m = line.match(/^\d+[.)]\s+(.+)$/))) { flush(); n += 1; blocks.push({ type: 'li', marker: `${n}.`, inline: parseInline(m[1]) }); }
    else if ((m = line.match(/^>\s?(.*)$/))) { flush(); blocks.push({ type: 'quote', inline: parseInline(m[1]) }); }
    else para.push(line);
  }
  flush();
  return blocks;
}
