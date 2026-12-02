from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

GOLD = "#B8904A"      # ouro (sobre claro)
GOLD_LIGHT = "#D4B36F" # ouro (sobre escuro)

# ---------- Letras PRIME desenhadas à mão (didone: hastes grossas, filetes finos) ----------
# Altura de caixa = 100. Cada letra: (largura, path)
P = (74, "M0,0H44C62,0 74,10 74,26C74,42 62,52 44,52H24V97H34V100H0V97H6V3H0Z M24,3V49H44C52,49 56,40 56,26C56,12 52,3 44,3Z")
R = (86, "M0,0H44C62,0 74,10 74,26C74,40 65,49 51,51L76,97H86V100H62V97H65L42,52H24V97H34V100H0V97H6V3H0Z M24,3V49H44C52,49 56,40 56,26C56,12 52,3 44,3Z")
I = (30, "M0,0H30V3H24V97H30V100H0V97H6V3H0Z")
M = (114, "M0,0H25L57,86L88,0H114V3H108V97H114V100H82V97H90V14L55,100H52L13,10V97H21V100H0V97H10V3H0Z")
E = (70, "M0,0H66V22H63C62,9 56,3 44,3H24V48H44C50,48 52,45 52,40H55V60H52C52,55 50,51 44,51H24V97H46C58,97 64,90 66,76H70V100H0V97H6V3H0Z")
LETTERS = [P, R, I, M, E]
TRACK = 16

def wordmark_paths(x0, y0, scale, fill):
    out, x = [], x0
    for w, d in LETTERS:
        out.append(f'<path transform="translate({x:.2f} {y0:.2f}) scale({scale})" fill="{fill}" fill-rule="evenodd" d="{d}"/>')
        x += (w + TRACK) * scale
    return "\n  ".join(out), x - TRACK * scale - x0

WORD_W = sum(w for w, _ in LETTERS) + TRACK * (len(LETTERS) - 1)

# ---------- Subtítulo em Montserrat (convertido em contornos) ----------
font = TTFont("/usr/share/fonts/truetype/google-fonts/ofl/montserrat/Montserrat[wght].ttf")
font = instancer.instantiateVariableFont(font, {"wght": 500})
gs = font.getGlyphSet(); cmap = font.getBestCmap(); upm = font["head"].unitsPerEm
cap = font["OS/2"].sCapHeight

def text_paths(text, x0, y_baseline, cap_px, letter_space_em, fill):
    s = cap_px / cap
    parts, x = [], x0
    for ch in text:
        gname = cmap[ord(ch)]
        g = gs[gname]
        pen = SVGPathPen(gs)
        g.draw(TransformPen(pen, (s, 0, 0, -s, x, y_baseline)))
        d = pen.getCommands()
        if d: parts.append(f'<path fill="{fill}" d="{d}"/>')
        x += g.width * s + letter_space_em * cap_px
    width = x - x0 - letter_space_em * cap_px
    return "\n  ".join(parts), width

def measure(text, cap_px, ls):
    s = cap_px / cap
    return sum(gs[cmap[ord(c)]].width * s for c in text) + ls * cap_px * (len(text) - 1)

# ---------- Símbolo: losango com gota (essência) e faceta (tecnologia) ----------
_sid = [0]
def symbol(cx, cy, r, gold, ink=None):
    # losango duplo + gota com facetas recortadas (transparentes, funcionam sobre qualquer fundo)
    _sid[0] += 1; mid = f"gota{_sid[0]}"
    drop = (f"M{cx},{cy-r*0.52} C{cx+r*0.06},{cy-r*0.32} {cx+r*0.30},{cy-r*0.06} {cx+r*0.30},{cy+r*0.16} "
            f"C{cx+r*0.30},{cy+r*0.34} {cx+r*0.16},{cy+r*0.46} {cx},{cy+r*0.46} C{cx-r*0.16},{cy+r*0.46} {cx-r*0.30},{cy+r*0.34} {cx-r*0.30},{cy+r*0.16} "
            f"C{cx-r*0.30},{cy-r*0.06} {cx-r*0.06},{cy-r*0.32} {cx},{cy-r*0.52} Z")
    return f'''<g>
    <defs><mask id="{mid}" maskUnits="userSpaceOnUse" x="{cx-r}" y="{cy-r}" width="{2*r}" height="{2*r}">
      <path d="{drop}" fill="#fff"/>
      <path d="M{cx-r*0.4},{cy+r*0.155} L{cx},{cy+r*0.02} L{cx+r*0.4},{cy+r*0.155}" fill="none" stroke="#000" stroke-width="{r*0.03:.2f}"/>
      <path d="M{cx},{cy+r*0.02} V{cy+r*0.5}" stroke="#000" stroke-width="{r*0.018:.2f}"/>
    </mask></defs>
    <path d="M{cx},{cy-r} L{cx+r},{cy} L{cx},{cy+r} L{cx-r},{cy} Z" fill="none" stroke="{gold}" stroke-width="{r*0.045:.2f}"/>
    <path d="M{cx},{cy-r*0.84} L{cx+r*0.84},{cy} L{cx},{cy+r*0.84} L{cx-r*0.84},{cy} Z" fill="none" stroke="{gold}" stroke-width="{r*0.012:.2f}"/>
    <rect x="{cx-r}" y="{cy-r}" width="{2*r}" height="{2*r}" fill="{gold}" mask="url(#{mid})"/>
  </g>'''

