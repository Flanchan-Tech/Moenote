from pathlib import Path
import re

root = Path(__file__).resolve().parents[2]
design = root / 'design'
app = root / 'app'
(app / 'src/app').mkdir(parents=True, exist_ok=True)
(app / 'src/components').mkdir(parents=True, exist_ok=True)
(app / 'src/lib').mkdir(parents=True, exist_ok=True)
(app / 'public/assets').mkdir(parents=True, exist_ok=True)
(app / 'public/fonts').mkdir(parents=True, exist_ok=True)

tokens = (design / 'tokens.css').read_text(encoding='utf-8')
tokens = tokens.replace('url("dsh-fonts/zcool-kuaile.woff2")', 'url("/fonts/zcool-kuaile.woff2")')
(app / 'src/app/tokens.css').write_text(tokens, encoding='utf-8')
(app / 'src/app/app.css').write_text((design / 'app.css').read_text(encoding='utf-8'), encoding='utf-8')

comp_css = []
for name in ['topbar.html', 'drawer.html']:
    text = (design / 'components' / name).read_text(encoding='utf-8')
    styles = re.findall(r'<style>(.*?)</style>', text, flags=re.S | re.I)
    comp_css.append(f'/* ---- {name} ---- */\n' + '\n'.join(styles))
(app / 'src/app/components.css').write_text('\n\n'.join(comp_css), encoding='utf-8')

screens = ['home.html', 'editor.html', 'note.html', 'favorites.html', 'reminders.html', 'schedule.html', 'files.html', 'sync.html', 'settings.html']
screen_css = []
for name in screens:
    text = (design / name).read_text(encoding='utf-8')
    styles = re.findall(r'<style>(.*?)</style>', text, flags=re.S | re.I)
    screen_css.append(f'/* ==== {name} ==== */\n' + '\n'.join(styles))
(app / 'src/app/screens.css').write_text('\n\n'.join(screen_css), encoding='utf-8')

print('tokens', len(tokens))
print('app.css', len((app / 'src/app/app.css').read_text(encoding='utf-8')))
print('components', len((app / 'src/app/components.css').read_text(encoding='utf-8')))
print('screens', len((app / 'src/app/screens.css').read_text(encoding='utf-8')))
