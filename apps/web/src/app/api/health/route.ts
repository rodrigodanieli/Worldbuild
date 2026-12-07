import { NextResponse } from "next/server";
import { prisma } from "@worldbuild/database";
import { getSystemSetupState } from "@/lib/setup";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRawUnsafe("SELECT 1");
    const setupState = await getSystemSetupState();

    return NextResponse.json({
      status: "ok",
      database: "connected",
      provider: "mysql",
      setupCompleted: !setupState.needsSetup,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Healthcheck falhou:", error);
    return NextResponse.json(
      {
        status: "degraded",
        database: "unreachable",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
