import { parseRef, SURAHS } from './quran';

/**
 * Bittgebete aus dem Koran, exakt zugeschnitten (README, Abschnitt 14).
 * Ein Abschnitt ist ein Vers oder ein Teil davon: `from`/`to` sind Wortnummern (ab 1, einschließlich) im mitgelieferten Uthmani-Text.
 * So beginnt jedes Gebet beim ersten Wort der Bitte (z. B. „Rabbana“) und nicht mitten im Erzähltext des Verses.
 */
export type DuaSegment = { ref: string; from?: number; to?: number };
export type Lang = 'de' | 'tr' | 'en';
/** Themen der Bittgebete-Liste; „bekannt“ sind die bekanntesten. Ein Gebet kann in mehreren Themen stehen. */
export type DuaCategory = 'bekannt' | 'vergebung' | 'familie' | 'eltern' | 'rizq' | 'umrah' | 'schutz' | 'wissen' | 'geduld' | 'not' | 'dank' | 'jenseits';
export type Dua = {
  id: string; title: string; translit: string; segments: DuaSegment[]; cats: DuaCategory[];
  /** Anfang der Bitte in einer Übersetzung, wenn er nicht mit „Unser Herr“ o. Ä. beginnt (erster Abschnitt). */
  start?: Partial<Record<Lang, string[]>>;
  /** Schlusswort für Übersetzungen, die mehrere Verse zusammenfassen oder nach der Bitte weitererzählen. */
  end?: Partial<Record<Lang, string[]>>;
};

export const DUA_CATEGORIES: { id: DuaCategory; label: string }[] = [
  { id: 'bekannt', label: 'Bekannteste' },
  { id: 'vergebung', label: 'Vergebung und Reue' },
  { id: 'familie', label: 'Familie und Kinder' },
  { id: 'eltern', label: 'Eltern' },
  { id: 'rizq', label: 'Rizq und Versorgung' },
  { id: 'umrah', label: 'Umrah und Hadsch' },
  { id: 'schutz', label: 'Schutz' },
  { id: 'wissen', label: 'Wissen und Rechtleitung' },
  { id: 'geduld', label: 'Geduld und Standhaftigkeit' },
  { id: 'not', label: 'In Not und Kummer' },
  { id: 'dank', label: 'Dankbarkeit' },
  { id: 'jenseits', label: 'Jenseits und guter Tod' },
];

