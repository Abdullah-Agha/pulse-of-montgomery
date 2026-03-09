import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

type GenerateSummaryRequestBody = {
  cityData: unknown;
  userQuery: unknown;
};

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured on the server." },
        { status: 500 },
      );
    }

    const body = (await req.json()) as GenerateSummaryRequestBody;
    const { cityData, userQuery } = body ?? {};

    if (!Array.isArray(cityData)) {
      return NextResponse.json(
        { error: "`cityData` must be an array of JSON records." },
        { status: 400 },
      );
    }

    if (typeof userQuery !== "string" || userQuery.trim().length === 0) {
      return NextResponse.json(
        { error: "`userQuery` must be a non-empty string." },
        { status: 400 },
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
You are a helpful, non-partisan civic assistant for the City of Montgomery, Alabama.

You are given:
- A set of structured city data records (for example, crime incidents, business licenses, or emergency calls).
- A natural-language question from a resident about what is happening in their city.

Your goals:
- Analyze the provided data only (do not invent facts beyond it).
- Answer in a clear, citizen-friendly, and concise way (1–3 short paragraphs).
- Use plain language and avoid jargon.
- If the data is limited or noisy, say so briefly and then share the best insights you can.

Resident question:
${userQuery}

City data (JSON array):
${JSON.stringify(cityData, null, 2)}

Now provide a concise, easy-to-understand summary for a resident of Montgomery. Do not repeat the raw JSON. Focus on key patterns, trends, and what a citizen might care about.
`.trim();

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    const text = response.response.text();

    return NextResponse.json(
      {
        summary: text,
      },
      { status: 200 },
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "An unexpected error occurred.";

    console.error("[generate-summary] Error:", err);

    return NextResponse.json(
      {
        error: "Failed to generate summary.",
        message,
      },
      { status: 500 },
    );
  }
}

