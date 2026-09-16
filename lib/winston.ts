import winston from "winston";
import path from "path";
import fs from "fs";

// Ensure logs directory exists
const LOGS_DIR = path.join(process.cwd(), "logs");
try {
  if (!fs.existsSync(LOGS_DIR)) {
    fs.mkdirSync(LOGS_DIR, { recursive: true });
  }
} catch (err) {
  // In read-only or serverless environments, fail gracefully
  console.warn("[Winston Init] Could not create local logs directory:", err);
}

const { combine, timestamp, printf, colorize, errors, json } = winston.format;

// Human-readable colorized terminal output for developers & administrators
const consoleFormat = printf(({ level, message, timestamp, stack, durationMs, statusCode, method, path: reqPath, userEmail, organizationName, clientIp, ...meta }) => {
  let logLine = `[${timestamp}] ${level}: ${message}`;

  const details: string[] = [];
  if (method && reqPath) details.push(`${method} ${reqPath}`);
  if (statusCode) details.push(`Status: ${statusCode}`);
  if (durationMs !== undefined) details.push(`${durationMs}ms`);
  if (userEmail) details.push(`User: ${userEmail}`);
  if (organizationName) details.push(`Org: ${organizationName}`);
  if (clientIp) details.push(`IP: ${clientIp}`);

  if (details.length > 0) {
    logLine += ` | ${details.join(" • ")}`;
  }

  // If there's an error stack trace, print it
  if (stack) {
    logLine += `\n${stack}`;
  } else if (Object.keys(meta).length > 0 && level.includes("error")) {
    logLine += `\n${JSON.stringify(meta, null, 2)}`;
  }

  return logLine;
});

// File transports (JSON formatted for log aggregators & forensics)
const transports: winston.transport[] = [
  new winston.transports.Console({
    format: combine(
      colorize({ all: true }),
      timestamp({ format: "YYYY-MM-DD HH:mm:ss.SSS" }),
      errors({ stack: true }),
      consoleFormat
    ),
  }),
];

try {
  if (fs.existsSync(LOGS_DIR)) {
    transports.push(
      // Errors only log
      new winston.transports.File({
        filename: path.join(LOGS_DIR, "error.log"),
        level: "error",
        maxsize: 10 * 1024 * 1024, // 10MB rotation
        maxFiles: 5,
        format: combine(timestamp(), errors({ stack: true }), json()),
      }),
      // Dedicated all endpoints audit trail
      new winston.transports.File({
        filename: path.join(LOGS_DIR, "endpoints.log"),
        level: "http",
        maxsize: 20 * 1024 * 1024, // 20MB rotation
        maxFiles: 7,
        format: combine(timestamp(), errors({ stack: true }), json()),
      }),
      // All combined logs
      new winston.transports.File({
        filename: path.join(LOGS_DIR, "combined.log"),
        maxsize: 20 * 1024 * 1024,
        maxFiles: 7,
        format: combine(timestamp(), errors({ stack: true }), json()),
      })
    );
  }
} catch (err) {
  console.warn("[Winston Init] File transports disabled:", err);
}

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === "production" ? "info" : "debug"),
  format: combine(
    timestamp({ format: "YYYY-MM-DD HH:mm:ss.SSS" }),
    errors({ stack: true })
  ),
  defaultMeta: { service: "cafeos-api" },
  transports,
  exitOnError: false,
});

export default logger;
