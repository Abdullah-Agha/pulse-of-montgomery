// Simulating a payload sent from the Bright Data Crawl API
const scrapeData = {
    source: "Montgomery Community Board",
    timestamp: new Date().toISOString(),
    incidents: [
      { type: "Traffic", comment: "Massive backup on I-85 South near the downtown exit. Avoid!", sentiment: "Frustrated" },
      { type: "Infrastructure", comment: "The streetlight on Dexter Ave has been out for three days.", sentiment: "Concerned" }
    ]
  };
  
  async function fireWebhook() {
    try {
      const response = await fetch("http://localhost:3000/api/brightdata-webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // This must match the exact token in your .env.local file
          "x-brightdata-token": "super_secret_hackathon_token_123" 
        },
        body: JSON.stringify(scrapeData)
      });
  
      const result = await response.json();
      console.log("Webhook Response:", result);
    } catch (err) {
      console.error("Failed to hit webhook:", err);
    }
  }
  
  fireWebhook();