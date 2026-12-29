import { describe, it, expect } from 'vitest';
import {
  formatarDataExibicao,
  formatarDataParaInput,
  verificarAssinaturaAtiva,
  verificarSeEhCortesia,
  calcularPeriodoTeste,
  obterMelhorContaPorEmail
} from '../../src/utils/periodoTesteUtils';

describe('periodoTesteUtils — Assinatura, Período de Teste e Datas', () => {
  describe('formatação de datas sem bug de fuso horário (UTC-3)', () => {
    it('formata YYYY-MM-DD para pt-BR sem recuar um dia', () => {
      expect(formatarDataExibicao('2026-12-29')).toBe('29/12/2026');
      expect(formatarDataExibicao('2026-01-01T00:00:00.000Z')).toBe('01/01/2026');
      expect(formatarDataParaInput('2026-12-29')).toBe('2026-12-29');
    });
  });

  describe('verificarAssinaturaAtiva', () => {
    it('garante que conta suspensa ou excluída nunca fica ativa', () => {
      expect(
        verificarAssinaturaAtiva({
          assinaturaAtiva: true,
          statusConta: 'suspenso',
          dataProximaCobranca: new Date(Date.now() + 86400000).toISOString()
        })
      ).toMatchObject({ ativa: false, motivo: 'suspenso' });
    });

    it('mantém Super Admin sempre ativo', () => {
      expect(
        verificarAssinaturaAtiva({ email: 'celebrefesta25@gmail.com' })
      ).toMatchObject({ ativa: true, motivo: 'admin' });
    });

    it('valida assinatura vigente e detecta assinatura vencida no horário exato', () => {
      const futuro = new Date(Date.now() + 5 * 86400000).toISOString();
      const passado = new Date(Date.now() - 60_000).toISOString();

      expect(
        verificarAssinaturaAtiva({
          assinaturaAtiva: true,
          statusAssinatura: 'ativa',
          dataProximaCobranca: futuro
        })
      ).toMatchObject({ ativa: true, expirada: false, motivo: 'vigente' });

      expect(
        verificarAssinaturaAtiva({
          assinaturaAtiva: true,
          statusAssinatura: 'ativa',
          dataProximaCobranca: passado
        })
      ).toMatchObject({ ativa: false, expirada: true, motivo: 'vencida' });
    });
  });

  describe('calcularPeriodoTeste', () => {
    it('calcula 7 dias restantes para cadastro feito agora e 0 dias para teste encerrado', () => {
      const agora = new Date();
      const novo = calcularPeriodoTeste({ dataCadastro: agora.toISOString() });
      expect(novo.emTeste).toBe(true);
      expect(novo.diasRestantes).toBe(7);

      const dezDiasAtras = new Date(Date.now() - 10 * 86400000);
      const expirado = calcularPeriodoTeste({ dataCadastro: dezDiasAtras.toISOString() });
      expect(expirado.emTeste).toBe(false);
      expect(expirado.diasRestantes).toBe(0);
    });
  });

  describe('verificarSeEhCortesia', () => {
    it('identifica conta liberada pelo admin sem ID de pagamento como Cortesia VIP', () => {
      const futuro = new Date(Date.now() + 20 * 86400000).toISOString();
      expect(
        verificarSeEhCortesia({
          assinaturaAtiva: true,
          plano: 'pago',
          dataProximaCobranca: futuro
        })
      ).toBe(true);

      expect(
        verificarSeEhCortesia({
          assinaturaAtiva: true,
          isCortesia: true,
          metodoPagamento: 'Cortesia',
          dataProximaCobranca: futuro
        })
      ).toBe(true);
    });

    it('identifica conta paga via Mercado Pago (idPagamento ou subscriptionId) como pagante real', () => {
      const futuro = new Date(Date.now() + 20 * 86400000).toISOString();
      expect(
        verificarSeEhCortesia({
          assinaturaAtiva: true,
          plano: 'pago',
          idPagamento: 123456789,
          origemAssinatura: 'mercadopago',
          dataProximaCobranca: futuro
        })
      ).toBe(false);

      expect(
        verificarSeEhCortesia({
          assinaturaAtiva: true,
          plano: 'pago',
          subscriptionId: 'preapproval_abc123',
          dataProximaCobranca: futuro
        })
      ).toBe(false);
    });
  });

  describe('obterMelhorContaPorEmail', () => {
    it('prioriza conta com assinatura ativa sobre contas em teste', () => {
      const futuro = new Date(Date.now() + 15 * 86400000).toISOString();
      const docs = [
        { id: 'conta_teste', dataCadastro: new Date().toISOString(), assinaturaAtiva: false },
        { id: 'conta_paga', assinaturaAtiva: true, dataProximaCobranca: futuro }
      ];
      const { melhorId } = obterMelhorContaPorEmail(docs);
      expect(melhorId).toBe('conta_paga');
    });
  });
});
