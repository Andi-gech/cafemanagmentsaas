#!/usr/bin/env node

/**
 * SaaS Starter - Interactive One-Command Setup & Customization Engine
 * Run: npm run setup
 * Or:  node scripts/setup.mjs --name="Acme Corp" --color="#10b981" --monthly=39 --yearly=390
 */

import fs from "fs";
import path from "path";
import readline from "readline";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { execSync } from "child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const ask = (query, defaultValue = "") =>
  new Promise((resolve) => {
    const promptText = defaultValue ? `${query} [${defaultValue}]: ` : `${query}: `;
    rl.question(promptText, (answer) => {
      resolve(answer.trim() || defaultValue);
    });
  });

// Parse command line arguments
const args = process.argv.slice(2);
const parseArg = (flag) => {
  const arg = args.find((a) => a.startsWith(`--${flag}=`));
  return arg ? arg.split("=")[1]?.replace(/^["']|["']$/g, "") : null;
};

async function run() {
  console.log("\n=======================================================");
  console.log(" 🚀 SAAS STARTER - ONE-COMMAND CONFIGURATOR");
  console.log("=======================================================\n");

  const isNonInteractive = args.includes("--yes") || args.includes("-y");

  const appName = parseArg("name") || (isNonInteractive ? "My SaaS" : await ask("1. Application Name", "My SaaS"));
  const tagline = parseArg("tagline") || (isNonInteractive ? "The modern enterprise platform" : await ask("2. Tagline / Description", "The modern enterprise platform"));
  const primaryColor = parseArg("color") || (isNonInteractive ? "#36c819" : await ask("3. Brand Accent Color (Hex)", "#36c819"));
  const currency = parseArg("currency") || (isNonInteractive ? "ETB" : await ask("4. Default Currency Code", "ETB"));
  const currencySymbol = parseArg("symbol") || (isNonInteractive ? "ETB " : await ask("5. Currency Symbol", "ETB "));
  const monthlyPriceStr = parseArg("monthly") || (isNonInteractive ? "4500" : await ask("6. Monthly Pro Price", "4500"));
  const yearlyPriceStr = parseArg("yearly") || (isNonInteractive ? "45000" : await ask("7. Yearly Pro Price", "45000"));
  const mongoUri = parseArg("mongo") || (isNonInteractive ? "mongodb://localhost:27017/saas-starter" : await ask("8. MongoDB URI", "mongodb://localhost:27017/saas-starter"));

  const monthlyPrice = parseInt(monthlyPriceStr, 10) || 4500;
  const yearlyPrice = parseInt(yearlyPriceStr, 10) || 45000;

  console.log("\n⚡ Applying customizations across codebase...\n");

  // 1. Update package.json
  const pkgPath = path.join(rootDir, "package.json");
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
    pkg.name = appName.toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-");
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
    console.log(` ✔ package.json name updated to: ${pkg.name}`);
  }

  // 2. Generate or Update .env.local
  const envPath = path.join(rootDir, ".env.local");
  let envContent = "";
  if (fs.existsSync(envPath)) {
    envContent = fs.readFileSync(envPath, "utf-8");
  }

  const generateSecret = () => crypto.randomBytes(32).toString("hex");

  if (!envContent.includes("BETTER_AUTH_SECRET=")) {
    envContent += `\nBETTER_AUTH_SECRET=${generateSecret()}\n`;
  }
  if (!envContent.includes("BETTER_AUTH_URL=")) {
    envContent += `BETTER_AUTH_URL=https://cafemanagmentsaas.vercel.app\n`;
  }
  if (!envContent.includes("MONGODB_URI=")) {
    envContent += `MONGODB_URI=${mongoUri}\n`;
  }

  fs.writeFileSync(envPath, envContent.trim() + "\n");
  console.log(" ✔ .env.local configured with secure secrets and MongoDB connection");

  // 3. Update config/subscriptions.ts
  const configPath = path.join(rootDir, "config", "subscriptions.ts");
  if (fs.existsSync(configPath)) {
    let subContent = fs.readFileSync(configPath, "utf-8");
    subContent = subContent.replace(/defaultCurrency:\s*"[^"]*"/, `defaultCurrency: "${currency}"`);
    subContent = subContent.replace(/defaultCurrencySymbol:\s*"[^"]*"/, `defaultCurrencySymbol: "${currencySymbol}"`);
    subContent = subContent.replace(/monthly:\s*\{[\s\S]*?price:\s*\d+/, (m) => m.replace(/price:\s*\d+/, `price: ${monthlyPrice}`));
    subContent = subContent.replace(/yearly:\s*\{[\s\S]*?price:\s*\d+/, (m) => m.replace(/price:\s*\d+/, `price: ${yearlyPrice}`));
    fs.writeFileSync(configPath, subContent);
    console.log(` ✔ config/subscriptions.ts updated (Monthly: ${currencySymbol}${monthlyPrice}, Yearly: ${currencySymbol}${yearlyPrice})`);
  }

  // 4. Update primary accent in globals.css if customized
  if (primaryColor && primaryColor !== "#4f6ef7") {
    const cssPath = path.join(rootDir, "app", "globals.css");
    if (fs.existsSync(cssPath)) {
      let css = fs.readFileSync(cssPath, "utf-8");
      css = css.replace(/--accent:\s*#[0-9a-fA-F]+;/g, `--accent: ${primaryColor};`);
      fs.writeFileSync(cssPath, css);
      console.log(` ✔ app/globals.css updated with accent color: ${primaryColor}`);
    }
  }

  // 5. Initialize database indexes
  try {
    console.log(" ⚙ Initializing database indexes...");
    execSync("node scripts/init-indexes.mjs", { cwd: rootDir, stdio: "ignore" });
    console.log(" ✔ MongoDB indexes initialized successfully");
  } catch (err) {
    console.log(" ℹ Skipped database index initialization (MongoDB might not be running locally)");
  }

  console.log("\n=======================================================");
  console.log(` 🎉 ${appName.toUpperCase()} IS READY!`);
  console.log("=======================================================\n");
  console.log("Next Steps:");
  console.log(" 1. Run local dev server:         npm run dev");
  console.log(" 2. Generate a custom feature:    npm run make:feature <name>");
  console.log(" 3. Access your workspace:        https://cafemanagmentsaas.vercel.app\n");

  rl.close();
}

run().catch((err) => {
  console.error("Setup failed:", err);
  rl.close();
  process.exit(1);
});
