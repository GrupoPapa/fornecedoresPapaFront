import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { authApi } from '../api/servicos'

const AuthContext = createContext(null)

function lerUsuarioSalvo() {
  try {
    const bruto = localStorage.getItem('cfp_usuario')
    return bruto ? JSON.parse(bruto) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(lerUsuarioSalvo)

  const entrar = useCallback(async (usuario, senha) => {
    const dados = await authApi.login(usuario, senha)
    localStorage.setItem('cfp_token', dados.token)
    localStorage.removeItem('cfp_fornecedor_ativo')
    let u = dados.usuario
    // volta no ultimo CNPJ que o usuario usou, se ainda estiver vinculado a ele
    const ultimo = localStorage.getItem(`cfp_fornecedor_usuario_${u.id}`)
    if (ultimo && String(ultimo) !== String(u.fornecedorId) && (u.fornecedores || []).some((f) => String(f.id) === ultimo)) {
      localStorage.setItem('cfp_fornecedor_ativo', ultimo)
      try { u = await authApi.me() } catch { localStorage.removeItem('cfp_fornecedor_ativo') }
    }
    localStorage.setItem('cfp_usuario', JSON.stringify(u))
    setUsuario(u)
    return u
  }, [])

  const sair = useCallback(() => {
    localStorage.removeItem('cfp_token')
    localStorage.removeItem('cfp_usuario')
    localStorage.removeItem('cfp_fornecedor_ativo')
    setUsuario(null)
  }, [])

  const atualizarUsuario = useCallback((novo) => {
    // o backend so aceita CNPJ vinculado: guarda o que ele realmente usou
    if (novo?.fornecedorId && (novo.fornecedores || []).length > 1) {
      localStorage.setItem('cfp_fornecedor_ativo', String(novo.fornecedorId))
    } else {
      localStorage.removeItem('cfp_fornecedor_ativo')
    }
    localStorage.setItem('cfp_usuario', JSON.stringify(novo))
    setUsuario(novo)
  }, [])

  /** Troca o CNPJ em uso e recarrega a tela, para tudo vir do fornecedor escolhido. */
  const trocarFornecedor = useCallback((fornecedorId) => {
    const atual = lerUsuarioSalvo()
    localStorage.setItem('cfp_fornecedor_ativo', String(fornecedorId))
    if (atual?.id) localStorage.setItem(`cfp_fornecedor_usuario_${atual.id}`, String(fornecedorId))
    // sai de telas de um registro (pedido, produto...) que sao do CNPJ anterior
    const secao = window.location.pathname.split('/')[1] || 'pedidos'
    window.location.assign(`/${secao}`)
  }, [])

  const valor = useMemo(() => ({
    usuario,
    autenticado: !!usuario,
    admin: usuario?.perfil === 'ADMIN',
    entrar,
    sair,
    atualizarUsuario,
    trocarFornecedor
  }), [usuario, entrar, sair, atualizarUsuario, trocarFornecedor])

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth precisa estar dentro de AuthProvider')
  return ctx
}
