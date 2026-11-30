import { defineConfig } from "drizzle-kit";

const url = process.env.DIRECT_URL;

if (!url) {
  throw new Error("DIRECT_URL is required for Drizzle migrations");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./db/schema.ts",
  dbCredentials: { url },
});
