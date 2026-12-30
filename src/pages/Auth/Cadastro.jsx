import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom'; // 🔥 IMPORTAÇÃO CORRIGIDA AQUI
import { createUserWithEmailAndPassword, updateProfile, onAuthStateChanged, signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { doc, setDoc, getDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../../firebaseConfig'; 
import { validarCPF, validarCNPJ } from '../../utils/validadores';
import { normalizarChaveEmail, formatarDataExibicao } from '../../utils/periodoTesteUtils';
import './Auth.css'; 

import logoImage from '../../assets/LOGO_CELEBRE.png';
import { enviarEmailBoasVindasTeste } from '../../utils/emailTrialService';

const Cadastro = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const planoEscolhido = searchParams.get('plano');

  // 🚀 Se o usuário já estiver logado no aparelho, pula cadastro e entra direto (estilo Instagram/Facebook)
  useEffect(() => {
    if (auth.currentUser) {
      navigate('/dashboard', { replace: true });
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        navigate('/dashboard', { replace: true });
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  const [tipoPessoa, setTipoPessoa] = useState('fisica');
  const [nome, setNome] = useState('');
  const [nomeExibicao, setNomeExibicao] = useState(''); 
  const [documento, setDocumento] = useState(''); 
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarConfirmarSenha, setMostrarConfirmarSenha] = useState(false);
  
  const [erro, setErro] = useState('');
  const [loading, setLoading] = useState(false);

  // 🔥 VALIDADOR DE SENHA FORTE EM TEMPO REAL
  const validarSenha = (s) => {
    return {
      tamanho: s.length >= 8,
      maiuscula: /[A-Z]/.test(s),
      minuscula: /[a-z]/.test(s),
      numero: /[0-9]/.test(s),
      especial: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]+/.test(s)
    };
  };

  const criterios = validarSenha(senha);
  const isSenhaForte = Object.values(criterios).every(Boolean);

  const handleNomeChange = (e) => {
    const valor = e.target.value;
    const formatado = valor
      .split(' ')
      .map(palavra => palavra.charAt(0).toUpperCase() + palavra.slice(1).toLowerCase())
      .join(' ');
    setNome(formatado);
  };

  const handleDocumentoChange = (e) => {
    let valor = e.target.value.replace(/\D/g, ""); 
    if (tipoPessoa === 'fisica') {
      if (valor.length <= 11) {
        valor = valor.replace(/(\d{3})(\d)/, "$1.$2");
        valor = valor.replace(/(\d{3})(\d)/, "$1.$2");
        valor = valor.replace(/(\d{3})(\d{1,2})$/, "$1-$2");
      }
    } else {
      if (valor.length <= 14) {
        valor = valor.replace(/^(\d{2})(\d)/, "$1.$2");
        valor = valor.replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3");
        valor = valor.replace(/\.(\d{3})(\d)/, ".$1/$2");
        valor = valor.replace(/(\d{4})(\d)/, "$1-$2");
      }
    }
    setDocumento(valor);
  };

  const handleGoogleCadastro = async () => {
    setErro('');
    setLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      const emailLimpo = user.email ? user.email.toLowerCase().trim() : '';
      const nomeGoogle = user.displayName || emailLimpo.split('@')[0] || 'Novo Assinante';
      const fotoGoogle = user.photoURL || '';

      const userDocRef = doc(db, 'usuarios', user.uid);
      const userDocSnap = await getDoc(userDocRef);

      const emailKey = normalizarChaveEmail(emailLimpo);
      let registroEmailAnterior = null;
      if (emailKey) {
        const regEmailSnap = await getDoc(doc(db, 'registros_emails', emailKey)).catch(() => null);
        if (regEmailSnap && regEmailSnap.exists()) {
          registroEmailAnterior = regEmailSnap.data();
        }
      }

      const dataCriacaoAuth = user.metadata?.creationTime ? new Date(user.metadata.creationTime) : new Date();
      const dataBaseNova = isNaN(dataCriacaoAuth.getTime()) ? new Date() : dataCriacaoAuth;
      const dataCadastroFinalIso = registroEmailAnterior?.dataPrimeiroCadastro || dataBaseNova.toISOString();
      const dataFimCalculada = new Date(dataCadastroFinalIso);
      dataFimCalculada.setDate(dataFimCalculada.getDate() + 7);
      const dataFimTesteFinalIso = registroEmailAnterior?.dataFimTesteOriginal || dataFimCalculada.toISOString();

      let tenantIdFinal = user.uid;
      let nomeFinal = nomeGoogle;
      let roleFinal = 'owner';

      if (!userDocSnap.exists()) {
        const dadosNovos = {
          uid: user.uid,
          tenantId: user.uid,
          email: emailLimpo,
          nomeCompleto: nomeGoogle,
          nomeExibicao: nomeGoogle,
          fotoUrl: fotoGoogle,
          photoURL: fotoGoogle,
          role: 'owner',
          dataCadastro: dataCadastroFinalIso,
          dataFimTeste: dataFimTesteFinalIso,
          planoId: planoEscolhido || 'plano_basico',
          statusConta: 'ativo',
          assinaturaAtiva: false,
          authProvider: 'google.com',
          criadoEm: dataCadastroFinalIso
        };

        await setDoc(userDocRef, dadosNovos, { merge: true });

        await setDoc(doc(db, "configuracoes_empresa", user.uid), {
          nomeEmpresa: nomeGoogle,
          emailContato: emailLimpo,
          criadoEm: serverTimestamp()
        }, { merge: true });

        // 🔒 Grava no cartório permanente de e-mails (anti-burla: excluir e recriar nunca reseta os 7 dias)
        if (emailKey && !registroEmailAnterior) {
          await setDoc(doc(db, 'registros_emails', emailKey), {
            ownerUid: user.uid,
            email: emailLimpo,
            dataPrimeiroCadastro: dataCadastroFinalIso,
            dataFimTesteOriginal: dataFimTesteFinalIso,
            criadoEm: serverTimestamp()
          }).catch(() => {});
        }

        if (!registroEmailAnterior) {
          enviarEmailBoasVindasTeste({
            email: emailLimpo,
            nome: nomeGoogle
          }).catch(errEmail => console.warn("Aviso ao enviar e-mail de boas-vindas do teste:", errEmail));
        }
      } else {
        const existingData = userDocSnap.data();
        tenantIdFinal = existingData.tenantId || user.uid;
        nomeFinal = existingData.nomeExibicao || existingData.nomeCompleto || nomeGoogle;
        roleFinal = existingData.role || 'owner';

        if (fotoGoogle && (!existingData.fotoUrl || !existingData.photoURL)) {
          await setDoc(userDocRef, {
            fotoUrl: existingData.fotoUrl || fotoGoogle,
            photoURL: existingData.photoURL || fotoGoogle,
            authProvider: existingData.authProvider || 'google.com'
          }, { merge: true });
        }
      }

      localStorage.setItem('tenantId', tenantIdFinal);
      localStorage.setItem('funcName', nomeFinal);
      localStorage.setItem('userRole', roleFinal);

      navigate('/dashboard', { replace: true });
    } catch (error) {
      console.error("Erro no cadastro com Google:", error);
      if (error.code === 'auth/popup-closed-by-user') {
        setErro('Cadastro com o Google cancelado.');
      } else {
        setErro('Erro ao cadastrar com o Google. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCadastro = async (e) => {
    e.preventDefault();
    setErro('');

    if (!isSenhaForte) {
      return setErro('Sua senha não cumpre todos os requisitos de segurança.');
    }
    if (senha !== confirmarSenha) {
      return setErro('As senhas não coincidem.');
    }

    const docLimpo = documento.replace(/\D/g, "");
    if (!docLimpo) {
      return setErro('Por favor, preencha o seu CPF ou CNPJ.');
    }

    if (tipoPessoa === 'fisica') {
      if (docLimpo.length !== 11) {
        return setErro('CPF incompleto. O CPF deve conter exatamente 11 dígitos.');
      }
      if (!validarCPF(docLimpo)) {
        return setErro('CPF inválido! Os dígitos informados não conferem com o cálculo oficial da Receita Federal.');
      }
    } else {
      if (docLimpo.length !== 14) {
        return setErro('CNPJ incompleto. O CNPJ deve conter exatamente 14 dígitos.');
      }
      if (!validarCNPJ(docLimpo)) {
        return setErro('CNPJ inválido! Os dígitos informados não conferem com o cálculo oficial da Receita Federal.');
      }
    }

    try {
      setLoading(true);

      // 🔒 ANTI-BURLA PERMANENTE: CPF/CNPJ e E-mail registrados no cartório imutável não podem reiniciar o teste grátis
      const emailLimpo = (email || '').trim().toLowerCase();
      const emailKey = normalizarChaveEmail(emailLimpo);

      const [docSnapCheck, emailSnapCheck] = await Promise.all([
        getDoc(doc(db, 'registros_documentos', docLimpo)),
        emailKey ? getDoc(doc(db, 'registros_emails', emailKey)).catch(() => null) : Promise.resolve(null)
      ]);

      if (docSnapCheck.exists()) {
        const dReg = docSnapCheck.data();
        const dataOrigTxt = dReg?.dataPrimeiroCadastro ? ` (cadastrado em ${formatarDataExibicao(dReg.dataPrimeiroCadastro)})` : '';
        setLoading(false);
        return setErro(`Este CPF/CNPJ já possui registro no Celebre${dataOrigTxt}. O período de teste grátis é único por CPF/CNPJ — faça login na sua conta ou assine um plano para continuar.`);
      }

      const registroEmailAnterior = (emailSnapCheck && emailSnapCheck.exists()) ? emailSnapCheck.data() : null;

      const userCredential = await createUserWithEmailAndPassword(auth, emailLimpo, senha);
      const user = userCredential.user;

      const nomeLimpo = String(nome || '').trim();
      const nomeExibicaoLimpo = (nomeExibicao && !String(nomeExibicao).includes('@'))
        ? String(nomeExibicao).trim()
        : nomeLimpo;

      await updateProfile(user, { displayName: nomeExibicaoLimpo || nomeLimpo });

      localStorage.setItem('tenantId', user.uid);
      localStorage.setItem('funcName', nomeExibicaoLimpo || nomeLimpo);

      const dataAtual = new Date();
      const dataCadastroFinalIso = registroEmailAnterior?.dataPrimeiroCadastro || dataAtual.toISOString();
      const dataFimCalculada = new Date(dataCadastroFinalIso);
      dataFimCalculada.setDate(dataFimCalculada.getDate() + 7);
      const dataFimTesteFinalIso = registroEmailAnterior?.dataFimTesteOriginal || dataFimCalculada.toISOString();

      await setDoc(doc(db, 'usuarios', user.uid), {
        uid: user.uid,
        tenantId: user.uid,
        nomeCompleto: nomeLimpo,
        nomeExibicao: nomeExibicaoLimpo,
        tipoPessoa: tipoPessoa,
        documento: documento,
        email: emailLimpo,
        dataCadastro: dataCadastroFinalIso,
        criadoEm: dataCadastroFinalIso,
        dataFimTeste: dataFimTesteFinalIso,
        role: 'owner',
        planoId: planoEscolhido || 'plano_basico'
      });

      await setDoc(doc(db, "configuracoes_empresa", user.uid), {
        nomeEmpresa: nomeExibicaoLimpo || nomeLimpo,
        documentoEmpresa: documento,
        emailContato: emailLimpo,
        criadoEm: serverTimestamp()
      });

      // 🔒 SALVA REGISTROS IMUTÁVEIS DE CPF/CNPJ E E-MAIL (ANTI-BURLA DEFINITIVO)
      await setDoc(doc(db, 'registros_documentos', docLimpo), {
        ownerUid: user.uid,
        email: emailLimpo,
        dataPrimeiroCadastro: dataCadastroFinalIso,
        dataFimTesteOriginal: dataFimTesteFinalIso,
        criadoEm: serverTimestamp()
      }).catch(() => {});

      if (emailKey && !registroEmailAnterior) {
        await setDoc(doc(db, 'registros_emails', emailKey), {
          ownerUid: user.uid,
          documento: docLimpo,
          dataPrimeiroCadastro: dataCadastroFinalIso,
          dataFimTesteOriginal: dataFimTesteFinalIso,
          criadoEm: serverTimestamp()
        }).catch(() => {});
      }

      // 🔥 E-MAIL DE BOAS-VINDAS OFICIAL (SOMENTE NO 1º CADASTRO INÉDITO)
      if (!registroEmailAnterior) {
        enviarEmailBoasVindasTeste({
          email: emailLimpo,
          nome: nomeExibicaoLimpo || nomeLimpo
        }).catch(errEmail => console.warn("Aviso ao enviar e-mail de boas-vindas do teste:", errEmail));
      }

      navigate('/dashboard'); 
      
    } catch (error) {
      console.error("Erro detalhado no cadastro:", error);
      if (error.code === 'auth/email-already-in-use') {
        setErro('Esse e-mail já está cadastrado. Faça login!');
      } else {
        setErro('Erro ao criar conta. Verifique os dados e tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <main className="auth-main">
        <div className="auth-box">
          
          <div className="auth-logo-wrapper">
            <img src={logoImage} alt="Logotipo Celebre" className="auth-logo-img" />
            <span className="auth-logo-text">Celebre</span>
          </div>
          
          <h2>Crie sua conta ✨</h2>
          <p>Rápido e fácil. 7 dias grátis com acesso TOTAL.</p>
          
          {erro && <div className="auth-erro">{erro}</div>}

          {/* ⚡ BOTÃO OFICIAL CADASTRO COM GOOGLE EM 1 CLIQUE */}
          <button 
            type="button" 
            onClick={handleGoogleCadastro} 
            disabled={loading} 
            className="btn-google"
            style={{ width: '100%', marginBottom: '16px' }}
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google Logo" />
            Cadastrar com Google (1 Clique)
          </button>

          <div className="auth-divider" style={{ marginBottom: '16px' }}>
            <span>ou cadastre com seu e-mail</span>
          </div>
          
          <form onSubmit={handleCadastro} className="auth-form-elements">
            
            <div className="tipo-pessoa-wrapper">
              <label className={`tipo-pessoa-btn ${tipoPessoa === 'fisica' ? 'ativo' : ''}`}>
                <input 
                  type="radio" name="tipoPessoa" value="fisica" checked={tipoPessoa === 'fisica'} 
                  onChange={() => { setTipoPessoa('fisica'); setDocumento(''); }} 
                />
                👤 Pessoa Física
              </label>
              
              <label className={`tipo-pessoa-btn ${tipoPessoa === 'juridica' ? 'ativo' : ''}`}>
                <input 
                  type="radio" name="tipoPessoa" value="juridica" checked={tipoPessoa === 'juridica'} 
                  onChange={() => { setTipoPessoa('juridica'); setDocumento(''); }} 
                />
                🏢 Empresa / MEI
              </label>
            </div>

            <div className="input-group">
              <label>NOME COMPLETO</label>
              <input type="text" name="nomeCompleto" autoComplete="name" value={nome} onChange={handleNomeChange} required />
            </div>

            <div className="input-group">
              <label>
                COMO GOSTARIA DE SER CHAMADO? <span className="label-sub">(NOME DA EMPRESA OU APELIDO)</span>
              </label>
              <input type="text" name="apelidoEmpresa" autoComplete="organization" value={nomeExibicao} onChange={(e) => setNomeExibicao(e.target.value)} required />
            </div>

            <div className="input-group">
              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{tipoPessoa === 'fisica' ? 'CPF' : 'CNPJ'}</span>
                {(() => {
                  const dLimpo = documento.replace(/\D/g, '');
                  if (tipoPessoa === 'fisica' && dLimpo.length === 11) {
                    return validarCPF(dLimpo) ? (
                      <span style={{ color: '#16a34a', fontWeight: '700', fontSize: '0.72rem' }}>✓ CPF Válido</span>
                    ) : (
                      <span style={{ color: '#ef4444', fontWeight: '700', fontSize: '0.72rem' }}>✗ CPF Inválido</span>
                    );
                  }
                  if (tipoPessoa === 'juridica' && dLimpo.length === 14) {
                    return validarCNPJ(dLimpo) ? (
                      <span style={{ color: '#16a34a', fontWeight: '700', fontSize: '0.72rem' }}>✓ CNPJ Válido</span>
                    ) : (
                      <span style={{ color: '#ef4444', fontWeight: '700', fontSize: '0.72rem' }}>✗ CNPJ Inválido</span>
                    );
                  }
                  return null;
                })()}
              </label>
              <input type="text" placeholder={tipoPessoa === 'fisica' ? "000.000.000-00" : "00.000.000/0001-00"} value={documento} onChange={handleDocumentoChange} required />
            </div>

            <div className="input-group">
              <label>E-MAIL</label>
              <input type="email" placeholder="nome@exemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            
            <div className="input-row">
              <div className="input-group">
                <label>SENHA</label>
                <div className="input-with-icon">
                    <input 
                        type={mostrarSenha ? "text" : "password"} 
                        placeholder="••••••••" 
                        value={senha} 
                        onChange={(e) => setSenha(e.target.value)} 
                        required 
                    />
                    <button type="button" className="btn-olhinho" onClick={() => setMostrarSenha(!mostrarSenha)}>
                        <i className={`fas ${mostrarSenha ? "fa-eye-slash" : "fa-eye"}`}></i>
                    </button>
                </div>
              </div>
              <div className="input-group">
                <label>REPETIR SENHA</label>
                <div className="input-with-icon">
                    <input 
                        type={mostrarConfirmarSenha ? "text" : "password"} 
                        placeholder="••••••••" 
                        value={confirmarSenha} 
                        onChange={(e) => setConfirmarSenha(e.target.value)} 
                        required 
                    />
                    <button type="button" className="btn-olhinho" onClick={() => setMostrarConfirmarSenha(!mostrarConfirmarSenha)}>
                        <i className={`fas ${mostrarConfirmarSenha ? "fa-eye-slash" : "fa-eye"}`}></i>
                    </button>
                </div>
              </div>
            </div>

            {/* 🔥 INDICADORES DE SEGURANÇA DA SENHA 🔥 */}
            <div className="senha-criterios">
              <span className="crit-titulo-obrigatorio">Todos os requisitos de senha são obrigatórios:</span>
              <ul>
                <li className={criterios.tamanho ? "crit-ok" : "crit-falha"}>
                  <i className={`fas ${criterios.tamanho ? "fa-check" : "fa-times"}`}></i> 8+ Caracteres
                </li>
                <li className={criterios.maiuscula ? "crit-ok" : "crit-falha"}>
                  <i className={`fas ${criterios.maiuscula ? "fa-check" : "fa-times"}`}></i> Maiúscula
                </li>
                <li className={criterios.minuscula ? "crit-ok" : "crit-falha"}>
                  <i className={`fas ${criterios.minuscula ? "fa-check" : "fa-times"}`}></i> Minúscula
                </li>
                <li className={criterios.numero ? "crit-ok" : "crit-falha"}>
                  <i className={`fas ${criterios.numero ? "fa-check" : "fa-times"}`}></i> Número
                </li>
                <li className={criterios.especial ? "crit-ok" : "crit-falha"}>
                  <i className={`fas ${criterios.especial ? "fa-check" : "fa-times"}`}></i> Especial (!@#)
                </li>
              </ul>
            </div>
            
            <button type="submit" disabled={loading || !isSenhaForte} className="btn-auth">
              {loading ? 'Criando conta...' : 'Começar meu Teste Grátis'}
            </button>

            <p className="auth-terms-note" style={{ fontSize: '0.78rem', color: '#64748b', textAlign: 'center', margin: '14px 0 0', lineHeight: '1.4' }}>
              Ao criar sua conta, você concorda com nossos{' '}
              <Link to="/termos" target="_blank" style={{ color: 'var(--dourado)', fontWeight: '600' }}>Termos de Uso</Link> e{' '}
              <Link to="/privacidade" target="_blank" style={{ color: 'var(--dourado)', fontWeight: '600' }}>Política de Privacidade</Link>.
            </p>
          </form>
          
          <p className="auth-link">
            Já tem uma conta? <Link to="/login">Fazer login</Link>
          </p>
        </div>
      </main>
      
      <aside className="auth-side-panel">
        <div className="side-content">
          <h1>Tudo liberado <br/> por 7 dias.</h1>
          <p>Experimente o potencial máximo do Celebre e descubra por que os maiores profissionais do mercado já não vivem sem ele.</p>
        </div>
      </aside>
    </div>
  );
};

export default Cadastro;