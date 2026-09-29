const fs = require('fs');
const file = 'app/w/[orgSlug]/(workspace)/layout.tsx';
let content = fs.readFileSync(file, 'utf8');

if (!content.includes('TutorialModal')) {
  content = content.replace(
    /import Sidebar from "@\/components\/sidebar";/,
    `import Sidebar from "@/components/sidebar";\nimport TutorialModal from "@/components/tutorial-modal";`
  );

  content = content.replace(
    /<div className="main-content">/,
    `<TutorialModal />\n        <div className="main-content">`
  );
  
  fs.writeFileSync(file, content);
}
