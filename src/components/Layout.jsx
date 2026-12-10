import { useEffect } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { authApi } from '../api/servicos'
import { useAuth } from '../context/AuthContext'
import { formatarCnpj } from '../utils/format'

export default function Layout() {
  const { usuario, admin, sair, atualizarUsuario, trocarFornecedor } = useAuth()
  const vinculados = usuario?.fornecedores || []

  // recarrega o usuario ao abrir o portal: libera/esconde modulos (ex.: FAR) sem novo login
  useEffect(() => {
    authApi.me().then(atualizarUsuario).catch(() => {})
  }, [atualizarUsuario])

  const classe = ({ isActive }) => (isActive ? 'ativo' : undefined)

  return (
    <div className="app">
      <header className="topo">
        <h1><Link to="/inicio" className="marca">Portal do Fornecedor</Link></h1>
        <div className="usuario">
          <div className="identificacao">
            {!admin && vinculados.length > 1 ? (
              <span className="seletor-cnpj">
                <select value={usuario.fornecedorId ?? ''} aria-label="Trocar de CNPJ"
                        title="Trocar de CNPJ"
                        onChange={(e) => e.target.value && trocarFornecedor(e.target.value)}>
                  {vinculados.map((f) => (
                    <option key={f.id} value={f.id} disabled={f.ativo === false}>
                      {f.codErp ? `${f.codErp} - ` : ''}{f.razaoSocial}{f.cnpj ? ` · ${formatarCnpj(f.cnpj)}` : ''}{f.ativo === false ? ' (inativo)' : ''}
                    </option>
                  ))}
                </select>
              </span>
            ) : (
              <span>
                {usuario?.nome}
                {usuario?.fornecedorNome ? ` · ${usuario.fornecedorNome}` : ' · Administrador'}
              </span>
            )}
            {usuario?.fornecedorNome && (usuario.fornecedorCodErp || usuario.fornecedorCnpj) && (
              <span className="dados-fornecedor">
                {!admin && vinculados.length > 1 && usuario?.nome && <>Usuário <strong>{usuario.nome}</strong> · </>}
                {usuario.fornecedorCodErp && <>Cód. <strong>{usuario.fornecedorCodErp}</strong></>}
                {usuario.fornecedorCodErp && usuario.fornecedorCnpj && ' · '}
                {usuario.fornecedorCnpj && <>CNPJ <strong>{formatarCnpj(usuario.fornecedorCnpj)}</strong></>}
              </span>
            )}
          </div>
          <button type="button" className="sair" onClick={sair}>Sair</button>
        </div>
      </header>

      <nav className="menu">
        <NavLink to="/inicio" className={classe}>Início</NavLink>
        <NavLink to="/bi" className={classe}>{admin ? 'B.I.' : 'Indicadores'}</NavLink>
        <NavLink to="/pedidos" className={classe}>Cadastro de produtos</NavLink>
        <NavLink to="/compras" className={classe}>Pedidos de compra</NavLink>
        <NavLink to="/produtos" className={classe}>Todos os produtos</NavLink>
        {usuario?.farHabilitado && <NavLink to="/far" className={classe}>Controle de avarias (FAR)</NavLink>}
        {admin && <NavLink to="/admin/fornecedores" className={classe}>Fornecedores</NavLink>}
        {admin && <NavLink to="/admin/usuarios" className={classe}>Usuários</NavLink>}
        {admin && <NavLink to="/trocar-senha" className={classe}>Minha senha</NavLink>}
      </nav>

      <main className="conteudo">
        <Outlet />
      </main>
    </div>
  )
}
