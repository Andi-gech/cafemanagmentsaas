const fs = require('fs');
const file = 'app/w/[orgSlug]/(workspace)/organization/page.tsx';
let content = fs.readFileSync(file, 'utf8');

// Insert StaffManagement tab button after the members tab
content = content.replace(
  /{locale === "am" \? `የቡድን አባላት \(\$\{members\.length\}\)` : `Team Members \(\$\{members\.length\}\)`}\s*<\/button>/,
  `$&
          <button
            className={\`settings-tab \${activeTab === "team" ? "active" : ""}\`}
            onClick={() => setActiveTab("team")}
          >
            <UserPlus size={15} style={{ marginRight: 6 }} />
            {locale === "am" ? "የሞባይል አባላት" : "Mobile App Team"}
          </button>`
);

// Insert StaffManagement rendering
content = content.replace(
  /{activeTab === "promos" && \(\s*<PromoManagement currentOrg={currentOrg} isOwner={isOwner} \/>\s*\)}/g,
  `{activeTab === "team" && (
          <StaffManagement />
        )}
        
        {/* Tab 4: Promos */}
        {activeTab === "promos" && (
          <PromoManagement currentOrg={currentOrg} isOwner={isOwner} />
        )}`
);

// Clean up duplicate Promos tabs
const promoRegex = /\{\/\* Tab 4: Promos \*\/\}\s*\{activeTab === "promos" && \(\s*<PromoManagement currentOrg=\{currentOrg\} isOwner=\{isOwner\} \/>\s*\)\}/g;
let match = content.match(promoRegex);
if (match && match.length > 1) {
    let replaced = false;
    content = content.replace(promoRegex, (match) => {
        if (!replaced) {
            replaced = true;
            return match;
        }
        return '';
    });
}

fs.writeFileSync(file, content);
