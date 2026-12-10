import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import InicioPage from './pages/InicioPage'
import BiPage from './pages/BiPage'
import RotaProtegida from './components/RotaProtegida'
import LoginPage from './pages/LoginPage'
import TrocarSenhaPage from './pages/TrocarSenhaPage'
import PedidosPage from './pages/PedidosPage'
import PedidoDetalhePage from './pages/PedidoDetalhePage'
import ProdutosPage from './pages/ProdutosPage'
import ProdutoFormPage from './pages/ProdutoFormPage'
import PedidosCompraPage from './pages/PedidosCompraPage'
import PedidoCompraPage from './pages/PedidoCompraPage'
import FarListaPage from './pages/FarListaPage'
import FarFormPage from './pages/FarFormPage'
import FornecedoresPage from './pages/admin/FornecedoresPage'
import UsuariosPage from './pages/admin/UsuariosPage'
import ImpressaoPedidoPage from './pages/ImpressaoPedidoPage'
import ImpressaoAnaliseSugestaoPage from './pages/ImpressaoAnaliseSugestaoPage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<RotaProtegida><Layout /></RotaProtegida>}>
        <Route path="/inicio" element={<InicioPage />} />
        <Route path="/bi" element={<BiPage />} />
        <Route path="/pedidos" element={<PedidosPage />} />
        <Route path="/pedidos/:id" element={<PedidoDetalhePage />} />
        <Route path="/compras" element={<PedidosCompraPage />} />
        <Route path="/compras/novo" element={<PedidoCompraPage />} />
        <Route path="/compras/:id" element={<PedidoCompraPage />} />
        <Route path="/produtos" element={<ProdutosPage />} />
        <Route path="/produtos/novo" element={<ProdutoFormPage />} />
        <Route path="/produtos/:id" element={<ProdutoFormPage />} />
        <Route path="/far" element={<RotaProtegida somenteFar><FarListaPage /></RotaProtegida>} />
        <Route path="/far/novo" element={<RotaProtegida somenteFar><FarFormPage /></RotaProtegida>} />
        <Route path="/far/:id" element={<RotaProtegida somenteFar><FarFormPage /></RotaProtegida>} />
        <Route path="/admin/fornecedores"
               element={<RotaProtegida somenteAdmin><FornecedoresPage /></RotaProtegida>} />
        <Route path="/admin/usuarios"
               element={<RotaProtegida somenteAdmin><UsuariosPage /></RotaProtegida>} />
      </Route>

      {/* impressao do pedido de compra do WinThor: pagina sem o menu do portal */}
      <Route path="/compras/:id/impressao/:numPed" element={<RotaProtegida><ImpressaoPedidoPage /></RotaProtegida>} />
      <Route path="/admin/systock/:id/analise"
             element={<RotaProtegida somenteAdmin><ImpressaoAnaliseSugestaoPage /></RotaProtegida>} />
      <Route path="/admin/impressao-pedido/:numPed"
             element={<RotaProtegida somenteAdmin><ImpressaoPedidoPage /></RotaProtegida>} />

      <Route path="/trocar-senha" element={
        <RotaProtegida><TrocarSenhaPage /></RotaProtegida>
      } />

      <Route path="/" element={<Navigate to="/inicio" replace />} />
      <Route path="*" element={<Navigate to="/inicio" replace />} />
    </Routes>
  )
}
