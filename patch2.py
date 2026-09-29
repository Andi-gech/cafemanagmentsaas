import sys

with open('app/w/[orgSlug]/(workspace)/organization/page.tsx', 'r', encoding='utf-8') as f:
    lines = f.readlines()

for i, line in enumerate(lines):
    if 'All Workspaces ()' in line:
        insert_idx = i + 2
        lines.insert(insert_idx, '''          <button
            className={settings-tab }
            onClick={() => setActiveTab("promos")}
          >
            <Palette size={15} style={{ marginRight: 6 }} />
            {locale === "am" ? "የቅናሽ ኮዶች" : "Promo Codes"}
          </button>\n''')
        break

with open('app/w/[orgSlug]/(workspace)/organization/page.tsx', 'w', encoding='utf-8') as f:
    f.writelines(lines)
