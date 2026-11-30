// src/worker/sender/log.sender.ts
import type { IValidade } from '../../types/validade.types.js';
import type { EnviadorAlerta, ResultadoEnvio } from './sender.interface.js';
import { workerLogger } from '../logger.js';

export class LogSender implements EnviadorAlerta {
  canal = 'log-vps';

  async enviar(pendentes: IValidade[]): Promise<ResultadoEnvio> {
    if (pendentes.length === 0) {
      return { sucesso: true, canal: this.canal, totalItens: 0 };
    }

    for (const pendente of pendentes) {
      const nomeProduto =
        typeof pendente.produto === 'object' && 'nome' in pendente.produto
          ? (pendente.produto as any).nome
          : String(pendente.produto);

      workerLogger.info('SIMULACAO_ENVIO', {
        id: String(pendente._id),
        produto: nomeProduto,
        vence_em: pendente.data.data_iso,
        dias_antecedencia: pendente.alerta.dias_antecedencia,
        ultimo_envio_em: pendente.alerta.ultimo_envio_em,
        canal: this.canal,
      });
    }

    return {
      sucesso: true,
      canal: this.canal,
      mensagemId: `sim-lote-${Date.now()}`,
      totalItens: pendentes.length,
    };
  }
}
