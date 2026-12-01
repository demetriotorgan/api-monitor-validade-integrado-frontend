export interface DetalhesErroMeta {
  mensagem: string;
  statusHttp?: number;
}

/**
 * Extrai de forma defensiva a mensagem de erro retornada pela Graph API da Meta,
 * percorrendo a árvore de fallbacks conhecida da API do WhatsApp.
 */
export function extrairErroMeta(erro: any): DetalhesErroMeta {
  const statusHttp = erro?.response?.status;

  const mensagem =
    erro?.response?.data?.error?.error_data?.details ||
    erro?.response?.data?.error?.message ||
    erro?.message ||
    'Erro desconhecido ao chamar WhatsApp API';

  return {
    mensagem,
    statusHttp,
  };
}
