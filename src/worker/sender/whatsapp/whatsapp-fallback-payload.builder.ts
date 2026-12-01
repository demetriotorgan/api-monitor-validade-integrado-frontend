import type { WhatsAppTemplatePayload } from './whatsapp-payload.builder.js';

export interface ParametrosPayloadAvisoFalha {
  destinatario: string;
  nomeDestinatario: string;
  templateName: string;
  dataReferencia: string; // já formatada: "01/12/2026"
  codigoIdioma?: string;
}

/**
 * Constrói o envelope do template de fallback.
 * Isolado do boletim normal: só 2 variáveis, sem lista de produtos,
 * sem montarTextoResumo, sem erro técnico para o operador.
 */
export function montarPayloadAvisoFalhaMeta(
  params: ParametrosPayloadAvisoFalha
): WhatsAppTemplatePayload {
  const {
    destinatario,
    nomeDestinatario,
    templateName,
    dataReferencia,
    codigoIdioma = 'pt_BR',
  } = params;

  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: destinatario,
    type: 'template',
    template: {
      name: templateName,
      language: {
        code: codigoIdioma,
      },
      components: [
        {
          type: 'body',
          parameters: [
            { type: 'text', text: nomeDestinatario }, // {{1}} = Demetrio
            { type: 'text', text: dataReferencia },   // {{2}} = 01/12/2026
          ],
        },
      ],
    },
  };
}