export const DUAS: Dua[] = [
  // ---------- die bekanntesten ----------
  { id: 'fatiha', title: 'Al-Fatiha (die Eröffnende)', translit: 'Bismillahir-rahmanir-rahim. Al-hamdu lillahi rabbil-ʿalamin … ihdinas-siratal-mustaqim …', segments: [1, 2, 3, 4, 5, 6, 7].map((a) => ({ ref: `1:${a}` })), cats: ['bekannt', 'wissen'] },
  { id: 'dunya', title: 'Das Gute in dieser Welt und im Jenseits', translit: 'Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina ʿadhaban-nar', segments: [{ ref: '2:201', from: 4 }], cats: ['bekannt', 'umrah', 'rizq', 'jenseits'] },
  { id: 'baqara-ende', title: 'Nachsicht und Vergebung (Ende von al-Baqara)', translit: 'Rabbana la tuʾakhidhna in nasina aw akhtaʾna …', segments: [{ ref: '2:286', from: 13 }], cats: ['bekannt', 'vergebung'] },
  { id: 'qulub', title: 'Standhaftigkeit des Herzens', translit: 'Rabbana la tuzigh qulubana baʿda idh hadaytana wa hab lana min ladunka rahmah …', segments: [{ ref: '3:8' }, { ref: '3:9' }], cats: ['bekannt', 'geduld', 'wissen'] },
  { id: 'eltern', title: 'Für die Eltern', translit: 'Rabbir-hamhuma kama rabbayani saghira', segments: [{ ref: '17:24', from: 8 }], cats: ['bekannt', 'eltern'] },
  { id: 'ilm', title: 'Mehr Wissen', translit: 'Rabbi zidni ʿilma', segments: [{ ref: '20:114', from: 15 }], cats: ['bekannt', 'wissen'] },
  { id: 'yunus', title: 'Gebet von Yunus', translit: 'La ilaha illa anta subhanaka inni kuntu minaz-zalimin', segments: [{ ref: '21:87', from: 15 }], cats: ['bekannt', 'not', 'vergebung'] },
  { id: 'familie', title: 'Für Ehepartner und Kinder', translit: 'Rabbana hab lana min azwajina wa dhurriyyatina qurrata aʿyun …', segments: [{ ref: '25:74', from: 3 }], cats: ['bekannt', 'familie'] },
  { id: 'sadr', title: 'Erleichterung (Gebet von Musa)', translit: 'Rabbisch-rah li sadri, wa yassir li amri …', segments: [{ ref: '20:25', from: 2 }, { ref: '20:26' }, { ref: '20:27' }, { ref: '20:28' }], end: { tr: ['anlasınlar'] }, cats: ['bekannt', 'not', 'wissen'] },
  { id: 'hasbuna', title: 'Allah genügt uns', translit: 'Hasbunallahu wa niʿmal-wakil', segments: [{ ref: '3:173', from: 14 }], start: { de: ['Unsere Genüge ist Allah', 'Uns genügt Allah'], tr: ['Allah bize yeter'], en: ['Sufficient for us is Allāh'] }, cats: ['bekannt', 'not', 'schutz'] },
  { id: 'falaq', title: 'Zuflucht beim Herrn des Tagesanbruchs (al-Falaq)', translit: 'Qul aʿudhu bi-rabbil-falaq …', segments: [1, 2, 3, 4, 5].map((a) => ({ ref: `113:${a}` })), cats: ['bekannt', 'schutz'] },
  { id: 'nas', title: 'Zuflucht beim Herrn der Menschen (an-Nas)', translit: 'Qul aʿudhu bi-rabbin-nas …', segments: [1, 2, 3, 4, 5, 6].map((a) => ({ ref: `114:${a}` })), cats: ['bekannt', 'schutz'] },

  // ---------- Umrah, Hadsch, Kaaba (Gebete Ibrahims) ----------
  { id: 'taqabbal', title: 'Bitte um Annahme', translit: 'Rabbana taqabbal minna innaka antas-samiʿul-ʿalim', segments: [{ ref: '2:127', from: 8 }], cats: ['umrah', 'bekannt'] },
  { id: 'muslimayn', title: 'Hingabe für uns und unsere Nachkommen', translit: 'Rabbana wajʿalna muslimayni laka wa min dhurriyyatina … wa arina manasikana …', segments: [{ ref: '2:128' }], cats: ['umrah', 'familie'] },
  { id: 'rasul', title: 'Ein Gesandter für die Nachkommen', translit: 'Rabbana wabʿath fihim rasulan minhum …', segments: [{ ref: '2:129' }], cats: ['umrah', 'familie'] },
  { id: 'balad', title: 'Sicherheit und Versorgung für Mekka', translit: 'Rabbijʿal hadha baladan aminan warzuq ahlahu minath-thamarat …', segments: [{ ref: '2:126', from: 4, to: 18 }], end: { de: ['Tag glaubt'], tr: ['inananları ürünlerle rızıklandır', 'rızıklandır'], en: ['the Last Day'] }, cats: ['umrah', 'rizq'] },
  { id: 'asnam', title: 'Bewahrung vor Götzendienst', translit: 'Rabbijʿal hadhal-balada aminan wajnubni wa baniyya an naʿbudal-asnam', segments: [{ ref: '14:35', from: 4 }], cats: ['umrah', 'schutz', 'familie'] },
  { id: 'wadi', title: 'Gebet Ibrahims für seine Familie bei der Kaaba', translit: 'Rabbana inni askantu min dhurriyyati bi-wadin ghayri dhi zarʿ … warzuqhum minath-thamarat …', segments: [{ ref: '14:37' }], cats: ['umrah', 'familie', 'rizq'] },
  { id: 'salah', title: 'Gebet verrichten, für Eltern und Gläubige', translit: 'Rabbijʿalni muqimas-salati wa min dhurriyyati … Rabbanaghfir li wa li-walidayya …', segments: [{ ref: '14:40' }, { ref: '14:41' }], cats: ['bekannt', 'umrah', 'eltern', 'familie'] },

  // ---------- Vergebung und Reue ----------
  { id: 'adam', title: 'Reue (Gebet von Adam und Hawwa)', translit: 'Rabbana zalamna anfusana wa in lam taghfir lana wa tarhamna …', segments: [{ ref: '7:23', from: 2 }], cats: ['vergebung', 'bekannt'] },
  { id: 'iman', title: 'Wir glauben, vergib uns', translit: 'Rabbana innana amanna faghfir lana dhunubana wa qina ʿadhaban-nar', segments: [{ ref: '3:16', from: 3 }], cats: ['vergebung'] },
  { id: 'israf', title: 'Vergebung und festen Stand', translit: 'Rabbanaghfir lana dhunubana wa israfana fi amrina …', segments: [{ ref: '3:147', from: 7 }], cats: ['vergebung', 'geduld'] },
  { id: 'rahma', title: 'Vergebung und Erbarmen', translit: 'Rabbighfir warham wa anta khayrur-rahimin', segments: [{ ref: '23:118', from: 2 }], cats: ['vergebung'] },
  { id: 'rahimin', title: 'Wir glauben, erbarme Dich unser', translit: 'Rabbana amanna faghfir lana warhamna wa anta khayrur-rahimin', segments: [{ ref: '23:109', from: 7 }], end: { tr: ['en iyisisin'] }, cats: ['vergebung'] },
  { id: 'musa-zulm', title: 'Ich habe mir selbst Unrecht getan (Gebet von Musa)', translit: 'Rabbi inni zalamtu nafsi faghfir li', segments: [{ ref: '28:16', from: 2, to: 7 }], end: { de: ['so vergib mir'], tr: ['beni bağışla', 'Beni bağışla'], en: ['so forgive me'] }, cats: ['vergebung'] },
  { id: 'nuh-ilm', title: 'Schutz vor unbedachtem Bitten (Gebet von Nuh)', translit: 'Rabbi inni aʿudhu bika an asʾalaka ma laysa li bihi ʿilm …', segments: [{ ref: '11:47', from: 2 }], cats: ['vergebung', 'wissen'] },
  { id: 'wali', title: 'Du bist unser Beschützer', translit: 'Anta waliyyuna faghfir lana warhamna wa anta khayrul-ghafirin', segments: [{ ref: '7:155', from: 34 }], start: { de: ['Du bist unser Schutzherr', 'Du bist unser Beschützer'], tr: ['bizim dostumuz Sensin', 'Bizim velimiz sensin'], en: ['You are our Protector'] }, cats: ['vergebung', 'schutz'] },
  { id: 'ghufranak', title: 'Deine Vergebung, unser Herr', translit: 'Ghufranaka rabbana wa ilaykal-masir', segments: [{ ref: '2:285', from: 24 }], start: { de: ['(Gewähre uns) Deine Vergebung', 'Gewähre uns Deine Vergebung'], tr: ['Bağışlamanı dileriz', 'Mağfiretini'], en: ['[We seek] Your forgiveness'] }, cats: ['vergebung'] },
  { id: 'nur', title: 'Vollende unser Licht', translit: 'Rabbana atmim lana nurana waghfir lana …', segments: [{ ref: '66:8', from: 35 }], cats: ['vergebung', 'jenseits'] },
  { id: 'nuh-eltern', title: 'Vergebung für mich, meine Eltern und die Gläubigen (Gebet von Nuh)', translit: 'Rabbighfir li wa li-walidayya wa li-man dakhala baytiya muʾminan …', segments: [{ ref: '71:28' }], cats: ['vergebung', 'eltern'] },
  { id: 'geschwister', title: 'Für die Geschwister im Glauben', translit: 'Rabbanaghfir lana wa li-ikhwaninal-ladhina sabaquna bil-iman …', segments: [{ ref: '59:10', from: 6 }], cats: ['vergebung', 'familie'] },
  { id: 'shahidin', title: 'Schreibe uns zu den Bezeugenden', translit: 'Rabbana amanna bima anzalta wattabaʿnar-rasula faktubna maʿash-shahidin', segments: [{ ref: '3:53' }], cats: ['vergebung', 'wissen'] },

  // ---------- Familie und Kinder ----------
  { id: 'zakariya', title: 'Um gute Nachkommen (Gebet von Zakariya)', translit: 'Rabbi hab li min ladunka dhurriyyatan tayyibatan innaka samiʿud-duʿaʾ', segments: [{ ref: '3:38', from: 6 }], cats: ['familie'] },
  { id: 'fardan', title: 'Lass mich nicht allein (Gebet von Zakariya)', translit: 'Rabbi la tadharni fardan wa anta khayrul-warithin', segments: [{ ref: '21:89', from: 5 }], cats: ['familie'] },
  { id: 'salihin', title: 'Um rechtschaffene Kinder (Gebet von Ibrahim)', translit: 'Rabbi hab li minas-salihin', segments: [{ ref: '37:100' }], cats: ['familie'] },
  { id: 'arbain', title: 'Dank und rechtschaffene Nachkommen (mit vierzig Jahren)', translit: 'Rabbi awziʿni an ashkura niʿmatakal-lati anʿamta ʿalayya wa ʿala walidayya … wa aslih li fi dhurriyyati …', segments: [{ ref: '46:15', from: 22 }], cats: ['familie', 'eltern', 'dank'] },

  // ---------- Rizq und Versorgung ----------
  { id: 'faqir', title: 'Ich bin bedürftig (Gebet von Musa)', translit: 'Rabbi inni lima anzalta ilayya min khayrin faqir', segments: [{ ref: '28:24', from: 8 }], cats: ['rizq', 'not', 'bekannt'] },
  { id: 'maida', title: 'Versorgung vom Himmel (Gebet von ʿIsa)', translit: 'Allahumma rabbana anzil ʿalayna maʾidatan minas-samaʾ … warzuqna wa anta khayrur-raziqin', segments: [{ ref: '5:114', from: 5 }], start: { de: ['O Allah, unser Herr', 'O Allah'], tr: ['Allah\'ım', 'Allahım'], en: ['O Allāh, our Lord'] }, cats: ['rizq'] },
  { id: 'manzil', title: 'Ein gesegneter Ort (Gebet von Nuh)', translit: 'Rabbi anzilni munzalan mubarakan wa anta khayrul-munzilin', segments: [{ ref: '23:29', from: 2 }], cats: ['rizq', 'umrah'] },
  { id: 'kahf', title: 'Barmherzigkeit und rechte Leitung', translit: 'Rabbana atina min ladunka rahmatan wa hayyiʾ lana min amrina rashada', segments: [{ ref: '18:10', from: 7 }], cats: ['wissen', 'rizq', 'bekannt'] },

  // ---------- Schutz ----------
  { id: 'shayatin', title: 'Schutz vor den Einflüsterungen der Satane', translit: 'Rabbi aʿudhu bika min hamazatish-shayatin, wa aʿudhu bika rabbi an yahdurun', segments: [{ ref: '23:97', from: 2 }, { ref: '23:98' }], cats: ['schutz', 'bekannt'] },
  { id: 'jahannam', title: 'Schutz vor der Hölle', translit: 'Rabbanasrif ʿanna ʿadhaba jahannam, inna ʿadhabaha kana gharama …', segments: [{ ref: '25:65', from: 3 }, { ref: '25:66' }], start: { tr: ['Rabbimiz', 'Cehennem azabını'] }, cats: ['schutz', 'jenseits'] },
  { id: 'zalimin', title: 'Nicht mit den Ungerechten', translit: 'Rabbana la tajʿalna maʿal-qawmiz-zalimin', segments: [{ ref: '7:47', from: 8 }], cats: ['schutz'] },
  { id: 'fitna', title: 'Keine Prüfung für die Ungerechten (Gebet des Volkes von Musa)', translit: 'Rabbana la tajʿalna fitnatan lil-qawmiz-zalimin, wa najjina bi-rahmatika minal-qawmil-kafirin', segments: [{ ref: '10:85', from: 5 }, { ref: '10:86' }], cats: ['schutz'] },
  { id: 'tawakkul', title: 'Auf Dich vertrauen wir (Gebet von Ibrahim)', translit: 'Rabbana ʿalayka tawakkalna wa ilayka anabna wa ilaykal-masir …', segments: [{ ref: '60:4', from: 46 }, { ref: '60:5' }], cats: ['schutz', 'geduld'] },
  { id: 'hasbiya', title: 'Allah genügt mir', translit: 'Hasbiyallahu la ilaha illa huwa ʿalayhi tawakkaltu wa huwa rabbul-ʿarschil-ʿazim', segments: [{ ref: '9:129', from: 4 }], start: { de: ['Allah genügt mir', 'Meine Genüge ist Allah', 'Allah allein soll mir genügen'], tr: ['Allah bana yeter', 'Bana Allah yeter'], en: ['Sufficient for me is Allāh'] }, cats: ['schutz', 'not'] },
  { id: 'iftah', title: 'Entscheide in Wahrheit zwischen uns', translit: 'Rabbanaftah baynana wa bayna qawmina bil-haqqi wa anta khayrul-fatihin', segments: [{ ref: '7:89', from: 34 }], start: { de: ['Unser Herr, entscheide', 'O unser Herr, entscheide'], tr: ['Rabbimiz! Bizimle'], en: ['Our Lord, decide'] }, cats: ['schutz', 'not'] },

  // ---------- Wissen und Rechtleitung ----------
  { id: 'sidq', title: 'Ein wahrhaftiger Eingang und Ausgang', translit: 'Rabbi adkhilni mudkhala sidqin wa akhrijni mukhraja sidqin wajʿal li min ladunka sultanan nasira', segments: [{ ref: '17:80', from: 2 }], cats: ['wissen', 'not'] },
  { id: 'ibrahim-hukm', title: 'Weisheit und gute Erinnerung (Gebet von Ibrahim)', translit: 'Rabbi hab li hukman wa alhiqni bis-salihin, wajʿal li lisana sidqin fil-akhirin …', segments: [83, 84, 85, 86, 87].map((a) => ({ ref: `26:${a}` })), cats: ['wissen', 'jenseits', 'eltern'] },

  // ---------- Geduld und Standhaftigkeit ----------
  { id: 'sabr', title: 'Geduld und Standhaftigkeit', translit: 'Rabbana afrigh ʿalayna sabran wa thabbit aqdamana wansurna ʿalal-qawmil-kafirin', segments: [{ ref: '2:250', from: 6 }], cats: ['geduld', 'bekannt'] },
  { id: 'sabr-muslimin', title: 'Geduld und als Muslime sterben', translit: 'Rabbana afrigh ʿalayna sabran wa tawaffana muslimin', segments: [{ ref: '7:126', from: 11 }], cats: ['geduld', 'jenseits'] },

  // ---------- In Not und Kummer ----------
  { id: 'ayyub', title: 'In Krankheit und Leid (Gebet von Ayyub)', translit: 'Anni massaniyad-durru wa anta arhamur-rahimin', segments: [{ ref: '21:83', from: 5 }], start: { de: ['Mir ist gewiß Unheil', 'Unheil hat mich'], tr: ['Başıma bir bela'], en: ['Indeed, adversity has touched me'] }, cats: ['not', 'bekannt'] },
  { id: 'maghlub', title: 'Ich bin bezwungen, so hilf (Gebet von Nuh)', translit: 'Anni maghlubun fantasir', segments: [{ ref: '54:10', from: 3 }], start: { de: ['Ich bin überwältigt', 'lch bin überwältigt'], tr: ['Ben yenildim', 'Ben yenik'], en: ['Indeed, I am overpowered'] }, cats: ['not'] },

  // ---------- Dankbarkeit ----------
  { id: 'sulayman', title: 'Dankbarkeit für Gottes Gaben (Gebet von Sulayman)', translit: 'Rabbi awziʿni an ashkura niʿmatakal-lati anʿamta ʿalayya wa ʿala walidayya …', segments: [{ ref: '27:19', from: 6 }], cats: ['dank', 'eltern'] },

  // ---------- Jenseits und guter Tod ----------
  { id: 'abrar', title: 'Mit den Frommen sterben (Gebet der Verständigen)', translit: 'Rabbana ma khalaqta hadha batilan subhanaka fa-qina ʿadhaban-nar … wa tawaffana maʿal-abrar …', segments: [{ ref: '3:191', from: 13 }, { ref: '3:192' }, { ref: '3:193' }, { ref: '3:194' }], cats: ['jenseits', 'vergebung'] },
  { id: 'yusuf', title: 'Als Muslim sterben (Gebet von Yusuf)', translit: 'Fatiras-samawati wal-ard, anta waliyyi fid-dunya wal-akhirah, tawaffani musliman wa alhiqni bis-salihin', segments: [{ ref: '12:101', from: 10 }], start: { de: ['(O Du) Erschaffer der Himmel', 'O Schöpfer der Himmel'], tr: ['Ey göklerin', 'Ey gökleri'], en: ['Creator of the heavens'] }, cats: ['jenseits'] },
  { id: 'jannah', title: 'Ein Haus im Paradies (Gebet von Asiya)', translit: 'Rabbibni li ʿindaka baytan fil-jannah …', segments: [{ ref: '66:11', from: 10 }], cats: ['jenseits', 'not'] },
  { id: 'malaika', title: 'Gebet der Engel für die Gläubigen', translit: 'Rabbana wasiʿta kulla schayʾin rahmatan wa ʿilman faghfir lilladhina tabu …', segments: [{ ref: '40:7', from: 14 }, { ref: '40:8' }, { ref: '40:9' }], cats: ['jenseits', 'familie'] },
  { id: 'shuhada', title: 'Schreibe uns zu den Zeugen', translit: 'Rabbana amanna faktubna maʿash-shahidin', segments: [{ ref: '5:83', from: 17 }], end: { tr: ['şahidlerden yaz', 'şahitlerden yaz'] }, cats: ['jenseits'] },
];

