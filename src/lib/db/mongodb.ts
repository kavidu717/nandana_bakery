import mongoose from "mongoose";

type CachedMongoose = {
  connection: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

declare global {
  // Reuse the connection while Next.js reloads server modules in development.
  var __nandanaMongoose: CachedMongoose | undefined;
}

const cached = (globalThis.__nandanaMongoose ??= {
  connection: null,
  promise: null,
});

/** Connect to Atlas only when a server-side caller explicitly invokes this. */
export async function connectToDatabase(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI is not configured.");
  }

  if (!uri.startsWith("mongodb+srv://")) {
    throw new Error("MONGODB_URI must be a MongoDB Atlas SRV connection string.");
  }

  let hostname: string;
  try {
    hostname = new URL(uri).hostname.toLowerCase();
  } catch {
    throw new Error("MONGODB_URI must be a valid MongoDB Atlas connection string.");
  }

  if (!hostname.endsWith(".mongodb.net")) {
    throw new Error("MONGODB_URI must point to a MongoDB Atlas .mongodb.net host.");
  }

  if (cached.connection) return cached.connection;

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(uri, {
        dbName: "nandana_bakery",
        serverSelectionTimeoutMS: 10_000,
      })
      .then(() => mongoose)
      .catch(() => {
        cached.promise = null;
        throw new Error(
          "Could not connect to MongoDB Atlas. Check the URI and Atlas network access settings.",
        );
      });
  }

  try {
    cached.connection = await cached.promise;
    return cached.connection;
  } catch (error) {
    cached.promise = null;
    throw error;
  }
}
