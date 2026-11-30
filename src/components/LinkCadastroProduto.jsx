import { useState } from 'react'
import Modal from './Modal'

/**
 * Botao (admin) que mostra e copia o link para o fornecedor comecar o cadastro de produto.
 * O link abre /produtos/novo; se o fornecedor nao estiver logado, passa pelo login e volta
 * direto para o cadastro.
 */
export default function LinkCadastroProduto() {
  const [aberto, setAberto] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const link = `${window.location.origin}/produtos/novo`

  async function copiar() {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(link)
      } else {
        // site em http: a area de transferencia moderna nao fica disponivel
        const campo = document.createElement('textarea')
        campo.value = link
        campo.style.position = 'fixed'
        campo.style.opacity = '0'
        document.body.appendChild(campo)
        campo.select()
        document.execCommand('copy')
        document.body.removeChild(campo)
      }
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch {
      setCopiado(false)
    }
  }

  return (
    <>
      <button type="button" className="btn-secundario" onClick={() => { setAberto(true); copiar() }}
              title="Copia o link para o fornecedor começar o cadastro de produto">
        Link de cadastro de produto
      </button>
      {aberto && (
        <Modal titulo="Link para o fornecedor cadastrar produto" aoFechar={() => setAberto(false)}
               rodape={<>
                 <button type="button" className="btn-secundario" onClick={() => setAberto(false)}>Fechar</button>
                 <button type="button" className="btn-primario" onClick={copiar}>{copiado ? 'Copiado!' : 'Copiar link'}</button>
               </>}>
          {copiado && <div className="aviso sucesso">Link copiado. É só colar no e-mail ou no WhatsApp do fornecedor.</div>}
          <input className="link-cadastro" readOnly value={link} onFocus={(e) => e.target.select()} />
          <p className="texto-suave">
            Ao abrir o link, o fornecedor entra com o login dele e cai direto na tela de <strong>cadastro de produto</strong>.
            Se ele ainda não tiver acesso, crie o usuário em <strong>Usuários</strong> antes de enviar.
          </p>
        </Modal>
      )}
    </>
  )
}
