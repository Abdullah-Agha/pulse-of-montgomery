import { NextResponse } from "next/server";

function parseAllowedHosts(): Set<string> {
  const raw = process.env.CITY_DATA_ALLOWED_HOSTS ?? "";
  return new Set(
    raw
      .split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
  );
}

function isHostAllowed(url: URL): boolean {
  const allowed = parseAllowedHosts();
  if (allowed.size === 0) return true; // default: allow (set CITY_DATA_ALLOWED_HOSTS to lock down)
  return allowed.has(url.host.toLowerCase());
}

/**
 * GET /api/sync-city-data
 *
 * - Uses an ArcGIS Hub / FeatureServer endpoint that returns GeoJSON.
 * - Enforces:
 *   - resultRecordCount=500
 *   - outFields=*
 *   - where=1=1
 * - Optionally accepts:
 *   - ?url=<https://...> (overrides CITY_DATA_ENDPOINT)
 */
export async function GET(req: Request) {
  console.log("ENV CHECK:", process.env.CITY_DATA_ENDPOINT, process.env.CITY_DATA_ALLOWED_HOSTS);
  try {
    const { searchParams } = new URL(req.url);
    const urlParam = searchParams.get("url") ?? undefined;

    const base = urlParam ?? process.env.CITY_DATA_ENDPOINT;
    if (!base) {
      return NextResponse.json(
        { error: "Missing CITY_DATA_ENDPOINT (or provide ?url=...)." },
        { status: 400 },
      );
    }

    const endpoint = new URL(base);
    if (!isHostAllowed(endpoint)) {
      return NextResponse.json(
        { error: "Host not allowed for city data endpoint." },
        { status: 400 },
      );
    }

    // ArcGIS FeatureServer-style query params
    endpoint.searchParams.set("resultRecordCount", "500");
    endpoint.searchParams.set("outFields", "*");
    endpoint.searchParams.set("where", "1=1");

    const res = await fetch(endpoint.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return NextResponse.json(
        {
          error: "Failed to fetch city data.",
          status: res.status,
          statusText: res.statusText,
          body: text.slice(0, 2000),
        },
        { status: 502 },
      );
    }

    const payload = (await res.json()) as unknown;
    if (
      !payload ||
      typeof payload !== "object" ||
      !("features" in payload) ||
      !Array.isArray((payload as { features?: unknown }).features)
    ) {
      return NextResponse.json(
        {
          error: "Unexpected response shape (expected GeoJSON FeatureCollection).",
        },
        { status: 502 },
      );
    }

    const features = (payload as { features: unknown[] }).features;
    return NextResponse.json(features, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

