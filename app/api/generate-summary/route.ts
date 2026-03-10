import { NextRequest } from "next/server";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { cityData, sentimentData, userQuery } = body;

    // Token Diet: Keep the payload light to prevent 429 quota errors
    const lightweightCityData = cityData 
      ? cityData.slice(0, 15).map((record: any) => record.properties || record) 
      : [];

    const prompt = `
      Act as a helpful civic assistant for the City of Montgomery. 
      You have two sources of data to analyze:
      
      1. Official 911 Dispatch Data: ${JSON.stringify(lightweightCityData)}
      2. Community Sentiment Data (Social Media/Forums): ${JSON.stringify(sentimentData)}
      
      User Query: "${userQuery}"

      Write a highly structured daily city update. 
      
      RULES FOR FORMATTING:
      - Use markdown headers (###) for sections.
      - Use **bold text** to highlight specific numbers, metrics, or important locations.
      - Create a bulleted list for the "Most Common Incident Types".
      - Create a separate section called "Community Pulse" that cross-references the official data with the sentiment data.
      - ALWAYS use a double line break (two empty lines) between every paragraph and section.
      - Keep it concise, professional, and easy to read.
    `;

    const responseStream = await ai.models.generateContentStream({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    const stream = new ReadableStream({
      async start(controller) {
        for await (const chunk of responseStream) {
          if (chunk.text) {
            controller.enqueue(new TextEncoder().encode(chunk.text));
          }
        }
        controller.close();
      },
    });

    return new Response(stream, {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });

  } catch (error: any) {
    console.error("Summary API Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}