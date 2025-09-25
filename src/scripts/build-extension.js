import fs from 'fs';
import { execSync } from 'child_process';

// Create dist directory if it doesn't exist
if (!fs.existsSync('dist')) {
  fs.mkdirSync('dist');
}

// Copy manifest.json
fs.copyFileSync('public/manifest.json', 'dist/manifest.json');

// Copy icons directory if it exists
if (fs.existsSync('public/icons')) {
  if (fs.existsSync('dist/icons')) {
    fs.rmSync('dist/icons', { recursive: true, force: true });
  }
  const icons = fs.readdirSync('public/icons');
  icons.forEach(icon => {
    fs.copyFileSync(`public/icons/${icon}`, `dist/${icon}`);
  });
}

console.log('Extension built successfully!');
console.log('Load the "dist" folder in Chrome extensions developer mode.'); 