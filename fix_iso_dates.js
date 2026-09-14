const fs = require('fs');
const path = require('path');

const filesToUpdate = [
  'app/book/[slug]/booking-client.tsx',
  'app/w/[orgSlug]/(workspace)/analytics/page.tsx',
  'app/w/[orgSlug]/(workspace)/dashboard/page.tsx',
  'app/w/[orgSlug]/(workspace)/inventory/page.tsx',
  'app/w/[orgSlug]/(workspace)/reception/page.tsx',
  'app/w/[orgSlug]/(workspace)/settings/page.tsx',
  'app/w/[orgSlug]/(workspace)/tables/page.tsx'
];

filesToUpdate.forEach(file => {
  const fp = path.join(__dirname, file);
  if (!fs.existsSync(fp)) return;
  
  let content = fs.readFileSync(fp, 'utf-8');
  let changed = false;

  // Replace tomorrow
  if (content.includes('new Date(Date.now() + 86400000).toISOString().slice(0, 10)')) {
    content = content.replace(/new Date\(Date\.now\(\) \+ 86400000\)\.toISOString\(\)\.slice\(0, 10\)/g, 'getInternationalTomorrowDateStr()');
    changed = true;
  }
  
  if (content.includes('new Date(new Date().getTime() + 86400000).toISOString().slice(0, 10)')) {
    content = content.replace(/new Date\(new Date\(\)\.getTime\(\) \+ 86400000\)\.toISOString\(\)\.slice\(0, 10\)/g, 'getInternationalTomorrowDateStr()');
    changed = true;
  }

  // Replace today
  if (content.includes('new Date().toISOString().slice(0, 10)')) {
    content = content.replace(/new Date\(\)\.toISOString\(\)\.slice\(0, 10\)/g, 'getInternationalTodayDateStr()');
    changed = true;
  }

  if (changed) {
    // Add imports if they don't exist
    const importsNeeded = [];
    if (content.includes('getInternationalTodayDateStr') && !content.includes('getInternationalTodayDateStr')) {
      // it already includes it, wait string check above is sufficient
    }
    
    // We can just add import { getInternationalTodayDateStr, getInternationalTomorrowDateStr } from "@/lib/time"; if not present
    // Let's just smartly inject it where other imports are.
    const timeImportMatch = content.match(/import\s+{([^}]*)}\s+from\s+["']@\/lib\/time["']/);
    
    if (timeImportMatch) {
      // modify existing import
      let imports = timeImportMatch[1];
      if (content.includes('getInternationalTodayDateStr') && !imports.includes('getInternationalTodayDateStr')) {
        imports += ', getInternationalTodayDateStr';
      }
      if (content.includes('getInternationalTomorrowDateStr') && !imports.includes('getInternationalTomorrowDateStr')) {
        imports += ', getInternationalTomorrowDateStr';
      }
      content = content.replace(timeImportMatch[0], `import {${imports}} from "@/lib/time"`);
    } else {
      // add new import after the last import
      const newImportParts = [];
      if (content.includes('getInternationalTodayDateStr')) newImportParts.push('getInternationalTodayDateStr');
      if (content.includes('getInternationalTomorrowDateStr')) newImportParts.push('getInternationalTomorrowDateStr');
      
      if (newImportParts.length > 0) {
        const importStr = `import { ${newImportParts.join(', ')} } from "@/lib/time";\n`;
        // insert after first import
        content = content.replace(/^(import.*)$/m, `$1\n${importStr}`);
      }
    }
    
    fs.writeFileSync(fp, content, 'utf-8');
    console.log(`Updated ${file}`);
  }
});
