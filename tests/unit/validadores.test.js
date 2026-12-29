import { describe, it, expect } from 'vitest';
import {
  validarCPF,
  validarCNPJ,
  validarCpfCnpj,
  obterMensagemErroDocumento,
  validarDataNascimento
} from '../../src/utils/validadores';

describe('validadores — CPF, CNPJ e Data de Nascimento', () => {
  describe('validarCPF', () => {
    it('aceita CPFs matematicamente válidos com e sem máscara', () => {
      expect(validarCPF('52998224725')).toBe(true);
      expect(validarCPF('529.982.247-25')).toBe(true);
    });

    it('rejeita CPFs inválidos, sequências repetidas e tamanhos incorretos', () => {
      expect(validarCPF('111.111.111-11')).toBe(false);
      expect(validarCPF('00000000000')).toBe(false);
      expect(validarCPF('52998224726')).toBe(false);
      expect(validarCPF('12345')).toBe(false);
      expect(validarCPF('')).toBe(false);
    });
  });

  describe('validarCNPJ', () => {
    it('aceita CNPJs matematicamente válidos com e sem máscara', () => {
      expect(validarCNPJ('11222333000181')).toBe(true);
      expect(validarCNPJ('11.222.333/0001-81')).toBe(true);
    });

    it('rejeita CNPJs inválidos ou repetidos', () => {
      expect(validarCNPJ('00.000.000/0000-00')).toBe(false);
      expect(validarCNPJ('11.222.333/0001-82')).toBe(false);
      expect(validarCNPJ('112223330001')).toBe(false);
    });
  });

  describe('validarCpfCnpj e obterMensagemErroDocumento', () => {
    it('detecta CPF ou CNPJ automaticamente e retorna null quando válido', () => {
      expect(validarCpfCnpj('529.982.247-25')).toBe(true);
      expect(validarCpfCnpj('11.222.333/0001-81')).toBe(true);
      expect(obterMensagemErroDocumento('529.982.247-25')).toBeNull();
      expect(obterMensagemErroDocumento('11.222.333/0001-81')).toBeNull();
    });

    it('retorna mensagem explicativa para documento incompleto ou inválido', () => {
      expect(obterMensagemErroDocumento('123', 'fisica')).toContain('CPF incompleto');
      expect(obterMensagemErroDocumento('52998224700', 'fisica')).toContain('CPF inválido');
      expect(obterMensagemErroDocumento('112223330001', 'juridica')).toContain('CNPJ incompleto');
    });
  });

  describe('validarDataNascimento', () => {
    it('aceita campo vazio (opcional) e datas reais válidas', () => {
      expect(validarDataNascimento('')).toEqual({ valido: true, preenchido: false });
      expect(validarDataNascimento('1995-08-20')).toEqual({ valido: true, preenchido: true });
      expect(validarDataNascimento('2000-02-29')).toEqual({ valido: true, preenchido: true });
    });

    it('bloqueia datas inexistentes, no futuro, com ano de 5 dígitos ou > 100 anos', () => {
      expect(validarDataNascimento('2001-02-29').valido).toBe(false);
      expect(validarDataNascimento('2020-04-31').valido).toBe(false);
      expect(validarDataNascimento('84255-01-01').valido).toBe(false);
      expect(validarDataNascimento('1890-01-01').valido).toBe(false);

      const futuro = new Date();
      futuro.setFullYear(futuro.getFullYear() + 2);
      const futuroStr = futuro.toISOString().split('T')[0];
      expect(validarDataNascimento(futuroStr)).toMatchObject({ valido: false, motivo: 'futuro' });
    });
  });
});
