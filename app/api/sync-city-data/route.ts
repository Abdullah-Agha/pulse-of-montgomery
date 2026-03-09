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
 * - Uses a generic Socrata/Open Data REST endpoint (JSON array response).
 * - Enforces $limit=500 (latest 500 records).
 * - Optionally accepts:
 *   - ?url=<https://...> (overrides CITY_DATA_ENDPOINT)
 *   - ?orderBy=<fieldName> (adds $order=<fieldName> DESC)
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const urlParam = searchParams.get("url") ?? undefined;
    const orderBy = searchParams.get("orderBy") ?? undefined;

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

    // Socrata-style query params; safe even if endpoint is non-Socrata (extra params ignored by many APIs).
    endpoint.searchParams.set("$limit", "500");
    if (orderBy) endpoint.searchParams.set("$order", `${orderBy} DESC`);

    const res = await fetch(endpoint.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...(process.env.SOCRATA_APP_TOKEN
          ? { "X-App-Token": process.env.SOCRATA_APP_TOKEN }
          : {}),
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
    return NextResponse.json(payload, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

