import { GoogleGenAI, Type } from "@google/genai";

export interface RestockRecommendation {
  sku: string; productName: string; warehouseCode: string; currentStock: number;
  avgDailyOutflow: number; estimatedDaysUntilStockout: number; recommendedOrderQty: number;
  priority: "high" | "medium" | "low"; reason: string;
}
export interface ExpiryWarning { sku: string; batchNumber: string; daysToExpire: number; action: string; }
export interface AiRestockForecastOutput {
  generatedAt: string; provider: "gemini" | "statistical-fallback"; summary: string;
  restockRecommendations: RestockRecommendation[]; expiryWarnings: ExpiryWarning[];
}
export interface StockSnapshotInput {
  sku: string; productName: string; warehouseCode: string; warehouseName: string;
  batchNumber: string; currentStock: number; minStockLevel: number;
  avgDailyOutflow: number; leadTimeDays: number; daysToExpire: number | null;
}

function buildDeterministicForecast(items: StockSnapshotInput[]): AiRestockForecastOutput {
  const restockRecommendations: RestockRecommendation[] = [];
  const expiryWarnings: ExpiryWarning[] = [];
  for (const item of items) {
    const outflow = Math.max(item.avgDailyOutflow, 0.5);
    const daysLeft = Math.floor(item.currentStock / outflow);
    if (item.currentStock <= item.minStockLevel || daysLeft <= item.leadTimeDays + 7) {
      restockRecommendations.push({
        sku: item.sku, productName: item.productName, warehouseCode: item.warehouseCode,
        currentStock: item.currentStock, avgDailyOutflow: Number(outflow.toFixed(2)),
        estimatedDaysUntilStockout: daysLeft,
        recommendedOrderQty: Math.max(Math.ceil(outflow * (item.leadTimeDays + 21)) - item.currentStock, item.minStockLevel),
        priority: item.currentStock <= item.minStockLevel ? "high" : "medium",
        reason: `Stok (${item.currentStock}) di bawah/mendekati batas minimum (${item.minStockLevel}) dengan lead time ${item.leadTimeDays} hari.`,
      });
    }
    if (item.daysToExpire !== null && item.daysToExpire <= 30) {
      expiryWarnings.push({
        sku: item.sku, batchNumber: item.batchNumber, daysToExpire: item.daysToExpire,
        action: "Prioritaskan pengeluaran metode FEFO (First Expired First Out).",
      });
    }
  }
  return {
    generatedAt: new Date().toISOString(), provider: "statistical-fallback",
    summary: `Terdapat ${restockRecommendations.length} rekomendasi restock dan ${expiryWarnings.length} peringatan kedaluwarsa.`,
    restockRecommendations, expiryWarnings,
  };
}

export async function generateRestockForecast(items: StockSnapshotInput[]): Promise<AiRestockForecastOutput> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return buildDeterministicForecast(items);
  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
      contents: `Analisis data stok SmartStock WMS berikut dalam Bahasa Indonesia:\n${JSON.stringify(items)}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            restockRecommendations: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { sku: { type: Type.STRING }, productName: { type: Type.STRING }, warehouseCode: { type: Type.STRING }, currentStock: { type: Type.NUMBER }, avgDailyOutflow: { type: Type.NUMBER }, estimatedDaysUntilStockout: { type: Type.NUMBER }, recommendedOrderQty: { type: Type.NUMBER }, priority: { type: Type.STRING }, reason: { type: Type.STRING } } } },
            expiryWarnings: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { sku: { type: Type.STRING }, batchNumber: { type: Type.STRING }, daysToExpire: { type: Type.NUMBER }, action: { type: Type.STRING } } } },
          },
        },
      },
    });
    const parsed = JSON.parse(response.text || "{}");
    return { generatedAt: new Date().toISOString(), provider: "gemini", summary: parsed.summary || "", restockRecommendations: parsed.restockRecommendations || [], expiryWarnings: parsed.expiryWarnings || [] };
  } catch {
    return buildDeterministicForecast(items);
  }
}
