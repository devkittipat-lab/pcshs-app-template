import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

export function createDb(connection_string: string) {
  return drizzle(connection_string, { schema });
}
export type Db = ReturnType<typeof createDb>;
export * from "./schema";