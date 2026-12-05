
import express from 'express'

import { receberImagem } from '../controllers/multer.controller.js';
import { processarImagem } from '../controllers/processar.controller.js';
import { corrigirValidade, deletarValidade, encerrarValidade, listarValidadePorId, salvarValidade } from '../controllers/validade.controller.js';
import { limparTodasValidades, limparUltimoEnvio, listarValidadesComStatus, listarValidadesVencemHoje } from '../controllers/validade.status.controller.js';

const router = express.Router();
router.get('/vencem-hoje', listarValidadesVencemHoje);
router.post('/processar', receberImagem,processarImagem);

//-----validade.controller
router.post('/salvarValidade', salvarValidade);
router.patch('/:id/encerrar', encerrarValidade);
router.patch('/:id/corrigir', corrigirValidade); //certo
router.get('/validade/:id', listarValidadePorId);
router.delete('/deletarValidade/:id', deletarValidade);
router.patch('/validades/:id/ultimo-envio', limparUltimoEnvio);


//-----status.controller
router.get('/com-status', listarValidadesComStatus);

//-----manutencao.controller
router.delete('/limpar-dev', limparTodasValidades);

export default router;
