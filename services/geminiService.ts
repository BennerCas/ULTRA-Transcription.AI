import { GoogleGenAI } from "@google/genai";
import { AnalysisType } from '../types';

// Centralized function to get the GoogleGenAI instance and check for API key
const getGoogleAI = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API_KEY environment variable not set. Please set it in your environment.");
  }
  return new GoogleGenAI({ apiKey });
};

const fileToGenerativePart = async (file: File) => {
  const base64EncodedDataPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.readAsDataURL(file);
  });
  const base64EncodedData = await base64EncodedDataPromise;
  return {
    inlineData: {
      data: base64EncodedData,
      mimeType: file.type,
    },
  };
};

export const transcribeAudio = async (file: File): Promise<string> => {
  if (!file) {
    throw new Error('No audio file provided for transcription.');
  }

  try {
    const ai = getGoogleAI();
    const audioPart = await fileToGenerativePart(file);
    const textPart = { text: "Transcribe este archivo de audio. Proporciona únicamente el texto transcrito." };
    
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: { parts: [audioPart, textPart] }
    });
    
    return response.text.trim();
  } catch (error) {
    console.error('Gemini API transcription error:', error);
    if (error instanceof Error && error.message.includes('API_KEY')) {
        throw error;
    }
    throw new Error('Failed to transcribe audio. Please check the API key and file format.');
  }
};

export const editText = async (text: string, prompt: string): Promise<string> => {
  if (!text || !prompt) {
    throw new Error('Original text and an editing prompt are required.');
  }
  
  const fullPrompt = `
    Aplica la siguiente edición al texto proporcionado.
    Responde únicamente con el texto completo y modificado, sin añadir comentarios, explicaciones ni formato markdown.

    SOLICITUD DE EDICIÓN: "${prompt}"

    TEXTO ORIGINAL:
    ---
    ${text}
    ---
  `;

  try {
    const ai = getGoogleAI();
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: fullPrompt
    });
    return response.text.trim();
  } catch (error) {
    console.error('Gemini API editing error:', error);
    if (error instanceof Error && error.message.includes('API_KEY')) {
        throw error;
    }
    throw new Error('Failed to edit text. The API may be unavailable.');
  }
};

export const analyzeText = async (text: string, type: AnalysisType): Promise<string> => {
    if (!text) {
        throw new Error('No text provided for analysis.');
    }

    const instruction = "Importante: Responde exclusivamente en español y entrega el resultado como texto plano, sin ningún tipo de formato markdown (sin asteriscos, guiones, numerales, etc.).";

    let prompt = '';
    switch (type) {
        case AnalysisType.Summary:
            prompt = `Resume el siguiente texto de manera concisa y clara. ${instruction}

            Texto a resumir:
            ---
            ${text}
            ---
            `;
            break;
        case AnalysisType.Sentiment:
            prompt = `Analiza el sentimiento del siguiente texto. 
            Describe el sentimiento general (ej. Positivo, Negativo, Neutral, Mixto) e identifica los tonos emocionales clave presentes. Proporciona una breve explicación para tu análisis. ${instruction}

            Texto a analizar:
            ---
            ${text}
            ---
            `;
            break;
        case AnalysisType.Intent:
            prompt = `Identifica las intenciones o metas principales de los hablantes en el siguiente texto. 
            Enumera cada intención distinta y proporciona una breve descripción. ${instruction}

            Texto a analizar:
            ---
            ${text}
            ---
            `;
            break;
        case AnalysisType.Topics:
            prompt = `Detecta y enumera los temas principales discutidos en el siguiente texto. 
            Para cada tema, proporciona una etiqueta descriptiva corta. ${instruction}

            Texto a analizar:
            ---
            ${text}
            ---
            `;
            break;
        default:
            throw new Error('Unknown analysis type.');
    }

    try {
        const ai = getGoogleAI();
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt
        });
        return response.text.trim();
    } catch (error) {
        console.error(`Gemini API ${type} error:`, error);
        if (error instanceof Error && error.message.includes('API_KEY')) {
            throw error;
        }
        throw new Error(`Failed to perform ${type}.`);
    }
};

export const translateText = async (text: string, targetLanguage: string): Promise<string> => {
  if (!text) {
    throw new Error('No text provided for translation.');
  }
  if (!targetLanguage) {
    throw new Error('No target language selected.');
  }
  
  const fullPrompt = `
    Translate the following text into ${targetLanguage}.
    Provide ONLY the translated text, without any additional comments, explanations, or markdown formatting.

    TEXT TO TRANSLATE:
    ---
    ${text}
    ---
  `;

  try {
    const ai = getGoogleAI();
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: fullPrompt
    });
    return response.text.trim();
  } catch (error) {
    console.error(`Gemini API translation error:`, error);
    if (error instanceof Error && error.message.includes('API_KEY')) {
        throw error;
    }
    throw new Error(`Failed to translate text to ${targetLanguage}.`);
  }
};