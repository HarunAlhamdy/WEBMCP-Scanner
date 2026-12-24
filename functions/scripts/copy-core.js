const fs = require('fs');
const path = require('path');

const src = path.resolve(__dirname, '../../packages/scanner-core/dist');
const dest = path.resolve(__dirname, '../vendor/scanner-core');

if (!fs.existsSync(src)) {
  console.error('scanner-core dist is missing. Run npm --prefix packages/scanner-core run build first.');
  process.exit(1);
}

fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });
for (const file of fs.readdirSync(src)) {
  fs.copyFileSync(path.join(src, file), path.join(dest, file));
}
console.log('Copied scanner-core into functions/vendor/scanner-core');
