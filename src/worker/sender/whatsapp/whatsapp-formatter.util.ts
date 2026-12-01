import { parseISO, format } from 'date-fns';
import type { IValidade } from '../../../types/validade.types.js';

export const LIMITE_POR_SECAO = 5;

export interface ResumoBoletim {
  venceHoje: string;
  emAlerta: string;
  totalVenceHoje: number;
  totalEmAlerta: number;
}

/**
 * Extrai e sanitiza defensivamente o nome do produto contra caracteres de
 * quebra de linha (\r, \n, \t) e múltiplos espaços, prevenindo falha de template na Meta.
 */
export function sanitizarNomeProduto(produto: unknown): string {
  const nomeBruto =
    typeof produto === 'object' && produto !== null && 'nome' in produto
      ? (produto as any).nome
      : String(produto ?? '');

  return nomeBruto
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Formata um único item no padrão exigido pelo boletim: "• Nome (dd/MM)".
 * Apenas formatação visual, sem recálculo temporal.
 */
export function formatarItemValidade(item: IValidade): string {
  const nomeSanitizado = sanitizarNomeProduto(item.produto);
  const dataFormatada = format(parseISO(item.data.data_iso), 'dd/MM');

  return `• ${nomeSanitizado} (${dataFormatada})`;
}

/**
 * Formata uma seção respeitando o teto de 5 itens e adiciona a flag de excedente.
 * Retorna fallback amigável caso a lista esteja vazia.
 */
export function formatarSecao(
  lista: IValidade[],
  textoExcedente: string,
  limite = LIMITE_POR_SECAO
): string {
  if (lista.length === 0) {
    return 'Nenhum produto ✅';
  }

  const selecionados = lista.slice(0, limite);
  const itensFormatados = selecionados.map(formatarItemValidade);

  let textoFinal = itensFormatados.join(' | ');

  if (lista.length > limite) {
    const excedente = lista.length - limite;
    textoFinal += ` | ⚠️ +${excedente} ${textoExcedente}`;
  }

  return textoFinal;
}

/**
 * Classifica e gera os textos das seções do boletim diário preventivo.
 * Produtos com status 'vencido' são intencionalmente ignorados neste fluxo.
 */
export function classificarEFormatarBoletim(pendentes: IValidade[]): ResumoBoletim {
  const listaVenceHoje = pendentes.filter((item) => item.venceHoje === true);

  const listaEmAlerta = pendentes.filter(
    (item) => item.validade === 'alerta' && item.venceHoje !== true
  );

  const venceHoje = formatarSecao(
    listaVenceHoje,
    'produtos vencendo hoje'
  );

  const emAlerta = formatarSecao(
    listaEmAlerta,
    'produtos com validade próxima do vencimento'
  );

  return {
    venceHoje,
    emAlerta,
    totalVenceHoje: listaVenceHoje.length,
    totalEmAlerta: listaEmAlerta.length,
  };
}
