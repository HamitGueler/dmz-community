"""Erzeugt assets/brand/mark-white-bold.png aus mark-white.png.

Die Linien werden verstärkt, ohne dass das Dreieck links mit den Linien
daneben verschmilzt (Wunsch HG, Dez 2026): Die Linien werden nicht zum
Dreieck hin verstärkt, das Dreieck selbst wird nicht verdickt, und zwischen
beiden bleibt ein Mindestspalt, den das Skript nachprüft. Der erste Versuch
(Spalt 2,5 Originalpixel) war im Kopfbereich mit 20 % Deckkraft nicht zu sehen.

Aufruf (aus mobile/):  python3 scripts/build-bold-mark.py
Zum Ausprobieren: GROW=3 GAP=18 DST=/tmp/test.png python3 scripts/build-bold-mark.py
Benötigt Pillow, numpy und scipy (nur für dieses Skript, nicht für die App).
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC = 'assets/brand/mark-white.png'
DST = os.environ.get('DST', 'assets/brand/mark-white-bold.png')
WORK = 4          # Arbeitsauflösung (vierfach)
OUT = 2           # Ausgabe (doppelte Auflösung, wie bisher)
GROW = float(os.environ.get('GROW', 3.0))  # Verstärkung je Seite in Pixeln bei WORK-facher Auflösung
GAP = float(os.environ.get('GAP', 18.0))  # Mindestspalt Dreieck/Linien bei WORK-facher Auflösung (= 4,5 Originalpixel)
THRESH = 80       # Alpha-Schwelle für die Strichmaske

src = Image.open(SRC).convert('RGBA')
w, h = src.size
alpha = np.array(src.resize((w * WORK, h * WORK), Image.BICUBIC))[:, :, 3]
ink = alpha > THRESH

labels, n = nd.label(ink)
sizes = nd.sum(np.ones_like(labels), labels, range(1, n + 1))
# Das Dreieck ist die einzige große Fläche links unterhalb der Mitte.
cy, cx = zip(*nd.center_of_mass(ink, labels, range(1, n + 1)))
cands = [i + 1 for i in range(n) if sizes[i] > 2000 and cx[i] < 0.4 * w * WORK and 0.55 * h * WORK < cy[i] < 0.75 * h * WORK]
assert len(cands) == 1, f'Dreieck nicht eindeutig gefunden: {cands}'
tri = labels == cands[0]
# Kleine Splitter an der Dreiecksspitze gehören zum Dreieck.
near_tri = nd.distance_transform_edt(~tri) < 12
for i in range(n):
    if sizes[i] < 300 and (near_tri & (labels == i + 1)).any():
        tri |= labels == i + 1
rest = ink & ~tri

d_tri = nd.distance_transform_edt(~tri)
d_rest = nd.distance_transform_edt(~rest)
# Der Rest wird verstärkt, aber nicht in Richtung Dreieck: Innerhalb von
# GAP um das Dreieck bleibt nur der ursprüngliche Strich. Das Dreieck selbst
# wird nicht verstärkt, sondern dort zurückgenommen, wo es dem Rest näher als
# GAP kommt. So bleibt zwischen Dreieck und Linien immer ein Spalt von
# mindestens GAP, auch nach dem Glätten und Verkleinern.
rest_bold = rest | ((d_rest <= GROW) & (d_tri > GAP))
tri_cut = tri & (nd.distance_transform_edt(~rest_bold) >= GAP)
mask = rest_bold | tri_cut
gap = nd.distance_transform_edt(~rest_bold)[tri_cut].min() / WORK
assert gap * WORK >= GAP, f'Spalt zu klein: {gap:.1f} px'
print(f'Spalt Dreieck/Linien: {gap:.1f} px (Originalpixel), Dreieck behält {tri_cut.sum() / tri.sum():.0%} der Fläche')

# Weiche Kanten: Maske glätten und auf doppelte Auflösung verkleinern.
soft = nd.gaussian_filter(mask.astype(np.float32), 1.0)
a = Image.fromarray((np.clip(soft, 0, 1) * 255).astype(np.uint8)).resize((w * OUT, h * OUT), Image.LANCZOS)
out = Image.new('RGBA', a.size, (255, 255, 255, 0))
out.putalpha(a)
out.save(DST, optimize=True)
print('geschrieben:', DST, out.size)
