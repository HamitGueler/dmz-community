"""Erzeugt assets/brand/mark-white-bold.png aus mark-white.png.

Die Linien werden verstärkt, ohne dass das Dreieck links mit den Linien
daneben verschmilzt (Wunsch HG, Dez 2026): Das Dreieck und der Rest des
Zeichens wachsen getrennt, und das Dreieck hält einen festen Abstand zum
verstärkten Rest.

Aufruf (aus mobile/):  python3 scripts/build-bold-mark.py
Benötigt Pillow, numpy und scipy (nur für dieses Skript, nicht für die App).
"""
import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC = 'assets/brand/mark-white.png'
DST = 'assets/brand/mark-white-bold.png'
WORK = 4          # Arbeitsauflösung (vierfach)
OUT = 2           # Ausgabe (doppelte Auflösung, wie bisher)
GROW = 4.0        # Verstärkung je Seite in Pixeln bei WORK-facher Auflösung
GAP = 10.0        # freier Spalt zwischen Dreieck und Rest bei WORK-facher Auflösung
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
# Der Rest wächst frei; das Dreieck wächst auch, wird aber dort beschnitten,
# wo es dem verstärkten Rest näher als GAP kommt.
rest_bold = rest | (d_rest <= GROW)
tri_bold = (tri | (d_tri <= GROW)) & (nd.distance_transform_edt(~rest_bold) >= GAP)
mask = rest_bold | tri_bold

# Weiche Kanten: Maske glätten und auf doppelte Auflösung verkleinern.
soft = nd.gaussian_filter(mask.astype(np.float32), 1.0)
a = Image.fromarray((np.clip(soft, 0, 1) * 255).astype(np.uint8)).resize((w * OUT, h * OUT), Image.LANCZOS)
out = Image.new('RGBA', a.size, (255, 255, 255, 0))
out.putalpha(a)
out.save(DST, optimize=True)
print('geschrieben:', DST, out.size)
