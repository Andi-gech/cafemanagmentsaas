import { MongoClient, Db, MongoClientOptions } from "mongodb";

const uri = process.env.MONGODB_URI as string;

if (!uri) {
  throw new Error("Please add your MongoDB URI to .env.local");
}

const MONGO_OPTIONS: MongoClientOptions = {
  // Fail fast rather than hanging for 30s - client will retry on next request
  serverSelectionTimeoutMS: 10_000,
  connectTimeoutMS: 10_000,
  socketTimeoutMS: 30_000,
  // Auto-retry transient network errors
  retryWrites: true,
  retryReads: true,
  // Connection pool
  maxPoolSize: 10,
  minPoolSize: 1,
};

let client: MongoClient;
let clientPromise: Promise<MongoClient>;

declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined;
  // eslint-disable-next-line no-var
  var _mongoClient: MongoClient | undefined;
}

function createClient(): { client: MongoClient; promise: Promise<MongoClient> } {
  const c = new MongoClient(uri, MONGO_OPTIONS);
  const p = c.connect().catch((err) => {
    // Reset cached connection so next request gets a fresh attempt
    if (process.env.NODE_ENV === "development") {
      global._mongoClient = undefined;
      global._mongoClientPromise = undefined;
    }
    throw err;
  });
  return { client: c, promise: p };
}

if (process.env.NODE_ENV === "development") {
  if (!global._mongoClientPromise || !global._mongoClient) {
    const { client: c, promise: p } = createClient();
    global._mongoClient = c;
    global._mongoClientPromise = p;
  }
  client = global._mongoClient;
  clientPromise = global._mongoClientPromise;
} else {
  const { client: c, promise: p } = createClient();
  client = c;
  clientPromise = p;
}

export { client };

export async function getDb(): Promise<Db> {
  const c = await clientPromise;
  return c.db();
}

export default clientPromise;