/** Gebete eines Themas in der Reihenfolge der Liste. */
export const duasIn = (cat: DuaCategory): Dua[] => DUAS.filter((d) => d.cats.includes(cat));

const words = (ref: string): string[] => { const r = parseRef(ref); if (!r) throw new Error(`Unbekannter Vers ${ref}`); return SURAHS[r.surah - 1].v[r.ayah - 1].split(' ').filter(Boolean); };

/** Arabischer Text eines Abschnitts, nur die Wörter der Bitte. */
export function segmentArabic(s: DuaSegment): string {
  const w = words(s.ref);
  return w.slice((s.from ?? 1) - 1, s.to ?? w.length).join(' ');
}
export const segmentIsPartial = (s: DuaSegment): boolean => (s.from ?? 1) > 1 || (s.to !== undefined && s.to < words(s.ref).length);

/** Quellenangabe, z. B. „Sure 2, Vers 201“ oder „Sure 20, Verse 25–28“. */
export function duaSource(d: Dua): string {
  const first = parseRef(d.segments[0].ref)!; const last = parseRef(d.segments[d.segments.length - 1].ref)!;
  const name = SURAHS[first.surah - 1].tr;
  return first.ayah === last.ayah ? `Sure ${first.surah} (${name}), Vers ${first.ayah}` : `Sure ${first.surah} (${name}), Verse ${first.ayah}–${last.ayah}`;
}

