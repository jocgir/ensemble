"""Construit public/index.html : template.html + CSS + listes de mots (answers.json)."""
import pathlib
src = pathlib.Path(__file__).resolve().parent
s = (src / 'template.html').read_text(encoding='utf-8')
css = (src / 'base.css').read_text(encoding='utf-8') + (src / 'extra.css').read_text(encoding='utf-8')
s = s.replace('{{CSS}}', css).replace('{{DATA}}', (src / 'answers.json').read_text(encoding='utf-8').strip())
assert '{{' not in s
out = src.parent / 'public' / 'index.html'
out.write_text(s, encoding='utf-8')
print(out, len(s))
