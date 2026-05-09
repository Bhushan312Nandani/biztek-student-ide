import { GoogleGenAI, Type } from "@google/genai";
import { Question } from "../types";

// Initialize the client
const getAiClient = () => {
  // The API key must be obtained exclusively from the environment variable process.env.API_KEY
  // Assume this variable is pre-configured, valid, and accessible.
  return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

export const generateCompetitionQuestion = async (topic: string, difficulty: string): Promise<Question | null> => {
  try {
    const ai = getAiClient();
    
    // Construct a specific prompt for competitive programming
    const prompt = `Create a competitive programming question about "${topic}" with ${difficulty} difficulty.
    
    The response MUST be a valid JSON object matching this schema:
    {
        "title": "Problem Title",
        "description": "Full problem description...",
        "inputFormat": "Description of input...",
        "outputFormat": "Description of output...",
        "sampleInput": "Example input...",
        "sampleOutput": "Example output..."
    }
    `;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            inputFormat: { type: Type.STRING },
            outputFormat: { type: Type.STRING },
            sampleInput: { type: Type.STRING },
            sampleOutput: { type: Type.STRING }
          },
          required: ["title", "description", "inputFormat", "outputFormat", "sampleInput", "sampleOutput"]
        }
      }
    });

    if (response.text) {
        const data = JSON.parse(response.text);
        return {
            id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
            ...data
        };
    }
    return null;

  } catch (error) {
    console.error("Gemini generation error:", error);
    return null;
  }
};