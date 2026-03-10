"use client";

import { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // --- OPTION A: 1 REAL API, 3 MOCKED SECTORS ---
  const [hybridData, setHybridData] = useState<{
    planning: any[];
    workforce: any[];
    infrastructure: any[];
    safety: any[];
  } | null>(null);
  const [isFetchingData, setIsFetchingData] = useState(true);

  const [messages, setMessages] = useState([
    { 
      role: 'assistant', 
      content: "Hello! I'm your Montgomery Pulse assistant. I can help you investigate planning permits, check infrastructure, or report issues in your neighborhood. What can I help you with?" 
    }
  ]);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    const fetchOptionA = async () => {
      try {
        // 1. The Real Data (Live 911 Calls from your existing endpoint)
        const safetyRes = await fetch("/api/sync-city-data");
        const safetyRaw = await safetyRes.ok ? await safetyRes.json() : [];
        const liveSafetyData = safetyRaw.features ? safetyRaw.features.slice(0, 10) : [];

        // 2. The Mocked Data (Concept Proof for Judges)
        const planningData = [
          { address: "452 Dexter Ave", status: "Approved", initiative: "Adaptive Reuse", grant_eligible: true }
        ];
        const workforceData = [
          { zone: "Downtown/Dexter", trending_business: "Community Coffee Shops", growth_rate: "+14%" }
        ];
        const infrastructureData = [
          { project: "Blight-to-Bright", location: "Dexter Ave Block 400", action: "Streetlight Upgrade", date: "Next Tuesday" }
        ];

        setHybridData({
          planning: planningData,
          workforce: workforceData,
          infrastructure: infrastructureData,
          safety: liveSafetyData
        });
      } catch (err) {
        console.error("Failed to sync datasets:", err);
      } finally {
        setIsFetchingData(false);
      }
    };
    fetchOptionA();
  }, []);

  const handleSendMessage = async (e?: React.FormEvent, overrideInput?: string) => {
    if (e) e.preventDefault();
    const messageToSend = overrideInput || input;
    if (!messageToSend.trim() || loading) return;

    const userMessage = { role: 'user', content: messageToSend };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          message: messageToSend,
          history: messages,
          hybridData: hybridData 
        }),
      });

      if (!response.ok || !response.body) throw new Error("Connection failed.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      
      setMessages((prev) => [...prev, { role: 'assistant', content: "" }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunkText = decoder.decode(value);
        
        setMessages((prev) => {
          const newMessages = [...prev];
          newMessages[newMessages.length - 1].content += chunkText;
          return newMessages;
        });
      }
    } catch (err) {
      setError("Server connection lost. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-zinc-50 flex flex-col items-center py-8 px-4 sm:px-6 print:bg-white print:py-0">
      <div className="max-w-4xl w-full flex flex-col h-[85vh]">
        
        {/* Header */}
        <div className="text-center mb-6 print:hidden">
          <h1 className="text-3xl font-extrabold text-blue-900 tracking-tight">Pulse of Montgomery</h1>
          <p className="text-gray-500">Real-Time Civic Intelligence & Reporting</p>
        </div>

        {/* Chat Interface Container */}
        <div className="flex-1 bg-white shadow-xl rounded-2xl overflow-hidden border border-gray-100 flex flex-col relative mb-6">
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-2xl px-5 py-3 ${
                  msg.role === 'user' 
                    ? 'bg-blue-600 text-white shadow-md' 
                    : 'bg-gray-100 text-gray-800 border border-gray-200 shadow-sm'
                }`}>
                  <div className={`prose prose-sm max-w-none ${msg.role === 'user' ? 'prose-invert' : 'prose-blue'}`}>
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  </div>
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start animate-pulse">
                <div className="bg-gray-100 rounded-2xl px-5 py-3 text-gray-400 text-sm">Assistant is thinking...</div>
              </div>
            )}
          </div>

          {/* Controls Area */}
          <div className="p-4 bg-gray-50 border-t border-gray-100 space-y-4 print:hidden">
            <div className="flex flex-wrap gap-2">
              <button 
                onClick={() => handleSendMessage(undefined, "I want to report a broken sidewalk.")}
                className="text-xs font-semibold bg-red-50 border border-red-100 text-red-600 px-3 py-1.5 rounded-full hover:bg-red-100 transition-all shadow-sm"
              >
                🚩 Report Issue
              </button>
              <button 
                onClick={() => window.print()}
                className="text-xs font-semibold bg-blue-50 border border-blue-100 text-blue-600 px-3 py-1.5 rounded-full hover:bg-blue-100 transition-all shadow-sm ml-auto"
              >
                🖨️ Save Transcript (PDF)
              </button>
            </div>

            <form onSubmit={handleSendMessage} className="flex space-x-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={isFetchingData ? "Connecting to city servers..." : "Ask a question..."}
                disabled={loading || isFetchingData}
                className="flex-1 bg-white border border-gray-300 text-gray-900 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-inner"
              />
              <button
                type="submit"
                disabled={loading || isFetchingData}
                className="bg-blue-600 hover:bg-blue-700 text-white p-3 rounded-xl shadow-lg transition-all disabled:bg-gray-400"
              >
                <svg className="w-6 h-6 rotate-90" fill="currentColor" viewBox="0 0 20 20"><path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" /></svg>
              </button>
            </form>
          </div>
        </div>
        {error && <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-lg text-sm text-center">{error}</div>}

        {/* --- LIVE RAW DATA TABLE --- */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden print:hidden mb-10">
          <div className="px-6 py-4 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
            <h3 className="text-lg font-bold text-gray-800">Live API Feed: Public Safety</h3>
            <span className="text-xs font-semibold bg-green-100 text-green-700 px-2 py-1 rounded-full animate-pulse">Live API Connected</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left text-gray-500">
              <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                <tr>
                  <th className="px-6 py-3">Incident Type</th>
                  <th className="px-6 py-3">Address</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {hybridData?.safety?.map((record, idx) => (
                  <tr key={idx} className="border-b hover:bg-gray-50">
                    <td className="px-6 py-4 font-medium text-gray-900">{record.properties?.type || record.type || "Dispatch"}</td>
                    <td className="px-6 py-4">{record.properties?.address || record.address || "Location Hidden"}</td>
                    <td className="px-6 py-4 text-gray-400">Logged</td>
                  </tr>
                ))}
                {isFetchingData && <tr><td colSpan={3} className="px-6 py-4 text-center">Loading city data...</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </main>
  );
}