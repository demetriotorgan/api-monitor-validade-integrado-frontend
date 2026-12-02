//npx tsx --test src/worker/sender/formatarSecao.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatarSecao, formatarItemValidade } from '../../worker/sender/whatsapp/whatsapp-formatter.util.js'
import { Types } from 'mongoose';
import { IValidade } from '../../types/validade.types.js';

// const mockItem = (nome: string, data_iso: string): IValidade => {
//   const [ano, mes, dia] = data_iso.split('-').map(Number);

//   return {
//     data: {
//       ano,
//       mes,
//       dia,
//       data_iso,
//       data_original: `${dia} NOV 26`,
//     },
//     produto: {
//       _id_produto: new Types.ObjectId(),
//       codigoBarras: '7891234567890',
//       nome,
//     },
//     ml: {},
//     alerta: {
//       dias_antecedencia: 7,
//     },
//     validade: 'alerta',
//   };
// };

const mockItem = (nome: string, data_iso: string): IValidade => {
    const [ano, mes, dia] = data_iso.split('-').map(Number);
    return {
        data: { ano, mes, dia, data_iso, data_original: `${dia} NOV 26` },
        produto: {
            _id_produto: new Types.ObjectId(),
            codigoBarras: '7891234567890',
            nome, // <- aqui que tá o nome de verdade
        },
        ml: {},
        alerta: { dias_antecedencia: 7 },
        validade: 'alerta',
    };
};

describe('formatarItemValidade', () => {
    it('formata com bullet e data dd/MM', () => {
        const resultado = formatarItemValidade(mockItem('[TESTE-FRONT] VENCIMENTO 01', '2026-12-04'));
        assert.equal(resultado, '• [TESTE-FRONT] VENCIMENTO 01 (04/12)');
    });
});

describe('formatarSecao', () => {
    it('lista vazia retorna fallback', () => {
        assert.equal(formatarSecao([], 'produtos em alerta'), 'Nenhum produto ✅');
    });

    it('separa itens por quebra de linha, não por |', () => {
        const lista = [
            mockItem('PRODUTO 01', '2026-12-04'),
            mockItem('PRODUTO 02', '2026-12-04'),
        ];
        const resultado = formatarSecao(lista, 'produtos em alerta');

        // Tem que ter \n
        assert.ok(resultado.includes('\n'));
        // NÃO pode ter |
        assert.ok(!resultado.includes(' | '));
        assert.equal(resultado, '• PRODUTO 01 (04/12)\n• PRODUTO 02 (04/12)');
    });

    it('respeita limite de 5 e mostra excedente em nova linha', () => {
        const lista = Array.from({ length: 7 }, (_, i) =>
            mockItem(`PRODUTO 0${i + 1}`, '2026-12-04')
        );
        const resultado = formatarSecao(lista, 'produtos em alerta', 5);

        assert.ok(resultado.includes('\n⚠️ +2 produtos em alerta'));
        assert.ok(!resultado.includes(' | '));
    });

    it('usa o produto.nome e não o objeto produto', () => {
        const item = mockItem('[TESTE-FRONT] VENCIMENTO 01', '2026-12-04');
        const resultado = formatarItemValidade(item);

        // NÃO pode vir [object Object]
        assert.ok(!resultado.includes('[object Object]'));
        assert.equal(resultado, '• [TESTE-FRONT] VENCIMENTO 01 (04/12)');
    });

    it('sanitiza nome com espaços e caracteres estranhos', () => {
        const item = mockItem('  LEITE  CONDENSADO  [TESTE]  ', '2026-12-04');
        const resultado = formatarItemValidade(item);

        // aqui você coloca o que seu sanitizarNomeProduto deveria fazer
        // ex: tirar espaço duplo, manter maiúsculo, etc
        console.log('Resultado sanitizado:', resultado);
        assert.ok(resultado.startsWith('• '));
    });
});