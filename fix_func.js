const fs = require('fs');
let code = fs.readFileSync('lib/features/menu.ts', 'utf8');

const regex = /export async function getMenuItemsByOrg\([\s\S]*?return data\.map\(\(d: any\) => \(\{\s*\.\.\.d,\s*createdAt: new Date\(d\.createdAt\),\s*updatedAt: new Date\(d\.updatedAt\)\s*\}\)\);\s*\}/;

const replacement = `export async function getMenuItemsByOrg(
  organizationId: string,
  options?: {
    category?: MenuCategory;
    fastingOnly?: boolean;
    inStockOnly?: boolean;
  }
): Promise<MenuItem[]> {
  const fetcher = unstable_cache(
    async () => {
      const res = await _getMenuItemsByOrg(organizationId, options);
      return res.map(r => ({...r, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString()}));
    },
    [\`menu-\${organizationId}-\${options?.category || 'ALL'}-\${options?.fastingOnly || false}-\${options?.inStockOnly || false}\`],
    { tags: [\`menu:\${organizationId}\`], revalidate: 3600 }
  );
  const data = await fetcher();
  return data.map((d: any) => ({
    ...d,
    createdAt: new Date(d.createdAt),
    updatedAt: new Date(d.updatedAt)
  }));
}`;

code = code.replace(regex, replacement);
fs.writeFileSync('lib/features/menu.ts', code);
