import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  collection
} from 'firebase/firestore';
import fs from 'node:fs';
import path from 'node:path';

const PROJECT_ID = 'demo-celebre-rules-test';
const TENANT_A = 'empresa_alpha_uid';
const TENANT_B = 'empresa_beta_uid';
const FUNC_A = 'funcionario_alpha_uid';
const SUPER_ADMIN_UID = 'super_admin_uid';

let testEnv;

describe('🔒 firestore.rules — Prova Matemática de Isolamento Multi-Tenant & Segurança', () => {
  beforeAll(async () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules,
        host: '127.0.0.1',
        port: 8080
      }
    });
  });

  afterAll(async () => {
    if (testEnv) await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();

      await setDoc(doc(db, 'usuarios', TENANT_A), {
        email: 'dono.alpha@teste.com',
        nomeExibicao: 'Alpha Festas',
        role: 'owner',
        tenantId: TENANT_A,
        plano: 'teste',
        assinaturaAtiva: false,
        statusConta: 'ativo'
      });

      await setDoc(doc(db, 'usuarios', TENANT_B), {
        email: 'dono.beta@teste.com',
        nomeExibicao: 'Beta Eventos',
        role: 'owner',
        tenantId: TENANT_B,
        plano: 'teste',
        assinaturaAtiva: false,
        statusConta: 'ativo'
      });

      await setDoc(doc(db, 'equipe', FUNC_A), {
        email: 'func.alpha@teste.com',
        empresaId: TENANT_A,
        cargo: 'Atendimento'
      });

      await setDoc(doc(db, 'clientes', 'cli_alpha_1'), {
        userId: TENANT_A,
        nome: 'Maria Silva',
        telefone: '11999990000'
      });

      await setDoc(doc(db, 'estoque', 'item_alpha_1'), {
        userId: TENANT_A,
        nome: 'Mesa Cilindro Dourada',
        quantidade: 5
      });

      await setDoc(doc(db, 'locacoes', 'loc_alpha_1'), {
        userId: TENANT_A,
        clienteNome: 'Maria Silva',
        status: 'confirmado'
      });

      await setDoc(doc(db, 'financeiro_lancamentos', 'fin_alpha_1'), {
        userId: TENANT_A,
        valor: 1500,
        tipo: 'receita'
      });

      await setDoc(doc(db, 'configuracoes_empresa', TENANT_A), {
        nomeEmpresa: 'Alpha Festas',
        pixChave: 'segredo-pix-alpha'
      });

      await setDoc(doc(db, 'contratos', 'contrato_pendente'), {
        userId: TENANT_A,
        clienteNome: 'Maria Silva',
        valorTotal: 2500,
        status: 'Pendente',
        assinadoDigitalmente: false
      });

      await setDoc(doc(db, 'contratos', 'contrato_assinado'), {
        userId: TENANT_A,
        clienteNome: 'João Santos',
        valorTotal: 3200,
        status: 'Assinado',
        assinadoDigitalmente: true,
        assinaturaCliente: 'data:image/png;base64,AAA'
      });

      await setDoc(doc(db, 'pagamentos_processados', 'mp_pay_999'), {
        status: 'approved',
        valor: 89.9
      });
    });
  });

  const dbComo = (uid, email) =>
    testEnv.authenticatedContext(uid, email ? { email } : {}).firestore();
  const dbAnonimo = () => testEnv.unauthenticatedContext().firestore();

  describe('1. Isolamento Multi-Tenant (Empresa B tentando invadir Empresa A)', () => {
    it('BLOQUEIA Empresa B de ler, alterar ou apagar dados de clientes, estoque, locações, financeiro e configurações da Empresa A', async () => {
      const dbB = dbComo(TENANT_B, 'dono.beta@teste.com');

      await assertFails(getDoc(doc(dbB, 'clientes', 'cli_alpha_1')));
      await assertFails(updateDoc(doc(dbB, 'clientes', 'cli_alpha_1'), { nome: 'Hackeado' }));
      await assertFails(deleteDoc(doc(dbB, 'clientes', 'cli_alpha_1')));

      await assertFails(getDoc(doc(dbB, 'estoque', 'item_alpha_1')));
      await assertFails(updateDoc(doc(dbB, 'estoque', 'item_alpha_1'), { quantidade: 999 }));
      await assertFails(deleteDoc(doc(dbB, 'estoque', 'item_alpha_1')));

      await assertFails(getDoc(doc(dbB, 'locacoes', 'loc_alpha_1')));
      await assertFails(getDoc(doc(dbB, 'financeiro_lancamentos', 'fin_alpha_1')));
      await assertFails(getDoc(doc(dbB, 'configuracoes_empresa', TENANT_A)));
      await assertFails(setDoc(doc(dbB, 'configuracoes_empresa', TENANT_A), { nomeEmpresa: 'Roubado' }));
    });

    it('BLOQUEIA Empresa B de criar documento forjando userId da Empresa A', async () => {
      const dbB = dbComo(TENANT_B, 'dono.beta@teste.com');

      await assertFails(
        addDoc(collection(dbB, 'estoque'), {
          userId: TENANT_A,
          nome: 'Item Injetado'
        })
      );
      await assertFails(
        addDoc(collection(dbB, 'financeiro_lancamentos'), {
          userId: TENANT_A,
          valor: -99999
        })
      );
    });

    it('PERMITE dono da Empresa A e funcionário vinculado em equipe/{uid} operarem na Empresa A', async () => {
      const dbA = dbComo(TENANT_A, 'dono.alpha@teste.com');
      const dbFunc = dbComo(FUNC_A, 'func.alpha@teste.com');

      await assertSucceeds(getDoc(doc(dbA, 'clientes', 'cli_alpha_1')));
      await assertSucceeds(updateDoc(doc(dbA, 'estoque', 'item_alpha_1'), { quantidade: 8 }));
      await assertSucceeds(getDoc(doc(dbFunc, 'clientes', 'cli_alpha_1')));
      await assertSucceeds(getDoc(doc(dbFunc, 'estoque', 'item_alpha_1')));
    });
  });

  describe('2. Anti-Auto-Promoção de Plano, Assinatura e Role', () => {
    it('BLOQUEIA criação de usuário já tentando ativar plano pago ou cortesia', async () => {
      const novoUid = 'atacante_novo_uid';
      const dbAtacante = dbComo(novoUid, 'atacante@teste.com');

      await assertFails(
        setDoc(doc(dbAtacante, 'usuarios', novoUid), {
          email: 'atacante@teste.com',
          tenantId: novoUid,
          role: 'owner',
          assinaturaAtiva: true
        })
      );

      await assertFails(
        setDoc(doc(dbAtacante, 'usuarios', novoUid), {
          email: 'atacante@teste.com',
          tenantId: novoUid,
          role: 'owner',
          plano: 'pago'
        })
      );

      await assertFails(
        setDoc(doc(dbAtacante, 'usuarios', novoUid), {
          email: 'atacante@teste.com',
          tenantId: novoUid,
          role: 'owner',
          cortesiaAtiva: true
        })
      );

      await assertFails(
        setDoc(doc(dbAtacante, 'usuarios', novoUid), {
          email: 'atacante@teste.com',
          tenantId: TENANT_A,
          role: 'owner'
        })
      );
    });

    it('BLOQUEIA usuário existente de alterar campos protegidos de assinatura ou sequestrar tenantId', async () => {
      const dbA = dbComo(TENANT_A, 'dono.alpha@teste.com');

      await assertFails(updateDoc(doc(dbA, 'usuarios', TENANT_A), { assinaturaAtiva: true }));
      await assertFails(updateDoc(doc(dbA, 'usuarios', TENANT_A), { plano: 'pago' }));
      await assertFails(updateDoc(doc(dbA, 'usuarios', TENANT_A), { statusAssinatura: 'ativa' }));
      await assertFails(updateDoc(doc(dbA, 'usuarios', TENANT_A), { dataFimTeste: '2099-12-31' }));
      await assertFails(updateDoc(doc(dbA, 'usuarios', TENANT_A), { tenantId: TENANT_B }));
      await assertFails(updateDoc(doc(dbA, 'usuarios', TENANT_A), { role: 'admin' }));

      // Campos de perfil comuns continuam funcionando normalmente
      await assertSucceeds(updateDoc(doc(dbA, 'usuarios', TENANT_A), { nomeExibicao: 'Alpha Festas VIP' }));
    });
  });

  describe('3. Fluxos Públicos Blindados (Auto-Cadastro & Orçamento de Catálogo)', () => {
    it('PERMITE auto-cadastro público pendente e BLOQUEIA fraude de aprovação ou leitura anônima', async () => {
      const dbPub = dbAnonimo();

      await assertSucceeds(
        addDoc(collection(dbPub, 'clientes'), {
          userId: TENANT_A,
          nome: 'Cliente Novo Catálogo',
          origem: 'Auto-Cadastro (Link Público)',
          statusAprovacao: 'pendente'
        })
      );

      await assertFails(
        addDoc(collection(dbPub, 'clientes'), {
          userId: TENANT_A,
          nome: 'Fraude Aprovada',
          origem: 'Auto-Cadastro (Link Público)',
          statusAprovacao: 'aprovado'
        })
      );

      await assertFails(getDoc(doc(dbPub, 'clientes', 'cli_alpha_1')));
      await assertFails(getDoc(doc(dbPub, 'configuracoes_empresa', TENANT_A)));
    });

    it('PERMITE orçamento pelo catálogo público (status: orcamento) e BLOQUEIA forjar status confirmado', async () => {
      const dbPub = dbAnonimo();

      await assertSucceeds(
        addDoc(collection(dbPub, 'locacoes'), {
          userId: TENANT_A,
          origem: 'catalogo_publico',
          status: 'orcamento',
          clienteNome: 'Cliente Vitrine'
        })
      );

      await assertFails(
        addDoc(collection(dbPub, 'locacoes'), {
          userId: TENANT_A,
          origem: 'catalogo_publico',
          status: 'confirmado',
          clienteNome: 'Invasor'
        })
      );

      await assertFails(getDoc(doc(dbPub, 'locacoes', 'loc_alpha_1')));
    });
  });

  describe('4. Imutabilidade Pós-Assinatura de Contratos Digitais', () => {
    it('PERMITE assinatura única pelo link público e BLOQUEIA adulteração de valor ou re-assinatura', async () => {
      const dbPub = dbAnonimo();

      // Leitura por ID único (link enviado ao cliente) permitida; listagem geral bloqueada
      await assertSucceeds(getDoc(doc(dbPub, 'contratos', 'contrato_pendente')));
      await assertFails(getDocs(collection(dbPub, 'contratos')));

      // Tentativa de alterar valorTotal durante assinatura é bloqueada
      await assertFails(
        updateDoc(doc(dbPub, 'contratos', 'contrato_pendente'), {
          valorTotal: 1,
          status: 'Assinado',
          assinadoDigitalmente: true
        })
      );

      // Assinatura legítima de contrato pendente é permitida
      await assertSucceeds(
        updateDoc(doc(dbPub, 'contratos', 'contrato_pendente'), {
          status: 'Assinado',
          assinadoDigitalmente: true,
          assinaturaCliente: 'data:image/png;base64,ASSINATURA_OK',
          dataAssinatura: '2026-12-29T15:00:00.000Z'
        })
      );

      // Tentativa de sobrescrever contrato JÁ assinado é bloqueada
      await assertFails(
        updateDoc(doc(dbPub, 'contratos', 'contrato_assinado'), {
          assinaturaCliente: 'data:image/png;base64,FRAUDE'
        })
      );
    });
  });

  describe('5. Idempotência de Pagamentos & Bloqueio Padrão (Deny-by-Default)', () => {
    it('BLOQUEIA clientes comuns em pagamentos_processados e em coleções desconhecidas', async () => {
      const dbA = dbComo(TENANT_A, 'dono.alpha@teste.com');
      const dbAdmin = dbComo(SUPER_ADMIN_UID, 'celebrefesta25@gmail.com');

      await assertFails(getDoc(doc(dbA, 'pagamentos_processados', 'mp_pay_999')));
      await assertFails(setDoc(doc(dbA, 'pagamentos_processados', 'mp_fake'), { status: 'approved' }));
      await assertSucceeds(getDoc(doc(dbAdmin, 'pagamentos_processados', 'mp_pay_999')));
      await assertFails(setDoc(doc(dbAdmin, 'pagamentos_processados', 'mp_fake'), { status: 'approved' }));

      await assertFails(getDoc(doc(dbA, 'colecao_nao_mapeada', 'doc1')));
      await assertFails(setDoc(doc(dbA, 'colecao_nao_mapeada', 'doc1'), { hack: true }));
    });
  });

  describe('6. Imutabilidade da Data de Cadastro & Cartório Anti-Burla (E-mail + CPF/CNPJ)', () => {
    it('BLOQUEIA cliente de alterar dataCadastro, criadoEm ou forjar isCortesia na própria conta', async () => {
      const dbA = dbComo(TENANT_A, 'dono.alpha@teste.com');

      await assertFails(updateDoc(doc(dbA, 'usuarios', TENANT_A), { dataCadastro: '2027-12-31T12:00:00.000Z' }));
      await assertFails(updateDoc(doc(dbA, 'usuarios', TENANT_A), { criadoEm: '2027-12-31T12:00:00.000Z' }));
      await assertFails(updateDoc(doc(dbA, 'usuarios', TENANT_A), { isCortesia: true }));
      await assertFails(updateDoc(doc(dbA, 'usuarios', TENANT_A), { origemAssinatura: 'cortesia_admin' }));
    });

    it('PERMITE criar registro único em registros_documentos e registros_emails e BLOQUEIA edição, exclusão ou listagem', async () => {
      const dbA = dbComo(TENANT_A, 'dono.alpha@teste.com');

      await assertSucceeds(
        setDoc(doc(dbA, 'registros_documentos', '12345678909'), {
          ownerUid: TENANT_A,
          email: 'dono.alpha@teste.com',
          dataPrimeiroCadastro: '2026-05-14T12:00:00.000Z',
          dataFimTesteOriginal: '2026-05-21T12:00:00.000Z'
        })
      );

      await assertSucceeds(
        setDoc(doc(dbA, 'registros_emails', 'dono.alpha@teste.com'), {
          ownerUid: TENANT_A,
          documento: '12345678909',
          dataPrimeiroCadastro: '2026-05-14T12:00:00.000Z',
          dataFimTesteOriginal: '2026-05-21T12:00:00.000Z'
        })
      );

      // Tentativa de alterar ou apagar os cartórios para burlar teste grátis é BLOQUEADA
      await assertFails(updateDoc(doc(dbA, 'registros_documentos', '12345678909'), { dataPrimeiroCadastro: '2027-01-01' }));
      await assertFails(deleteDoc(doc(dbA, 'registros_documentos', '12345678909')));
      await assertFails(getDocs(collection(dbA, 'registros_documentos')));

      await assertFails(updateDoc(doc(dbA, 'registros_emails', 'dono.alpha@teste.com'), { dataPrimeiroCadastro: '2027-01-01' }));
      await assertFails(deleteDoc(doc(dbA, 'registros_emails', 'dono.alpha@teste.com')));
      await assertFails(getDocs(collection(dbA, 'registros_emails')));
    });
  });
});
