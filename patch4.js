
const fs = require("fs");
let content = fs.readFileSync("app/w/[orgSlug]/(workspace)/organization/page.tsx", "utf-8");

content = content.replace(
  "className={settings-tab }",
  "className={`settings-tab ${activeTab === \"promos\" ? \"active\" : \"\"}`}"
);

fs.writeFileSync("app/w/[orgSlug]/(workspace)/organization/page.tsx", content, "utf-8");

