import type { AxiosInstance } from 'axios';
import type { IValidade } from '../../types/validade.types.js';
import type { EnviadorAlerta, ResultadoEnvio } from './sender.interface.js';
import { workerLogger } from '../logger.js';
import { criarWhatsAppClient } from './whatsapp/whatsapp.client.js';
import { extrairErroMeta } from './whatsapp/whatsapp-error.util.js';
import { classificarEFormatarBoletim } from './whatsapp/whatsapp-formatter.util.js';
import { montarPayloadBoletimMeta } from './whatsapp/whatsapp-payload.builder.js';
import { montarPayloadAvisoFalhaMeta } from './whatsapp/whatsapp-fallback-payload.builder.js';
import { format, parseISO } from 'date-fns';

export class WhatsAppSender implements EnviadorAlerta {
  readonly canal = 'whatsapp-meta';
  private readonly http: AxiosInstance;
  private readonly destinatario: string;
  private readonly nomeDestinatario: string;
  private readonly templateName: string;
  private readonly templateFalhaName: string;

  constructor(clientHttp?: AxiosInstance) {
    this.destinatario = process.env.WHATSAPP_DESTINATARIO || '5544991585432';
    this.nomeDestinatario = process.env.WHATSAPP_NOME_DESTINATARIO || 'Demetrio';
    this.templateName = process.env.WHATSAPP_TEMPLATE_NAME || 'boletim_validade_diario';

    // Permite injeção de client (testes) ou instancia o client padrão validado
    this.http = clientHttp ?? criarWhatsAppClient();

    //fallback
    this.templateFalhaName = process.env.WHATSAPP_TEMPLATE_FALHA || 'aviso_boletim_indisponivel';
    this.http = clientHttp ?? criarWhatsAppClient();
  }

  async enviar(pendentes: IValidade[]): Promise<ResultadoEnvio> {
    if (pendentes.length === 0) {
      return { sucesso: true, canal: this.canal, totalItens: 0 };
    }

    try {
      // 1. Classificação 5+5+Excedente e sanitização visual
      const { venceHoje, emAlerta, totalVenceHoje, totalEmAlerta } =
        classificarEFormatarBoletim(pendentes);

      // 2. Montagem do payload de template exigido pela Meta
      const payload = montarPayloadBoletimMeta({
        destinatario: this.destinatario,
        nomeDestinatario: this.nomeDestinatario,
        templateName: this.templateName,
        venceHoje,
        emAlerta,
      });

      // 3. Disparo unificado via Graph API
      const { data } = await this.http.post('/messages', payload);
      const mensagemId = data?.messages?.[0]?.id;

      // 4. Registro de sucesso com contadores de conferência
      workerLogger.info('WHATSAPP_ENVIO_SUCESSO', {
        canal: this.canal,
        mensagemId,
        destinatario: this.destinatario,
        totalItens: pendentes.length,
        totalVenceHoje,
        totalEmAlerta,
      });

      return {
        sucesso: true,
        canal: this.canal,
        mensagemId,
        totalItens: pendentes.length,
      };
    } catch (erro: any) {
      // 5. Normalização defensiva do erro da Meta
      const { mensagem: detalhesErro, statusHttp } = extrairErroMeta(erro);

      workerLogger.erro('WHATSAPP_ENVIO_FALHA', {
        canal: this.canal,
        destinatario: this.destinatario,
        erro: detalhesErro,
        statusHttp,
      });

      return {
        sucesso: false,
        canal: this.canal,
        erro: detalhesErro,
        totalItens: pendentes.length,
      };
    }
  }

  async enviarAvisoFalha(dataReferencia: string): Promise<boolean> {
    
  try {
    const dataFormatada = format(parseISO(dataReferencia), 'dd/MM/yyyy');
    const payload = montarPayloadAvisoFalhaMeta({
      destinatario: this.destinatario,
      nomeDestinatario: this.nomeDestinatario,
      templateName: this.templateFalhaName,
      dataReferencia: dataFormatada
    });

    const { data } = await this.http.post('/messages', payload);
    const mensagemId = data?.messages?.[0]?.id;

    workerLogger.info('WHATSAPP_AVISO_FALHA_ENVIADO', {
      canal: this.canal,
      mensagemId,
      destinatario: this.destinatario,
      dataReferencia,
    });

    return true;
  } catch (erro: any) {
    // À prova de falha: nunca joga erro pra cima, senão quebra o worker
    const { mensagem: detalhesErro, statusHttp } = extrairErroMeta(erro);

    workerLogger.erro('WHATSAPP_AVISO_FALHA_FALHOU', {
      canal: this.canal,
      destinatario: this.destinatario,
      erro: detalhesErro,
      statusHttp,
      dataReferencia,
    });

    return false;
  }
}
}
