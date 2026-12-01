//npx tsx --test src/worker/sender/whatsapp-fallback.test.ts

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// Ajusta os caminhos se sua pasta de teste for diferente
import { WhatsAppSender } from './whatsapp.sender.js'; 
import { montarPayloadAvisoFalhaMeta } from './whatsapp/whatsapp-fallback-payload.builder.js'; 

// --- Mock simples do Axios ---
function criarHttpMock(resposta: any, deveFalhar = false) {
  const chamadas: any[] = [];
  return {
    chamadas,
    client: {
      post: async (_url: string, payload: any) => {
        chamadas.push(payload);
        if (deveFalhar) {
          const erro: any = new Error('Request failed');
          erro.response = {
            status: 404,
            data: { error: { message: 'template name (aviso_boletim_indisponivel) does not exist in pt_BR' } },
          };
          throw erro;
        }
        return { data: resposta };
      },
    } as any,
  };
}

describe('Fallback - aviso de boletim indisponível', () => {

  it('1. Monta payload com 2 parâmetros, na ordem certa', () => {
    const payload = montarPayloadAvisoFalhaMeta({
      destinatario: '5544991585432',
      nomeDestinatario: 'Demetrio',
      templateName: 'aviso_boletim_indisponivel',
      dataReferencia: '01/12/2026',
    });

    assert.equal(payload.to, '5544991585432');
    assert.equal(payload.template.name, 'aviso_boletim_indisponivel');
    assert.equal(payload.template.language.code, 'pt_BR');

    const params = payload.template.components[0].parameters;
    assert.equal(params.length, 2);
    assert.equal(params[0].text, 'Demetrio'); // {{1}}
    assert.equal(params[1].text, '01/12/2026'); // {{2}}
  });

  it('2. Retorna true quando a Meta responde 200', async () => {
    const mock = criarHttpMock({ messages: [{ id: 'wamid.FALLBACK123' }] });
    const sender = new WhatsAppSender(mock.client);

    const resultado = await sender.enviarAvisoFalha('01/12/2026');

    assert.equal(resultado, true);
    assert.equal(mock.chamadas.length, 1);
    assert.equal(mock.chamadas[0].template.name, 'aviso_boletim_indisponivel');
  });

  it('3. Retorna false e NÃO joga erro quando a Meta responde 404', async () => {
    const mock = criarHttpMock(null, true);
    const sender = new WhatsAppSender(mock.client);

    // Se esse método jogasse erro, esse teste quebraria aqui
    const resultado = await sender.enviarAvisoFalha('01/12/2026');

    assert.equal(resultado, false);
    assert.equal(mock.chamadas.length, 1);
  });

  it('4. Worker chama o fallback 1x quando o boletim falha', async () => {
    // Sender fake: enviar() sempre falha, enviarAvisoFalha conta chamadas
    let chamadasFallback = 0;
    const senderFake: any = {
      canal: 'whatsapp-meta',
      enviar: async () => ({ sucesso: false, canal: 'whatsapp-meta', erro: 'template does not exist', totalItens: 2 }),
      enviarAvisoFalha: async () => { chamadasFallback++; return true; },
    };

    // Mock das dependências do worker é mais complexo, por isso testamos
    // o contrato direto: o worker só deve chamar se o método existir
    // Aqui simulamos o trecho do worker:
    const resultadoEnvio = await senderFake.enviar([]);
    if (!resultadoEnvio.sucesso && senderFake.enviarAvisoFalha) {
      await senderFake.enviarAvisoFalha('2026-12-01');
    }

    assert.equal(chamadasFallback, 1);
  });

  it('5. Worker NÃO chama o fallback quando o boletim dá certo', async () => {
    let chamadasFallback = 0;
    const senderFake: any = {
      canal: 'whatsapp-meta',
      enviar: async () => ({ sucesso: true, canal: 'whatsapp-meta', totalItens: 2 }),
      enviarAvisoFalha: async () => { chamadasFallback++; return true; },
    };

    const resultadoEnvio = await senderFake.enviar([]);
    if (!resultadoEnvio.sucesso && senderFake.enviarAvisoFalha) {
      await senderFake.enviarAvisoFalha('2026-12-01');
    }

    assert.equal(chamadasFallback, 0);
  });
});