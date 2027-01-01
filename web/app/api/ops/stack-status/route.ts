import { NextResponse } from "next/server";
import { probePublicStackStatus } from "@/lib/ops/stack-status";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await probePublicStackStatus();
  return NextResponse.json(status, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}