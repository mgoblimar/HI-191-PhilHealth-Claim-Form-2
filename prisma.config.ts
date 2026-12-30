import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Migrations need a direct connection, not the transaction pooler.
  // Read without env() so `prisma generate` works before credentials exist.
  datasource: { url: process.env.DIRECT_URL ?? "" },
});
