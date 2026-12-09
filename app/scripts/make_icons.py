from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[2]
src = Image.open(root / 'design/assets/moe-avatar.jpg').convert('RGB')
out = root / 'app/public/icons'
out.mkdir(parents=True, exist_ok=True)

def square(img, size, pad=0.0, bg=(255, 250, 242)):
    canvas = Image.new('RGB', (size, size), bg)
    inner = int(size * (1 - pad * 2))
    w, h = img.size
    scale = max(inner / w, inner / h)
    resized = img.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.LANCZOS)
    left = (resized.width - inner) // 2
    top = (resized.height - inner) // 2
    resized = resized.crop((left, top, left + inner, top + inner))
    canvas.paste(resized, ((size - inner) // 2, (size - inner) // 2))
    return canvas

square(src, 192).save(out / 'icon-192.png', optimize=True)
square(src, 512).save(out / 'icon-512.png', optimize=True)
square(src, 180).save(out / 'icon-180.png', optimize=True)
square(src, 512, pad=0.12).save(out / 'icon-maskable-512.png', optimize=True)
print('icons written')
