import dotenv from "dotenv";
import { Db, MongoClient } from "mongodb";

// Load the existing project-root .env without printing any values.
dotenv.config();

let client: MongoClient | undefined;
let database: Db | undefined;

export async function connectToMongo(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  const databaseName = process.env.MONGODB_DATABASE;

  if (!uri || !databaseName) {
    throw new Error("MONGODB_URI and MONGODB_DATABASE must be set in the .env file.");
  }

  const nextClient = new MongoClient(uri, { serverSelectionTimeoutMS: 5_000 });
  try {
    await nextClient.connect();
    const nextDatabase = nextClient.db(databaseName);
    await nextDatabase.command({ ping: 1 });

    client = nextClient;
    database = nextDatabase;
    return nextDatabase;
  } catch {
    await nextClient.close().catch(() => undefined);
    throw new Error("Could not connect to the configured MongoDB server.");
  }
}

export function getMongoDatabase(): Db {
  if (!database) {
    throw new Error("MongoDB has not been connected.");
  }
  return database;
}

export async function closeMongoConnection(): Promise<void> {
  const currentClient = client;
  client = undefined;
  database = undefined;
  if (currentClient) {
    await currentClient.close();
  }
}
