//Inicialização e tipagem do cliente HTTP
import axios, { type AxiosInstance } from 'axios';

export interface WhatsAppClientConfig {
  apiUrl?: string;
  phoneNumberId?: string;
  token?: string;
  timeout?: number;
}

/**
 * Cria e configura a instância do Axios pré-autenticada para a Meta Graph API.
 * Permite injeção de parâmetros (útil para testes) ou lê diretamente do ambiente (.env).
 */
export function criarWhatsAppClient(config?: WhatsAppClientConfig): AxiosInstance {
  const apiUrl =
    config?.apiUrl ||
    process.env.WHATSAPP_API_URL ||
    'https://graph.facebook.com/v21.0';

  const phoneNumberId =
    config?.phoneNumberId ||
    process.env.WHATSAPP_PHONE_NUMBER_ID;

  const token =
    config?.token ||
    process.env.WHATSAPP_TOKEN;

  const timeout = config?.timeout ?? 15000;

  if (!phoneNumberId || !token) {
    throw new Error('WHATSAPP_PHONE_NUMBER_ID e WHATSAPP_TOKEN são obrigatórios no .env');
  }

  return axios.create({
    baseURL: `${apiUrl}/${phoneNumberId}`,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout,
  });
}
