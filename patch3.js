const fs = require('fs');
let content = fs.readFileSync('app/w/[orgSlug]/(workspace)/organization/page.tsx', 'utf-8');

// Normalize newlines to \n to make replacing easier
content = content.replace(/\r\n/g, '\n');

content = content.replace(
  'const [activeTab, setActiveTab] = useState<"branding" | "members" | "workspaces" | "team">(',
  'const [activeTab, setActiveTab] = useState<"branding" | "members" | "workspaces" | "team" | "promos">('
);

content = content.replace(
  '        {/* Tab 3: Workspaces Management */}',
  '        {/* Tab 4: Promos */}\n        {activeTab === "promos" && (\n          <PromoManagement currentOrg={currentOrg} isOwner={isOwner} />\n        )}\n\n        {/* Tab 3: Workspaces Management */}'
);

content = content.replace(
  '          </button>\n        </div>\n\n        {/* Tab 1: Branding & Theme */}',
  '          </button>\n          <button\n            className={settings-tab }\n            onClick={() => setActiveTab("promos")}\n          >\n            <Palette size={15} style={{ marginRight: 6 }} />\n            {locale === "am" ? "የቅናሽ ኮዶች" : "Promo Codes"}\n          </button>\n        </div>\n\n        {/* Tab 1: Branding & Theme */}'
);

fs.writeFileSync('app/w/[orgSlug]/(workspace)/organization/page.tsx', content, 'utf-8');
