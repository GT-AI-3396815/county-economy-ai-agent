import { NextRequest } from "next/server";
import { reconciliationExport } from "@/lib/exports";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) { return reconciliationExport(req); }
