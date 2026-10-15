import { json } from "@sveltejs/kit";
import { toOpenApi } from "../../../lib/docs/spec";

export const prerender = true;

export function GET() {
    return json(toOpenApi());
}