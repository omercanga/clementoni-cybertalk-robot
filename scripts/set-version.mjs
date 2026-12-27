// "npm version" çağırır: package.json'daki sürümü arayüzün okuduğu dosyaya yazar.
import { readFileSync, writeFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
writeFileSync(new URL('../public/js/version.js', import.meta.url), `// Elle değiştirme: "npm version" yazar.\nexport const VERSION = '${version}';\n`);
