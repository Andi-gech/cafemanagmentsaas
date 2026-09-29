import re

with open('app/w/[orgSlug]/(workspace)/organization/page.tsx', 'r', encoding='utf-8') as f:
    text = f.read()

pattern = re.compile(r'(All Workspaces \(\$\{organizations\.length\}\)\}\s*</button>)\s*</div>')
replacement = r'''\1
          <button
            className={settings-tab }
            onClick={() => setActiveTab("promos")}
          >
            <Palette size={15} style={{ marginRight: 6 }} />
            {locale === "am" ? "የቅናሽ ኮዶች" : "Promo Codes"}
          </button>
        </div>'''

new_text = pattern.sub(replacement, text)

with open('app/w/[orgSlug]/(workspace)/organization/page.tsx', 'w', encoding='utf-8') as f:
    f.write(new_text)
