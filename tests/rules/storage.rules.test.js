import { describe, it, beforeAll, afterAll } from 'vitest';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} from '@firebase/rules-unit-testing';
import { ref, uploadBytes, getBytes, deleteObject } from 'firebase/storage';
import fs from 'node:fs';
import path from 'node:path';

const PROJECT_ID = 'demo-celebre-rules-test';
const TENANT_A = 'empresa_alpha_uid';
const TENANT_B = 'empresa_beta_uid';

let testEnv;

describe('🔒 storage.rules — Prova Matemática de Isolamento de Arquivos & MIME', () => {
  beforeAll(async () => {
    const storageRules = fs.readFileSync(path.resolve(process.cwd(), 'storage.rules'), 'utf8');
    const firestoreRules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules: firestoreRules,
        host: '127.0.0.1',
        port: 8080
      },
      storage: {
        rules: storageRules,
        host: '127.0.0.1',
        port: 9199
      }
    });
  });

  afterAll(async () => {
    if (testEnv) await testEnv.cleanup();
  });

  const storageComo = (uid, email) =>
    testEnv.authenticatedContext(uid, email ? { email } : {}).storage();
  const storageAnonimo = () => testEnv.unauthenticatedContext().storage();

  it('PERMITE Empresa A subir comprovante PDF/imagem e BLOQUEIA Empresa B e anônimos de ler/alterar/apagar', async () => {
    const stA = storageComo(TENANT_A, 'dono.alpha@teste.com');
    const stB = storageComo(TENANT_B, 'dono.beta@teste.com');
    const stPub = storageAnonimo();

    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46]); // %PDF

    await assertSucceeds(
      uploadBytes(ref(stA, `comprovantes/${TENANT_A}/recibo.pdf`), pdfBytes, {
        contentType: 'application/pdf'
      })
    );
    await assertSucceeds(getBytes(ref(stA, `comprovantes/${TENANT_A}/recibo.pdf`)));

    await assertFails(getBytes(ref(stB, `comprovantes/${TENANT_A}/recibo.pdf`)));
    await assertFails(
      uploadBytes(ref(stB, `comprovantes/${TENANT_A}/invasao.pdf`), pdfBytes, {
        contentType: 'application/pdf'
      })
    );
    await assertFails(deleteObject(ref(stB, `comprovantes/${TENANT_A}/recibo.pdf`)));
    await assertFails(getBytes(ref(stPub, `comprovantes/${TENANT_A}/recibo.pdf`)));
  });

  it('BLOQUEIA upload de HTML/JS malicioso e PDF onde só imagem é permitida', async () => {
    const stA = storageComo(TENANT_A, 'dono.alpha@teste.com');
    const htmlBytes = new TextEncoder().encode('<script>alert(1)</script>');
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46]);

    await assertFails(
      uploadBytes(ref(stA, `comprovantes/${TENANT_A}/ataque.html`), htmlBytes, {
        contentType: 'text/html'
      })
    );

    await assertFails(
      uploadBytes(ref(stA, `estoque/${TENANT_A}/nao_imagem.pdf`), pdfBytes, {
        contentType: 'application/pdf'
      })
    );
  });

  it('PERMITE leitura pública de vitrine /estoque e BLOQUEIA escrita/deleção externa e acesso anônimo a /assinaturas', async () => {
    const stA = storageComo(TENANT_A, 'dono.alpha@teste.com');
    const stPub = storageAnonimo();
    const imgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]); // JPEG header

    await assertSucceeds(
      uploadBytes(ref(stA, `estoque/${TENANT_A}/mesa.jpg`), imgBytes, {
        contentType: 'image/jpeg'
      })
    );
    await assertSucceeds(getBytes(ref(stPub, `estoque/${TENANT_A}/mesa.jpg`)));
    await assertFails(
      uploadBytes(ref(stPub, `estoque/${TENANT_A}/hack.jpg`), imgBytes, {
        contentType: 'image/jpeg'
      })
    );
    await assertFails(deleteObject(ref(stPub, `estoque/${TENANT_A}/mesa.jpg`)));

    // Assinaturas: fechadas para anônimos
    await assertFails(
      uploadBytes(ref(stPub, `assinaturas/${TENANT_A}/fake.png`), imgBytes, {
        contentType: 'image/png'
      })
    );
    await assertSucceeds(
      uploadBytes(ref(stA, `assinaturas/${TENANT_A}/oficial.png`), imgBytes, {
        contentType: 'image/png'
      })
    );
    await assertFails(getBytes(ref(stPub, `assinaturas/${TENANT_A}/oficial.png`)));

    // Bloqueio padrão para caminho não mapeado
    await assertFails(
      uploadBytes(ref(stA, `pasta_nao_mapeada/arquivo.jpg`), imgBytes, {
        contentType: 'image/jpeg'
      })
    );
  });
});
