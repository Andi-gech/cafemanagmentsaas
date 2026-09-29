const fs = require('fs');
const file = 'app/api/legacy/[...path]/route.ts';
let content = fs.readFileSync(file, 'utf8');

// Insert reviews.php handler
content = content.replace(
  /if \(path\.includes\("staff\.php"\)\) \{/,
  `if (path.includes("reviews.php")) {
    const action = req.nextUrl.searchParams.get("action");
    if (action === "list") {
      return NextResponse.json([
        { id: 1, rating: 5, comment: "Excellent service!", is_hidden: false, created_at: new Date().toISOString() },
        { id: 2, rating: 4, comment: "Great food.", is_hidden: false, created_at: new Date().toISOString() },
      ]);
    }
    return NextResponse.json({ status: "success" });
  }

  if (path.includes("staff.php")) {`
);

fs.writeFileSync(file, content);
