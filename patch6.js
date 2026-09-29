const fs = require('fs');
const file = 'app/w/[orgSlug]/(workspace)/organization/page.tsx';
let content = fs.readFileSync(file, 'utf8');

// Clean up duplicate StaffManagement renders
const staffRegex = /\{activeTab === "team" && \(\s*<StaffManagement \/>\s*\)\}/g;
let match = content.match(staffRegex);
if (match && match.length > 1) {
    let replaced = false;
    content = content.replace(staffRegex, (match) => {
        if (!replaced) {
            replaced = true;
            return match;
        }
        return '';
    });
}
fs.writeFileSync(file, content);