/** Buchstaben ohne Vokalzeichen, für Prüfungen des Zuschnitts. */
export const bareArabic = (s: string): string => s.replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '').replace(/ٱ/g, 'ا');

// ---------- Übersetzung zuschneiden ----------

/** Anfänge einer Bitte in den angebotenen Übersetzungen (groß/klein beachtet). */
const START: Record<Lang, string[]> = {
  de: ['O mein Herr', 'Mein Herr', 'O unser Herr', 'Unser Herr', 'Es gibt keinen Gott', 'Es ist kein Gott'],
  tr: ['Ey Rabbimiz', "Ey Rabb'imiz", 'Ey Rabbim', 'Ya Rabbi', 'Rabbimiz', "Rabb'imiz", 'Rabbim', 'Senden başka'],
  en: ['Our Lord', 'My Lord', 'There is no deity'],
};
const QUOTES = '"„“”«»';

/** HTML der Schnittstelle (Fußnoten, Tags, Entitäten) zu reinem Text. */
export function cleanTranslation(html: string): string {
  return html
    .replace(/<sup[^>]*>.*?<\/sup>/g, '')
    .replace(/\{\*\}[\s\S]*$/, '') // Erläuterungen (Elmalılı) nach {*} gehören nicht zur Übersetzung
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, '’').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

