import { NextResponse } from "next/server";

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

/**
 * POST /api/brightdata-webhook
 *
 * Receives webhook payloads from Bright Data Crawl API.
 * If BRIGHTDATA_WEBHOOK_TOKEN is set, requires header:
 *   x-brightdata-token: <token>
 */
export async function POST(req: Request) {
  try {
    const expectedToken = process.env.BRIGHTDATA_WEBHOOK_TOKEN;
    if (expectedToken) {
      const got = req.headers.get("x-brightdata-token");
      if (!got || got !== expectedToken) return unauthorized();
    }

    const contentType = req.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("application/json")) {
      return NextResponse.json(
        { error: "Expected application/json content-type." },
        { status: 415 },
      );
    }

    const payload = (await req.json()) as unknown;
    console.log("[brightdata-webhook] payload:", payload);

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

