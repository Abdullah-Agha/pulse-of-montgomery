import { NextRequest } from "next/server";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const { message, history, hybridData } = await req.json();

    // Remove the AI's first greeting from memory
    const cleanHistory = history.slice(1).map((msg: any) => ({
      role: msg.role === "user" ? "user" : "model",
      parts: [{ text: msg.content || "" }],
    }));

    // Extract just the text from the live safety data so it doesn't crash the API
    const lightweightSafetyData = hybridData?.safety 
      ? hybridData.safety.map((record: any) => record.properties || record) 
      : [];

    const finalContents = [
      ...cleanHistory,
      { role: "user", parts: [{ text: message }] }
    ];

    const responseStream = await ai.models.generateContentStream({
      model: "gemini-2.5-flash",
      contents: finalContents,
      config: {
        systemInstruction: `
          You are the Montgomery Pulse Civic AI. You have access to a 4-Sector Database.
          
          DATABASE:
          - Sector 1 (Planning): ${JSON.stringify(hybridData?.planning)}
          - Sector 2 (Workforce): ${JSON.stringify(hybridData?.workforce)}
          - Sector 3 (Infrastructure): ${JSON.stringify(hybridData?.infrastructure)}
          - Sector 4 (Public Safety): ${JSON.stringify(lightweightSafetyData)}
          
          YOUR MISSION:
          Answer citizen questions using the data above. If someone asks about "452 Dexter Ave", look at the Planning data.
          
          TONE: Empathetic, local, and professional. Use Markdown formatting.
        `,
      }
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

    return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8" } });

  } catch (error: any) {
    console.error("Backend Error:", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
}