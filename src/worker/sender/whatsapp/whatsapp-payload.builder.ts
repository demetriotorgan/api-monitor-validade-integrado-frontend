export interface ParametrosPayloadBoletim {
  destinatario: string;
  nomeDestinatario: string;
  templateName: string;
  venceHoje: string;
  emAlerta: string;
  codigoIdioma?: string;
}

export interface WhatsAppTemplatePayload {
  messaging_product: 'whatsapp';
  recipient_type: 'individual';
  to: string;
  type: 'template';
  template: {
    name: string;
    language: {
      code: string;
    };
    components: Array<{
      type: 'body';
      parameters: Array<{
        type: 'text';
        text: string;
      }>;
    }>;
  };
}

/**
 * Constrói o envelope JSON estrito exigido pela Meta Cloud API para templates de mensagem.
 */
export function montarPayloadBoletimMeta(
  params: ParametrosPayloadBoletim
): WhatsAppTemplatePayload {
  const {
    destinatario,
    nomeDestinatario,
    templateName,
    venceHoje,
    emAlerta,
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
            { type: 'text', text: nomeDestinatario },
            { type: 'text', text: venceHoje },
            { type: 'text', text: emAlerta },
          ],
        },
      ],
    },
  };
}
