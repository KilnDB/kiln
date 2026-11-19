import { sql } from "../db";

export const TOS_VERSION = "2026-11-11";

export class TosRequiredError extends Error {
  constructor() {
    super("Terms not accepted");
  }
}

export const tosResponse = () =>
  Response.json(
    {
      error: "Accept the terms and conditions in the dashboard to continue",
      tos_accepted: false,
    },
    { status: 403 },
  );

const accepted = new Set<string>();

export const markAccepted = (userId: string) => accepted.add(String(userId));

export async function hasAcceptedTerms(userId: string): Promise<boolean> {
  if (accepted.has(String(userId))) return true;

  const [row] =
    await sql`SELECT 1 AS ok FROM users WHERE id = ${userId} AND tos_version = ${TOS_VERSION}`;
  if (row) accepted.add(String(userId));
  return !!row;
}