const firstMarker = (text: string, lang: Lang): number => {
  let best = -1;
  for (const m of START[lang]) {
    // ganzes Wort: „Rabbimiz“ nicht in „Rabbimizin“ finden
    let i = text.indexOf(m);
    while (i >= 0 && /\p{L}/u.test(text[i + m.length] ?? '')) i = text.indexOf(m, i + 1);
    if (i >= 0 && (best < 0 || i < best)) best = i;
  }
  return best;
};
const trimQuotes = (s: string): string => {
  let t = s.trim();
  while (t && QUOTES.includes(t[0])) t = t.slice(1).trim();
  t = t.replace(/["„“”«»]+([.!?,;]*)$/, '$1').trim(); // auch „… al“.“
  return t;
};

/**
 * Schneidet die Übersetzung eines Verses auf die Bitte zu.
 * - Der Text startet bei „Unser Herr“, „Rabbimiz“, „Our Lord“ usw. (auch bei ganzen Versen, z. B. „[Who say], "Our Lord …“).
 * - Folgt nach dem letzten Anführungszeichen noch Erzähltext ohne neue Bitte („… diyenler vardır“), fällt er weg.
 * - `start`: eigener Anfang der Bitte (z. B. „Allah genügt uns“), sonst die üblichen Anfänge.
 * - `end`: optionales Schlusswort für Übersetzungen, die mehrere Verse zusammenfassen.
 * `exact: false` heißt: Die Bitte beginnt mitten im Vers, der Anfang wurde aber nicht gefunden; es wird die ganze Versübersetzung gezeigt.
 */
export function cutTranslation(html: string, lang: Lang, partialStart: boolean, end?: string[], start?: string[]): { text: string; exact: boolean } {
  let t = cleanTranslation(html);
  let exact = true;
  const own = (start ?? []).map((m) => t.indexOf(m)).find((x) => x >= 0) ?? -1;
  const i = own >= 0 ? own : firstMarker(t, lang);
  if (i >= 0) t = t.slice(i); else if (partialStart) exact = false;
  const e = (end ?? []).find((m) => t.includes(m));
  if (e) { const j = t.indexOf(e); t = t.slice(0, j + e.length) + '.'; }
  let last = -1;
  for (let k = t.length - 1; k >= 0; k--) if (QUOTES.includes(t[k])) { last = k; break; }
  if (last > 0) {
    const tail = t.slice(last + 1);
    if (tail.replace(/[\s.,;:!?]/g, '') && firstMarker(tail, lang) < 0) t = t.slice(0, last);
  }
  return { text: trimQuotes(t), exact };
}

/**
 * Übersetzung eines ganzen Bittgebets aus den Versübersetzungen der Schnittstelle (Versschlüssel → HTML), zugeschnitten auf die Bitte.
 * Übersetzungen, die mehrere Verse in einem Text zusammenfassen, erscheinen nur einmal.
 */
export function duaTranslation(d: Dua, byVerse: Record<string, string>, lang: Lang): { text: string; exact: boolean } {
  const parts: { text: string; exact: boolean }[] = [];
  let prevRaw = '';
  for (const s of d.segments) {
    const raw = byVerse[s.ref] ?? '';
    if (!raw || raw === prevRaw) continue;
    prevRaw = raw;
    parts.push(cutTranslation(raw, lang, (s.from ?? 1) > 1, d.end?.[lang], s === d.segments[0] ? d.start?.[lang] : undefined));
  }
  return { text: parts.map((p) => p.text).join(' '), exact: parts.every((p) => p.exact) };
}

// ---------- Bittgebet des Tages ----------

const DAY_MS = 24 * 3600_000;
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
/** Schrittweite durch die Liste: teilerfremd zur Länge, damit jedes Gebet einmal drankommt, und groß genug, dass Themen wechseln. */
const stride = (n: number) => { let k = 23; while (n > 1 && gcd(k, n) !== 1) k++; return k; };

/** Für das Bittgebet des Tages nur kurze Gebete (bis 20 Wörter), damit Karte und Widget sie ganz zeigen können. */
export const DAILY_MAX_WORDS = 20;
export const duaWordCount = (d: Dua) => d.segments.reduce((n, s) => n + segmentArabic(s).split(' ').length, 0);
export const DAILY_DUAS: Dua[] = DUAS.filter((d) => duaWordCount(d) <= DAILY_MAX_WORDS);

/**
 * Bittgebet des Tages (README, Abschnitt 18): für einen Kalendertag (`JJJJ-MM-TT`, Berliner Datum) immer dasselbe,
 * für alle Nutzer gleich, ohne Server. Nach `list.length` Tagen war jedes Gebet der Liste einmal dran.
 */
export function duaOfDay(dateKey: string, list: Dua[] = DAILY_DUAS): Dua {
  const [y, m, d] = dateKey.split('-').map(Number);
  const days = Math.floor(Date.UTC(y, m - 1, d) / DAY_MS);
  const n = list.length;
  return list[(((days * stride(n)) % n) + n) % n];
}
