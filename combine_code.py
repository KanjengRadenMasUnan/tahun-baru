import re
import os

files = [
    'index.html',
    'package.json',
    'vite.config.js',
    'src/main.jsx',
    'src/index.css',
    'src/App.jsx',
    'src/components/Navbar.jsx',
    'src/components/Navbar.css',
    'src/components/CelebrationHero.jsx',
    'src/components/CelebrationHero.css',
    'src/components/CountdownView.jsx',
    'src/components/CountdownView.css',
    'src/components/FinaleTransition.jsx',
    'src/components/FinaleTransition.css',
    'src/components/InfoModal.jsx',
    'src/components/InfoModal.css',
    'src/components/FireworksCanvas.jsx',
    'src/components/ConfettiCanvas.jsx',
    'src/utils/fireworkAudio.js',
    'src/utils/datePhase.js',
]


def strip_comments(text, ext):
    # Remove JSX comments {/* ... */}
    if ext in ('.jsx', '.js'):
        text = re.sub(r'\{/\*.*?\*/\}', '', text, flags=re.DOTALL)
    # Remove block comments /* ... */
    text = re.sub(r'/\*.*?\*/', '', text, flags=re.DOTALL)
    # Remove line comments // ... (but not https://)
    if ext in ('.jsx', '.js', '.css'):
        lines = []
        for line in text.split('\n'):
            if '//' in line:
                idx = line.find('//')
                if idx > 0 and line[idx - 1] == ':':
                    lines.append(line)
                else:
                    lines.append(line[:idx])
            else:
                lines.append(line)
        text = '\n'.join(lines)
    return text


out = []
for f in files:
    path = os.path.join('.', f)
    if not os.path.exists(path):
        print('SKIP (not found):', f)
        continue
    with open(path, 'r', encoding='utf-8') as fh:
        content = fh.read()
    ext = os.path.splitext(f)[1]
    content = strip_comments(content, ext)
    out.append('===== ' + f + ' =====')
    out.append(content.rstrip())
    out.append('')

with open('project_code_clean.txt', 'w', encoding='utf-8') as fh:
    fh.write('\n'.join(out))

print('OK. Total lines:', len(out))
