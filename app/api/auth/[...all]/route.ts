import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";
import { withApiLogging } from "@/lib/api-logger";

const handler = toNextJsHandler(auth);
export const GET = withApiLogging(handler.GET, { module: "AUTH" });
export const POST = withApiLogging(handler.POST, { module: "AUTH" });

