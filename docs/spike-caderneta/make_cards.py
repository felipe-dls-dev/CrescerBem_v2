# Gera cadernetas de vacinação FICTÍCIAS (dados inventados) em três condições, e o gabarito de cada uma.
# A: tudo digitado, imagem limpa. B: datas e lotes "à mão" (fonte manuscrita), imagem limpa.
# C: como B, mas com cara de foto de celular: inclinada, borrada, com ruído, sombra, carimbo por cima e JPEG forte.
import json, math, random, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

random.seed(7)
FONTS = 'C:/Windows/Fonts/'
PRINT = ImageFont.truetype(FONTS + 'arial.ttf', 30)
PRINT_B = ImageFont.truetype(FONTS + 'arialbd.ttf', 34)
HAND_FILES = ['Inkfree.ttf', 'segoepr.ttf', 'LHANDW.TTF', 'BRADHITC.TTF']
STAMP = ImageFont.truetype(FONTS + 'arialbd.ttf', 26)

VACCINES = [('BCG', 'Dose única'), ('Hepatite B', 'Dose ao nascer'), ('Pentavalente', '1ª dose'), ('VIP', '1ª dose'), ('Pneumocócica 10V', '1ª dose'),
            ('Rotavírus', '1ª dose'), ('Meningocócica C', '1ª dose'), ('Febre amarela', 'Dose inicial'), ('Tríplice viral', '1ª dose'), ('Hepatite A', 'Dose única')]
UNITS = ['UBS Centro', 'UBS Vila Nova', 'Posto Saúde Sul', 'UBS Jardim']


def card(index, kind):
    W, H = 1500, 1250
    img = Image.new('RGB', (W, H), (252, 250, 244))
    d = ImageDraw.Draw(img)
    d.text((60, 40), 'CADERNETA DE VACINAÇÃO (FICTÍCIA)', font=PRINT_B, fill=(30, 30, 30))
    d.text((60, 90), f'Criança: Bebê de Exemplo {index + 1}', font=PRINT, fill=(30, 30, 30))
    cols = [60, 430, 760, 1060, 1250]
    heads = ['Vacina', 'Dose', 'Data', 'Lote', 'Unidade']
    top = 170
    for x, h in zip(cols, heads):
        d.text((x, top), h, font=PRINT_B, fill=(30, 30, 30))
    d.line((40, top + 48, W - 40, top + 48), fill=(60, 60, 60), width=3)
    rows = random.sample(VACCINES, 8)
    truth = []
    hand = ImageFont.truetype(FONTS + random.choice(HAND_FILES), 38)
    for r, (name, dose) in enumerate(rows):
        y = top + 70 + r * 112
        day, month, year = random.randint(1, 28), random.randint(1, 12), random.choice([25, 26])
        date = f'{day:02d}/{month:02d}/{year}'
        lote = random.choice(['AB', 'CD', 'EF', 'GH']) + str(random.randint(1000, 9999))
        unit = random.choice(UNITS)
        d.text((cols[0], y), name, font=PRINT, fill=(30, 30, 30))
        d.text((cols[1], y), dose, font=PRINT, fill=(30, 30, 30))
        font = PRINT if kind == 'A' else hand
        jitter = lambda: (random.randint(-4, 4), random.randint(-6, 6))
        dx, dy = (0, 0) if kind == 'A' else jitter()
        d.text((cols[2] + dx, y + dy), date, font=font, fill=(20, 20, 90))
        dx, dy = (0, 0) if kind == 'A' else jitter()
        d.text((cols[3] + dx, y + dy), lote, font=font, fill=(20, 20, 90))
        if kind == 'A':
            d.text((cols[4], y), unit, font=PRINT, fill=(30, 30, 30))
        else:
            # carimbo da unidade: retângulo azul inclinado por cima da linha
            stamp = Image.new('RGBA', (300, 90), (0, 0, 0, 0))
            sd = ImageDraw.Draw(stamp)
            sd.rectangle((2, 2, 297, 87), outline=(30, 60, 160, 200), width=4)
            sd.text((16, 28), unit, font=STAMP, fill=(30, 60, 160, 210))
            stamp = stamp.rotate(random.uniform(-8, 8), expand=True, resample=Image.BICUBIC)
            img.paste(stamp, (cols[4] - 20, y - 20), stamp)
        d.line((40, y + 76, W - 40, y + 76), fill=(170, 170, 170), width=2)
        truth.append({'vacina': name, 'dose': dose, 'data': date, 'lote': lote, 'unidade': unit})
    if kind == 'C':
        img = img.rotate(random.uniform(-3.5, 3.5), expand=True, fillcolor=(200, 196, 188), resample=Image.BICUBIC)
        # sombra em degradê (foto tirada com luz de lado)
        w, h = img.size
        shade = Image.linear_gradient('L').resize((w, h)).rotate(random.choice([0, 90, 180]))
        shade = shade.point(lambda p: 255 - int(p * 0.35))
        img = ImageChops.multiply(img, Image.merge('RGB', (shade, shade, shade)))
        img = img.filter(ImageFilter.GaussianBlur(1.3))
        px = img.load()
        for _ in range(int(w * h * 0.02)):
            x, y = random.randrange(w), random.randrange(h)
            n = random.randint(-45, 45)
            r, g, b = px[x, y]
            px[x, y] = (max(0, min(255, r + n)), max(0, min(255, g + n)), max(0, min(255, b + n)))
        img = img.resize((int(w * 0.72), int(h * 0.72)), Image.LANCZOS)  # foto menor, como mandada por mensagem
    return img, truth


out = sys.argv[1]
manifest = []
for kind in 'ABC':
    for i in range(6):
        img, truth = card(i, kind)
        name = f'{out}/{kind}{i + 1}.jpg'
        img.save(name, quality=40 if kind == 'C' else 92)
        manifest.append({'file': f'{kind}{i + 1}.jpg', 'kind': kind, 'rows': truth})
json.dump(manifest, open(f'{out}/truth.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(manifest), 'imagens')
