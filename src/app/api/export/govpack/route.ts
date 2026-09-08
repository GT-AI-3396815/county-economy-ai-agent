import { NextRequest } from "next/server";
import { govpackExport } from "@/lib/exports";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) { return govpackExport(req); }
