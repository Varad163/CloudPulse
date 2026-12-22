import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
export class Fault extends Error {
  constructor(
    public code: number,
    message: string,
  ) {
    super(message);
  }
}
export const errors: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof ZodError) {
    res
      .status(400)
      .json({
        error: err.issues
          .map((i) => i.path.join(".") + " " + i.message)
          .join(", "),
      });
    return;
  }
  if (err instanceof Fault) {
    res.status(err.code).json({ error: err.message });
    return;
  }
  if (err.status === 400 || err.status === 413) {
    res.status(err.status).json({ error: "Invalid request body" });
    return;
  }
  console.error("Request failed", err.name);
  res.status(500).json({ error: "Internal server error" });
};
