// FIX: Add Modality for image editing functionality.
import { GoogleGenAI, Chat, GenerateContentResponse, Type, Modality } from "@google/genai";
import type { ProfitabilityResult, GroundingSource, AuctionAnalysisResult, UserSettings } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const fileToGenerativePart = async (file: File) => {
  const base64EncodedDataPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.readAsDataURL(file);
  });
  return {
    inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
  };
};

export const refineSearchQuery = async (keywords: string, location: string): Promise<string[]> => {
  try {
    const prompt = `Vous êtes un expert en optimisation de requêtes de recherche pour une base de données de lots d'enchères.
      À partir des mots-clés de l'utilisateur ("${keywords}") et de la localisation ("${location || 'non spécifiée'}"), générez une liste de termes de recherche pertinents et élargis.
      Incluez des synonymes, des variations et les termes les plus importants.
      
      Par exemple, si l'utilisateur cherche "Commode Louis XV Paris", vous pourriez suggérer ["commode", "style Louis XV", "marqueterie", "bronze", "parisienne"].
      Si l'utilisateur cherche "MacBook Pro", vous pourriez suggérer ["macbook pro", "apple laptop", "portable apple"].

      Répondez UNIQUEMENT avec un objet JSON qui respecte le schéma suivant.
      `;
      
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            search_terms: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Une liste de mots-clés de recherche pertinents et étendus."
            },
          },
          required: ["search_terms"],
        },
      },
    });

    let result;
    try {
        result = JSON.parse(response.text);
    } catch (e) {
        console.error("Failed to parse JSON from Gemini for search refinement:", response.text);
        throw new Error("L'IA a retourné une réponse dans un format inattendu. Les mots-clés originaux seront utilisés.");
    }

    const originalKeywords = keywords.toLowerCase().split(' ').filter(kw => kw);
    
    const combinedKeywords = [...new Set([...originalKeywords, ...(result.search_terms || [])])];
    
    return combinedKeywords.length > 0 ? combinedKeywords : originalKeywords;

  } catch (error) {
    console.error("Erreur lors de l'affinage de la recherche:", error);
    if (error instanceof Error && error.message.includes("format inattendu")) {
        throw error;
    }
    return keywords.toLowerCase().split(' ').filter(kw => kw);
  }
};

export const analyzeAuctionItem = async (url: string, userSettings: UserSettings): Promise<AuctionAnalysisResult> => {
    try {
        const marginCoefficient = (100 - userSettings.desired_margin) / 100;
        const feesCoefficient = 1 + (userSettings.auction_fees / 100);

        const prompt = `En tant qu'expert en évaluation pour les enchères, analysez l'objet présenté à l'URL suivante : ${url}. 
    Votre objectif est de fournir un rapport complet pour aider un acheteur à prendre une décision éclairée.

    Répondez au format JSON en respectant le schéma fourni, avec les clés suivantes : "itemSummary", "newPriceInfo", "comparableSales", "estimatedResalePrice", "recommendedMaxBid", "reasoning".

    - itemSummary: Décrivez brièvement l'objet.
    - newPriceInfo: Recherchez le prix neuf estimé.
    - comparableSales: Listez au moins 3 ventes récentes comparables (occasion).
    - estimatedResalePrice: Donnez une estimation réaliste du prix de revente sous forme de nombre en euros (€).
    - recommendedMaxBid: Calculez une enchère maximale recommandée sous forme de nombre en euros (€) en utilisant la formule stricte suivante : (Prix de revente estimé * ${marginCoefficient.toFixed(2)}) / ${feesCoefficient.toFixed(2)}. Arrondissez le résultat à l'entier le plus proche.
    - reasoning: Justifiez en détail votre enchère maximale recommandée, en expliquant le calcul basé sur le prix de revente et les paramètres de l'utilisateur (marge de ${userSettings.desired_margin}%, frais de ${userSettings.auction_fees}%).
`;

        const response: GenerateContentResponse = await ai.models.generateContent({
            model: "gemini-2.5-pro",
            contents: [{ parts: [{ text: prompt }] }],
            config: {
                tools: [{ googleSearch: {} }],
            },
        });

        const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks?.filter(c => c.web) as GroundingSource[] || [];
        
        let resultData;
        try {
            resultData = JSON.parse(response.text);
        } catch (e) {
            console.error("Failed to parse JSON from Gemini for auction item analysis:", response.text);
            throw new Error("L'IA a retourné une réponse dans un format inattendu. Veuillez réessayer.");
        }


        return {
            ...resultData,
            sources,
        };

    } catch (error) {
        console.error("Error in analyzeAuctionItem:", error);
        throw new Error("Une erreur est survenue lors de l'analyse du lot.");
    }
};


