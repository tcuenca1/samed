import { Injectable } from '@nestjs/common';

export interface InteractionFinding {
  pair: [string, string];
  severity: 'LEVE' | 'MODERADA' | 'GRAVE';
  description: string;
}

export interface InteractionsCheckResult {
  available: boolean;
  interactions: InteractionFinding[];
  warning?: string;
}

/**
 * Cliente HTTP para servicio externo de interacciones (RF-028, RF-029, FAL-003).
 * Timeout estricto por defecto de 3000 ms con degradación controlada.
 */
@Injectable()
export class InteractionsClientService {
  private readonly baseUrl =
    process.env.INTERACTIONS_SERVICE_URL ?? 'http://localhost:4020';
  private readonly timeoutMs = Number(process.env.INTERACTIONS_TIMEOUT_MS ?? 3000);

  async checkInteractions(activeIngredients: string[]): Promise<InteractionsCheckResult> {
    if (activeIngredients.length < 2) {
      return { available: true, interactions: [] };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/interactions/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activeIngredients }),
        signal: controller.signal,
      });

      if (!response.ok) {
        return {
          available: false,
          interactions: [],
          warning: 'interacciones no verificadas',
        };
      }

      const data = (await response.json()) as { interactions?: InteractionFinding[] };
      return {
        available: true,
        interactions: Array.isArray(data.interactions) ? data.interactions : [],
      };
    } catch {
      return {
        available: false,
        interactions: [],
        warning: 'interacciones no verificadas',
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
