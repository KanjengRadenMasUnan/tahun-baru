import fs from 'fs';
import path from 'path';

const root = '/home/nann/Projects/tahun-baru/src';
const files = [
  'App.jsx',
  'utils/fireworkAudio.js',
  'components/CountdownView.jsx',
  'components/CountdownView.css',
  'components/FireworksCanvas.jsx',
];

for (const f of files) {
  const fullPath = path.join(root, f);
  const content = fs.readFileSync(fullPath, 'utf8');
  console.log(`=== FILE: ${fullPath} ===`);
  console.log(content);
  console.log('');
}