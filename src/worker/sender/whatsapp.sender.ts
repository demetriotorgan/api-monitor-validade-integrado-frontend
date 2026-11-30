// src/worker/sender/whatsapp.sender.ts
import axios, { type AxiosInstance } from 'axios';
import { differenceInCalendarDays, parseISO, format } from 'date-fns';
import type { IValidade } from '../../types/validade.types.js';
import type { EnviadorAlerta, ResultadoEnvio } from './sender.interface.js';
import { obterHojeBrasilia } from '../../validade-lifecycle/tempo/tempo.js';
import { workerLogger } from '../logger.js';

export class WhatsAppSender implements EnviadorAlerta {
  readonly canal = 'whatsapp-meta';
  private readonly http: AxiosInstance;
  private readonly destinatario: string;
  private readonly nomeDestinatario: string;
  private readonly templateName: string;

  constructor() {
    const apiUrl = process.env.WHATSAPP_API_URL || 'https://graph.facebook.com/v21.0';
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const token = process.env.WHATSAPP_TOKEN;

    if (!phoneNumberId || !token) {
      throw new Error('WHATSAPP_PHONE_NUMBER_ID e WHATSAPP_TOKEN são obrigatórios no .env');
    }

    this.destinatario = process.env.WHATSAPP_DESTINATARIO || '5544991585432';
    this.nomeDestinatario = process.env.WHATSAPP_NOME_DESTINATARIO || 'Demetrio';
    this.templateName = process.env.WHATSAPP_TEMPLATE_NAME || 'boletim_validade_diario';

    this.http = axios.create({
      baseURL: `${apiUrl}/${phoneNumberId}`,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: 15000,
    });
  }

  async enviar(pendentes: IValidade[]): Promise<ResultadoEnvio> {
    if (pendentes.length === 0) {
      return { sucesso: true, canal: this.canal, totalItens: 0 };
    }

    try {
      const textoResumo = this.montarTextoResumo(pendentes);

      const payload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: this.destinatario,
        type: 'template',
        template: {
          name: this.templateName,
          language: { code: 'pt_BR' },
          components: [
            {
              type: 'body',
              parameters: [
                { type: 'text', text: this.nomeDestinatario },
                { type: 'text', text: textoResumo },
              ],
            },
          ],
        },
      };

      const { data } = await this.http.post('/messages', payload);

      const mensagemId = data?.messages?.[0]?.id;

      workerLogger.info('WHATSAPP_ENVIO_SUCESSO', {
        canal: this.canal,
        mensagemId,
        destinatario: this.destinatario,
        totalItens: pendentes.length,
      });

      return {
        sucesso: true,
        canal: this.canal,
        mensagemId,
        totalItens: pendentes.length,
      };
    } catch (erro: any) {
      const detalhesErro =
        erro?.response?.data?.error?.error_data?.details ||
        erro?.response?.data?.error?.message ||
        erro?.message ||
        'Erro desconhecido ao chamar WhatsApp API';

      workerLogger.erro('WHATSAPP_ENVIO_FALHA', {
        canal: this.canal,
        destinatario: this.destinatario,
        erro: detalhesErro,
        statusHttp: erro?.response?.status,
      });

      return {
        sucesso: false,
        canal: this.canal,
        erro: detalhesErro,
        totalItens: pendentes.length,
      };
    }
  }

  private montarTextoResumo(pendentes: IValidade[]): string {
    const hoje = obterHojeBrasilia();
    const limiteItens = 10;
    const selecionados = pendentes.slice(0, limiteItens);

    const itensFormatados = selecionados.map((item) => {
      // 1. Extração segura do nome
      const nomeBruto =
        typeof item.produto === 'object' && item.produto !== null && 'nome' in item.produto
          ? (item.produto as any).nome
          : String(item.produto);

      // 2. Sanitização defensiva contra erro de newline/espaço da Meta
      const nomeSanitizado = nomeBruto.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();

      // 3. Formatação da data e dias restantes
      const dataIso = item.data.data_iso;
      const dataFormatada = format(parseISO(dataIso), 'dd/MM');
      const diasRestantes = differenceInCalendarDays(parseISO(dataIso), hoje);
      const textoDias = diasRestantes <= 0 ? 'hoje' : `${diasRestantes}d`;

      return `🔹 ${nomeSanitizado} (${dataFormatada} - ${textoDias})`;
    });

    let textoFinal = itensFormatados.join(' | ');

    // 4. Se houver mais que o limite, avisa o excedente
    if (pendentes.length > limiteItens) {
      const excedente = pendentes.length - limiteItens;
      textoFinal += ` | ⚠️ (+${excedente} outros lotes no painel)`;
    }

    return textoFinal;
  }
}
