import { countiesExport } from "@/lib/exports";
export const dynamic = "force-dynamic";
export async function GET() { return countiesExport(); }