def horizontal(word_fill, sub_fill, gold, ink, bg=None):
    H = 140; scale = 0.9; sym_r = 62
    sym_cx, sym_cy = 70, 70
    wx = 160
    wpaths, ww = wordmark_paths(wx, 18, scale, word_fill)
    sub_cap = 13.5
    # ajusta espaçamento do subtítulo para ter a mesma largura de PRIME
    base = measure("PERFUMARIA E IMPORTADOS", sub_cap, 0)
    ls = (ww - base) / (sub_cap * 22)
    spaths, _ = text_paths("PERFUMARIA E IMPORTADOS", wx, 18 + 100 * scale + 26, sub_cap, ls, sub_fill)
    W = wx + ww + 14
    rect = f'<rect width="{W:.0f}" height="{H}" fill="{bg}"/>' if bg else ""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H}" width="{W:.0f}" height="{H}" role="img" aria-label="PRIME Perfumaria e Importados">
  {rect}
  {symbol(sym_cx, sym_cy, sym_r, gold, ink)}
  {wpaths}
  {spaths}
  <rect x="{wx}" y="{18 + 100*scale + 9:.1f}" width="{ww:.1f}" height="1.2" fill="{gold}"/>
</svg>'''

def stacked(word_fill, sub_fill, gold, ink):
    scale = 1.1; ww = WORD_W * scale
    W = ww + 80; cx = W / 2
    sym_r = 70; top = 20
    wx = (W - ww) / 2; wy = top + sym_r * 2 + 34
    wpaths, _ = wordmark_paths(wx, wy, scale, word_fill)
    sub_cap = 16
    base = measure("PERFUMARIA E IMPORTADOS", sub_cap, 0)
    ls = (ww - base) / (sub_cap * 22)
    sy = wy + 100 * scale + 34
    spaths, _ = text_paths("PERFUMARIA E IMPORTADOS", wx, sy, sub_cap, ls, sub_fill)
    H = sy + 28
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}" width="{W:.0f}" height="{H:.0f}" role="img" aria-label="PRIME Perfumaria e Importados">
  {symbol(cx, top + sym_r, sym_r, gold, ink)}
  {wpaths}
  <rect x="{wx:.1f}" y="{wy + 100*scale + 12:.1f}" width="{ww:.1f}" height="1.4" fill="{gold}"/>
  {spaths}
</svg>'''

def icon(size=512):
    r = size * 0.40
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}">
  <rect width="{size}" height="{size}" rx="{size*0.18:.0f}" fill="#000"/>
  {symbol(size/2, size/2, r, GOLD_LIGHT, "#000")}
</svg>'''

files = {
  "prime-logo.svg": horizontal("#000", "#000", GOLD, "#fff"),
  "prime-logo-negativo.svg": horizontal(GOLD_LIGHT, "#F3EBDD", GOLD_LIGHT, "#000"),
  "prime-logo-vertical.svg": stacked("#000", "#000", GOLD, "#fff"),
  "prime-logo-vertical-negativo.svg": stacked(GOLD_LIGHT, "#F3EBDD", GOLD_LIGHT, "#000"),
  "prime-simbolo.svg": icon(512),
}
for name, svg in files.items():
    open(name, "w").write(svg)
print("ok", list(files))
