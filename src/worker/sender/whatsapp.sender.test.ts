// src/worker/sender/whatsapp.sender.test.ts
//npx tsx --test src/worker/sender/whatsapp.sender.test.ts
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { WhatsAppSender } from './whatsapp.sender.js';
import type { IValidade } from '../../types/validade.types.js';

// --- Setup: env fake para não usar o token real ---
process.env.WHATSAPP_PHONE_NUMBER_ID = '123456789';
process.env.WHATSAPP_TOKEN = 'token-fake-teste';
process.env.WHATSAPP_DESTINATARIO = '5544991585432';
process.env.WHATSAPP_NOME_DESTINATARIO = 'Demetrio';
process.env.WHATSAPP_TEMPLATE_NAME = 'boletim_validade_diario';

function criarValidade(
  overrides: Partial<IValidade> & { nome: string }
): IValidade {
  const { nome, ...rest } = overrides;
  return {
    data: {
      ano: 2026,
      mes: 12,
      dia: 2,
      data_iso: '2026-12-02',
      data_original: '02 DEZ 26',
    } as any,
    produto: {
      _id_produto: 'id-teste' as any,
      codigoBarras: '7891234567890',
      nome,
    } as any,
    ml: {} as any,
    alerta: { dias_antecedencia: 4 } as any,
    validade: 'alerta',
    venceHoje: false,
    ...rest,
  } as IValidade;
}

function capturarPayload(sender: WhatsAppSender) {
  let payloadCapturado: any = null;
  // Intercepta o post para não chamar a API real da Meta
  (sender as any).http.post = async (_url: string, payload: any) => {
    payloadCapturado = payload;
    return { data: { messages: [{ id: 'wamid-teste-123' }] } };
  };
  return () => payloadCapturado;
}

function pegarParametros(payload: any): string[] {
  return payload.template.components[0].parameters.map((p: any) => p.text);
}

describe('WhatsAppSender - Boletim 5+5', () => {
  let sender: WhatsAppSender;

  beforeEach(() => {
    sender = new WhatsAppSender();
  });

  it('deve separar VENCE HOJE de EM ALERTA sem duplicar', async () => {
    const pendentes = [
      criarValidade({ nome: 'Leite Integral', venceHoje: true, validade: 'alerta' }),
      criarValidade({ nome: 'Iogurte Natural', venceHoje: false, validade: 'alerta' }),
    ];

    const getPayload = capturarPayload(sender);
    const resultado = await sender.enviar(pendentes);

    assert.equal(resultado.sucesso, true);
    const [nome, venceHoje, emAlerta] = pegarParametros(getPayload());

    assert.equal(nome, 'Demetrio');
    // Leite vence hoje, mesmo com validade='alerta', NÃO pode aparecer no alerta
    assert.match(venceHoje, /Leite Integral/);
    assert.doesNotMatch(venceHoje, /Iogurte/);
    assert.match(emAlerta, /Iogurte Natural/);
    assert.doesNotMatch(emAlerta, /Leite Integral/);
  });

  it('deve aplicar 5+5+excedente por seção', async () => {
    const venceHojeLista = Array.from({ length: 7 }, (_, i) =>
      criarValidade({ nome: `Produto Hoje ${i + 1}`, venceHoje: true })
    );
    const alertaLista = Array.from({ length: 8 }, (_, i) =>
      criarValidade({ nome: `Produto Alerta ${i + 1}`, venceHoje: false, validade: 'alerta' })
    );

    const getPayload = capturarPayload(sender);
    await sender.enviar([...venceHojeLista, ...alertaLista]);

    const [, venceHoje, emAlerta] = pegarParametros(getPayload());

    // Vence Hoje: só 5 primeiros + excedente +2
    assert.match(venceHoje, /Produto Hoje 5/);
    assert.doesNotMatch(venceHoje, /Produto Hoje 6/);
    assert.match(venceHoje, /\+2 produtos vencendo hoje/);

    // Alerta: só 5 primeiros + excedente +3
    assert.match(emAlerta, /Produto Alerta 5/);
    assert.doesNotMatch(emAlerta, /Produto Alerta 6/);
    assert.match(emAlerta, /\+3 produtos com validade próxima do vencimento/);
  });

  it('deve mandar "Nenhum produto" quando a lista está vazia', async () => {
    const getPayload = capturarPayload(sender);
    await sender.enviar([
      criarValidade({ nome: 'Só Alerta', venceHoje: false, validade: 'alerta' }),
    ]);

    const [, venceHoje, emAlerta] = pegarParametros(getPayload());

    assert.equal(venceHoje, 'Nenhum produto ✅');
    assert.match(emAlerta, /Só Alerta/);
  });

  it('não deve deixar nome com quebra de linha quebrar o template', async () => {
    const getPayload = capturarPayload(sender);
    await sender.enviar([
      criarValidade({ nome: 'Queijo\nMinas\tFresco', venceHoje: true }),
    ]);

    const [, venceHoje] = pegarParametros(getPayload());

    assert.doesNotMatch(venceHoje, /\n/);
    assert.doesNotMatch(venceHoje, /\t/);
    assert.match(venceHoje, /Queijo Minas Fresco/);
  });

  it('não deve incluir vencido neste boletim', async () => {
    const getPayload = capturarPayload(sender);
    await sender.enviar([
      // Simulando um vencido que veio por engano no pendentes
      criarValidade({ nome: 'Produto Vencido', venceHoje: false, validade: 'vencido' as any }),
      criarValidade({ nome: 'Produto Alerta', venceHoje: false, validade: 'alerta' }),
    ]);

    const [, venceHoje, emAlerta] = pegarParametros(getPayload());

    assert.doesNotMatch(venceHoje, /Produto Vencido/);
    assert.doesNotMatch(emAlerta, /Produto Vencido/);
    assert.match(emAlerta, /Produto Alerta/);
  });
});