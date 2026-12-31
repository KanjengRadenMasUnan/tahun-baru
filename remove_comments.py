import re
import os

def remove_js_comments(content):
    """Remove JavaScript/JSX comments (// and /* */) while preserving strings."""
    strings = []
    def protect_strings(match):
        strings.append(match.group(0))
        return f'__STRING_{len(strings)-1}__'
    
    string_pattern = r'(`(?:[^`\\]|\\.)*`)|("(?:[^"\\]|\\.)*")|(\'(?:[^\'\\]|\\.)*\')'
    content = re.sub(string_pattern, protect_strings, content)
    
    content = re.sub(r'//.*$', '', content, flags=re.MULTILINE)
    content = re.sub(r'/\*.*?\*/', '', content, flags=re.DOTALL)
    
    for i, s in enumerate(strings):
        content = content.replace(f'__STRING_{i}__', s)
    
    return content

def remove_css_comments(content):
    strings = []
    def protect_strings(match):
        strings.append(match.group(0))
        return f'__CSS_STRING_{len(strings)-1}__'
    
    content = re.sub(r'"(?:[^"\\]|\\.)*"', protect_strings, content)
    content = re.sub(r"'(?:[^'\\]|\\.)*'", protect_strings, content)
    
    content = re.sub(r'/\*.*?\*/', '', content, flags=re.DOTALL)
    
    for i, s in enumerate(strings):
        content = content.replace(f'__CSS_STRING_{i}__', s)
    
    return content

def remove_html_comments(content):
    return re.sub(r'<!--.*?-->', '', content, flags=re.DOTALL)

def process_file(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    ext = os.path.splitext(filepath)[1].lower()
    
    if ext in ['.js', '.jsx', '.ts', '.tsx']:
        new_content = remove_js_comments(content)
    elif ext == '.css':
        new_content = remove_css_comments(content)
    elif ext == '.html':
        new_content = remove_html_comments(content)
    else:
        return False
    
    if new_content != content:
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(new_content)
        return True
    return False

files = [
    'src/App.jsx',
    'src/main.jsx',
    'src/index.css',
    'src/components/CityVideoBackground.jsx',
    'src/components/CityVideoBackground.css',
    'src/components/FinaleTransition.jsx',
    'src/components/FinaleTransition.css',
    'src/components/Navbar.jsx',
    'src/components/Navbar.css',
    'src/components/CelebrationHero.jsx',
    'src/components/CelebrationHero.css',
    'src/components/InfoModal.jsx',
    'src/components/InfoModal.css',
    'src/components/CountdownView.jsx',
    'src/components/CountdownView.css',
    'src/components/CountdownBackdrop.jsx',
    'src/components/CountdownBackdrop.css',
    'src/components/FireworksCanvas.jsx',
    'src/utils/datePhase.js',
    'src/utils/fullscreen.js',
    'src/utils/perfTier.js',
    'src/utils/fireworkAudio.js',
    'src/utils/fireworksWebGL.js',
    'src/utils/fireworksEngine.js',
    'src/utils/fireworksAtlas.js',
    'src/utils/fireworksCanvas2D.js',
    'vite.config.js',
    'index.html',
]

base = '/home/nann/Projects/tahun-baru'
for f in files:
    filepath = os.path.join(base, f)
    if os.path.exists(filepath):
        changed = process_file(filepath)
        print(f'{f}: {"CHANGED" if changed else "no comments"}')
    else:
        print(f'{f}: NOT FOUND')

print('Done!')