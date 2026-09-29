const fs = require('fs');
let code = fs.readFileSync('lib/features/menu.ts', 'utf8');

// Replace createMenuItem return
code = code.replace(/await db\.collection\("menu_items"\)\.insertOne\(doc\);\s+return \{\s+\.\.\.doc/g, 'await db.collection("menu_items").insertOne(doc);\n  revalidateTag(`menu:${data.organizationId}`);\n  return { ...doc');

// Replace updateMenuItem return
code = code.replace(/await db\.collection\("menu_items"\)\.updateOne\(([\s\S]+?)\);\s+return updated;/g, 'await db.collection("menu_items").updateOne($1);\n  revalidateTag(`menu:${organizationId}`);\n  return updated;');

// Replace toggleMenuItemStock return
code = code.replace(/await db\.collection\("menu_items"\)\.updateOne\(([\s\S]+?)\);\s+return !item\.inStock;/g, 'await db.collection("menu_items").updateOne($1);\n  revalidateTag(`menu:${organizationId}`);\n  return !item.inStock;');

// Replace deleteMenuItemById return
code = code.replace(/return res\.deletedCount > 0;/g, 'if (res.deletedCount > 0) revalidateTag(`menu:${organizationId}`);\n  return res.deletedCount > 0;');

// Replace saveMenuItemRecipe return
code = code.replace(/await db\.collection\("menu_items"\)\.updateOne\(([\s\S]+?)\);\s+return true;/g, 'await db.collection("menu_items").updateOne($1);\n  revalidateTag(`menu:${organizationId}`);\n  return true;');

// Replace reorderMenuItems return
code = code.replace(/await Promise\.all\(ops\);\s+return true;/g, 'await Promise.all(ops);\n  revalidateTag(`menu:${organizationId}`);\n  return true;');

fs.writeFileSync('lib/features/menu.ts', code);
