import fs from'node:fs';if(!fs.existsSync('src/core/i18n/en.ts'))throw new Error('Missing catalog');console.log('i18n guard passed.');