export const analyzeProfitability = async (
  image: File,
  description: string,
  shippingCost: number,
  desiredMargin: number
): Promise<ProfitabilityResult> => {
  try {
    const imagePart = await fileToGenerativePart(image);
    const coefficient = (100 - Math.max(0, Math.min(100, desiredMargin))) / 100;

    const prompt = `Vous êtes un expert en antiquités et objets de collection spécialisé dans le marché français. Analysez l'objet suivant à partir de l'image et de la description: "${description}".
    
    Répondez au format JSON en respectant le schéma fourni, avec les clés suivantes: "estimatedResalePrice", "reasoning", "recommendedMaxBid".

    1.  Recherchez sur le web des objets comparables pour établir un "estimatedResalePrice" sous forme de nombre en Euros (€).
    2.  Détaillez votre "reasoning".
    3.  Calculez le "recommendedMaxBid" sous forme de nombre avec la formule : (Prix de revente estimé * ${coefficient.toFixed(2)}) - ${shippingCost}.
    `;

    const response: GenerateContentResponse = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      contents: [
        {
          parts: [
            { text: prompt },
            imagePart,
          ],
        },
      ],
      // FIX: `responseMimeType` and `responseSchema` are not allowed when using the `googleSearch` tool.
      config: {
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingBudget: 32768 },
      },
    });

    const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks?.filter(c => c.web) as GroundingSource[] || [];
    
    let resultData;
    try {
        resultData = JSON.parse(response.text);
    } catch (e) {
        console.error("Failed to parse JSON from Gemini for profitability analysis:", response.text);
        throw new Error("L'IA a retourné une réponse dans un format inattendu. Veuillez réessayer.");
    }

    return {
      ...resultData,
      sources,
    };
  } catch (error) {
    console.error("Error in analyzeProfitability:", error);
    throw new Error("Une erreur est survenue lors de l'analyse de la rentabilité.");
  }
};

// FIX: Implement and export generateImage function to be used in ImageGenerator.tsx.
export const generateImage = async (prompt: string, aspectRatio: string): Promise<string> => {
  try {
    const response = await ai.models.generateImages({
      model: 'imagen-4.0-generate-001',
      prompt: prompt,
      config: {
        numberOfImages: 1,
        aspectRatio: aspectRatio,
        outputMimeType: 'image/jpeg',
      },
    });

    if (!response.generatedImages || response.generatedImages.length === 0) {
        throw new Error("L'API n'a retourné aucune image.");
    }
    
    const base64ImageBytes: string = response.generatedImages[0].image.imageBytes;
    const mimeType = response.generatedImages[0].image.mimeType || 'image/jpeg';
    return `data:${mimeType};base64,${base64ImageBytes}`;

  } catch (error) {
    console.error("Error in generateImage:", error);
    throw new Error("Une erreur est survenue lors de la génération de l'image.");
  }
};

// FIX: Implement and export editImage function to be used in ImageEditor.tsx.
export const editImage = async (image: File, prompt: string): Promise<string> => {
  try {
    const imagePart = await fileToGenerativePart(image);
    const textPart = { text: prompt };

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [imagePart, textPart],
      },
      config: {
        responseModalities: [Modality.IMAGE],
      },
    });

    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        const base64ImageBytes: string = part.inlineData.data;
        const mimeType = part.inlineData.mimeType || 'image/jpeg';
        return `data:${mimeType};base64,${base64ImageBytes}`;
      }
    }

    throw new Error("Aucune image n'a été générée par le modèle.");
  } catch (error) {
    console.error("Error in editImage:", error);
    throw new Error("Une erreur est survenue lors de la modification de l'image.");
  }
};

export const createChat = (): Chat => {
  return ai.chats.create({
    model: 'gemini-2.5-flash',
    config: {
      systemInstruction: "Vous êtes un chatbot expert en enchères, antiquités, et objets d'art. Répondez aux questions des utilisateurs de manière concise et informative.",
    },
  });
};