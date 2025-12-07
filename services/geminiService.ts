import { GoogleGenAI } from "@google/genai";
import { MidiData } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeMidiStructure = async (midiData: MidiData): Promise<any> => {
  // Create a lightweight summary to avoid token limits with large MIDI files
  const summary = {
    name: midiData.header.name,
    duration: midiData.duration.toFixed(2),
    bpm: midiData.header.tempos[0]?.bpm || 120,
    trackCount: midiData.tracks.length,
    instruments: midiData.tracks.map(t => t.instrument.name || 'Unknown').slice(0, 5),
    totalNotes: midiData.tracks.reduce((acc, t) => acc + t.notes.length, 0)
  };

  const prompt = `
    Analyze this MIDI file metadata. Act as a music theorist and visual artist.
    
    Metadata:
    ${JSON.stringify(summary, null, 2)}
    
    1. Identify the likely genre and mood.
    2. Generate a color palette (3 hex codes) that matches the "vibe" of the song (e.g., energetic=neon, sad=blue/grey).
    3. Write a short "Technical Readout" describing the complexity (e.g., "High density polyphony detected").

    RETURN JSON ONLY. NO MARKDOWN. NO CODE BLOCKS.
    Target JSON Format:
    {
      "palette": ["#hex1", "#hex2", "#hex3"],
      "mood": "Short artistic description",
      "technicalSummary": "Short technical assessment"
    }
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      // Removed responseSchema configuration to improve stability with the proxy
    });

    if (response.text) {
      let cleanText = response.text.trim();
      // Remove potential markdown formatting if the model adds it despite instructions
      if (cleanText.startsWith('```json')) {
        cleanText = cleanText.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      } else if (cleanText.startsWith('```')) {
        cleanText = cleanText.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }
      
      return JSON.parse(cleanText);
    }
    throw new Error("No response text");
  } catch (error) {
    console.error("Gemini analysis failed:", error);
    // Fallback if AI fails
    return {
      palette: ["#00FF41", "#008F11", "#0D0208"],
      mood: "ANALYSIS FAILED - DEFAULTING TO MATRIX MODE",
      technicalSummary: "AI CONNECTION INTERRUPTED"
    };
  }
};