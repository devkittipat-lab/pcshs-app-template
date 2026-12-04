import { createDb, type Db } from "@pcshs/db";
import { env } from "../config/env";

export const db = createDb(env.DATABASE_URL);

/** ใช้ได้ทั้ง db ปกติและ tx ภายใน db.transaction() */
export type Executor = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];