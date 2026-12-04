import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import type { ErrorCode, ValidationDetail } from "@pcshs/shared";
import { HttpError } from "../lib/http-error";
import { sendError } from "../lib/respond";

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  let code: ErrorCode = "internal_error";
  let detail: string | undefined;
  let errors: ValidationDetail[] | undefined;

  if (err instanceof HttpError) {
    code = err.code;
    detail = err.detail;
  } else if (err instanceof z.ZodError) {
    code = "validation_error";
    errors = err.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
  } else if (err instanceof SyntaxError && "body" in err) {
    code = "invalid_json"; // express.json() อ่าน body ไม่ได้
  } else {
    console.error(err);
  }

  sendError(res, code, { detail, errors });
}
