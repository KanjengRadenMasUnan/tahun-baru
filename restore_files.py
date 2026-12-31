import re
import os

# Read the verbatim-files.txt
with open('/home/nann/Projects/tahun-baru/verbatim-files.txt', 'r', encoding='utf-8') as f:
    content = f.read()

# Parse the file - each file starts with "=== FILE: /path ==="
pattern = r'=== FILE: (.+?) ===\n(.*?)(?=\n=== FILE: |\Z)'
matches = re.findall(pattern, content, re.DOTALL)

base = '/home/nann/Projects/tahun-baru'
for filepath, filecontent in matches:
    # Remove the leading/trailing whitespace
    filecontent = filecontent.strip()
    # Write the file
    full_path = os.path.join(base, filepath)
    os.makedirs(os.path.dirname(full_path), exist_ok=True)
    with open(full_path, 'w', encoding='utf-8') as f:
        f.write(filecontent)
    print(f'Restored: {filepath}')

# Also restore the other files from project_code.txt
with open('/home/nann/Projects/tahun-baru/project_code.txt', 'r', encoding='utf-8') as f:
    content = f.read()

pattern = r'================================================================================\nFILE: (.+?)\n================================================================================\n\n(.*?)(?=\n================================================================================\nFILE: |\Z)'
matches = re.findall(pattern, content, re.DOTALL)

for filepath, filecontent in matches:
    filecontent = filecontent.strip()
    full_path = os.path.join(base, filepath)
    os.makedirs(os.path.dirname(full_path), exist_ok=True)
    with open(full_path, 'w', encoding='utf-8') as f:
        f.write(filecontent)
    print(f'Restored from project_code: {filepath}')

print('All files restored!')