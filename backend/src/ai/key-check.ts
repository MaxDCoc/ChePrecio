// src/ai/key-check.ts
import Anthropic from '@anthropic-ai/sdk';

export interface KeyCheck {
  isOk: boolean;
  message: string;
}

// ¿Sirve la clave para reconocer fotos? Solo pregunta por el modelo, que es
// gratis. Nunca muestra la clave.
export async function checkKey(
  apiKey: string | undefined,
  model: string,
): Promise<KeyCheck> {
  if (!apiKey?.trim()) {
    return { isOk: false, message: 'No hay ninguna clave en CLAUDE_API_KEY.' };
  }
  try {
    const client = new Anthropic({ apiKey, timeout: 15_000, maxRetries: 1 });
    const { display_name: name } = await client.models.retrieve(model);
    return {
      isOk: true,
      message: `La clave anda, con ${name}. Lo que no se ve desde acá es si la cuenta tiene saldo.`,
    };
  } catch (error) {
    return { isOk: false, message: explain(error, model) };
  }
}

function explain(error: unknown, model: string): string {
  if (error instanceof Anthropic.AuthenticationError) {
    return 'Claude no acepta la clave: está mal copiada, venció o la borraron. Creá otra.';
  }
  if (error instanceof Anthropic.PermissionDeniedError) {
    return 'La clave existe, pero no tiene permiso para usarse acá.';
  }
  if (error instanceof Anthropic.NotFoundError) {
    return `La clave anda, pero no puede usar ${model}. Revisá VISION_MODEL.`;
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return 'No se pudo llegar a Claude. Revisá tu internet y probá de nuevo.';
  }
  return 'Claude no pudo contestar ahora. Probá de nuevo en un rato.';
}
