const fs = require('fs');
let code = fs.readFileSync('lib/features/menu.ts', 'utf8');

code = code.replace(/\[\\menu-\\\-\\\-\\\-\\\]/g, '[`menu-${organizationId}-${options?.category || "ALL"}-${options?.fastingOnly || false}-${options?.inStockOnly || false}`]');
code = code.replace(/\{ tags: \[\\menu:\\\], revalidate: 3600 \}/g, '{ tags: [`menu:${organizationId}`], revalidate: 3600 }');

fs.writeFileSync('lib/features/menu.ts', code);
