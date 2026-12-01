// src/worker/validade.worker.ts
import { isValidObjectId } from 'mongoose';
import { buscarAlertasPendentes } from '../validade-lifecycle/orquestrador/camada3-alertas.js';
import { calcularStatusValidade } from '../validade-lifecycle/calculo/calculo.js';
import type { IValidade } from '../types/validade.types.js';
import type { EnviadorAlerta } from './sender/sender.interface.js';
import { confirmarEnvioAlertaService } from '../services/validade.worker.service.js';
import { workerLogger } from './logger.js';

export interface ResultadoRodada {
  total: number;
  enviados: number;
  falhas: number;
  pulados: number;
  data_referencia: string;
}

export async function rodarCicloAlertas(sender: EnviadorAlerta): Promise<ResultadoRodada> {
  const { pendentes, data_referencia } = await buscarAlertasPendentes();

  if (pendentes.length === 0) {
    workerLogger.info('CICLO_SEM_PENDENCIAS', { data_referencia });
    return { total: 0, enviados: 0, falhas: 0, pulados: 0, data_referencia };
  }

  const itensValidos: IValidade[] = [];
  let pulados = 0;

  // 1. Pré-validação estrita de cada candidato
  for (const item of pendentes) {
    if (!isValidObjectId(item._id)) {
      pulados++;
      workerLogger.erro('ID_INVALIDO', { id: String(item._id) });
      continue;
    }

    const statusReal = calcularStatusValidade(
      item.data.data_iso,
      item.alerta.dias_antecedencia
    );

    if (statusReal !== 'alerta') {
      pulados++;
      workerLogger.info('PULADO_STATUS_MUDOU', {
        id: String(item._id),
        produto: item.produto,
        statusReal,
      });
      continue;
    }

    itensValidos.push(item);
  }

  if (itensValidos.length === 0) {
    return { total: pendentes.length, enviados: 0, falhas: 0, pulados, data_referencia };
  }

  // 2. Disparo consolidado (WhatsApp ou Log)
  const resultadoEnvio = await sender.enviar(itensValidos);

  if (!resultadoEnvio.sucesso) {
    workerLogger.erro('FALHA_ENVIO_BOLETIM', {
      canal: sender.canal,
      erro: resultadoEnvio.erro,
      totalItens: itensValidos.length,
    });

    // Fallback: 1 tentativa só, sem loop, sem jogar erro
    // Se o sender não souber fazer (ex: Log), pula silenciosamente
    if (sender.enviarAvisoFalha) {
      const avisoEnviado = await sender.enviarAvisoFalha(data_referencia);
      workerLogger.info('FALLBACK_TENTADO', {
        canal: sender.canal,
        avisoEnviado,
        data_referencia,
      });
    };

    return {
      total: pendentes.length,
      enviados: 0,
      falhas: itensValidos.length,
      pulados,
      data_referencia,
    };
  }

  // 3. Confirmação individual de cada lote enviado (idempotência no MongoDB)
  let enviados = 0;
  let falhasConfirmacao = 0;

  for (const item of itensValidos) {
    try {
      await confirmarEnvioAlertaService(String(item._id));
      enviados++;
    } catch (erro: any) {
      falhasConfirmacao++;
      workerLogger.erro('ERRO_CONFIRMAR_ITEM', {
        id: String(item._id),
        erro: erro?.message ?? String(erro),
      });
    }
  };

  return {
    total: pendentes.length,
    enviados,
    falhas: falhasConfirmacao,
    pulados,
    data_referencia,
  };
}
