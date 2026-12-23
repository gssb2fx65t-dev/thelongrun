#!/usr/bin/env python3
"""Joins src/ into the single file the phone opens: index.html"""
from pathlib import Path
src = Path(__file__).parent / 'src'
get = lambda n: (src / n).read_text()
page = get('shell.html').replace('{{ICON}}', get('icon.html').strip()).replace('{{STYLE}}', get('style.css')) \
    .replace('{{SCRIPT}}', '\n'.join(get(n) for n in ('plan.js', 'rules.js', 'app.js')))
(Path(__file__).parent / 'index.html').write_text(page)
print('index.html', len(page), 'characters')
