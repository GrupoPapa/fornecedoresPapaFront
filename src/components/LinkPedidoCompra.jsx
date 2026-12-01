import { useState } from 'react'
import Modal from './Modal'
import { ROTULO_STATUS_COMPRA } from '../utils/format'

/** Texto pronto para mandar ao fornecedor, conforme a situacao do pedido. */
function mensagemPadrao(p, link) {
  const ola = p.fornecedorNome ? `Olá, ${p.fornecedorNome}!` : 'Olá!'
  let corpo
  switch (p.status) {
    case 'RASCUNHO':
      corpo = `Segue o link do pedido de compra ${p.numero} no Portal do Fornecedor. `
        + 'Confira os produtos, as quantidades e os preços, ajuste o que precisar e clique em "Enviar para análise":'
      break
    case 'REVISAO':
      corpo = `O pedido de compra ${p.numero} foi devolvido para revisão. `
        + 'Veja as observações no pedido, faça os ajustes e envie novamente:'
      break
    case 'APROVADO':
      corpo = `O pedido de compra ${p.numero} foi aprovado`
        + (p.numSugestaoErp ? ` (sugestão ${p.numSugestaoErp} no WinThor)` : '') + '. Segue o link para consulta:'
      break
    default:
      corpo = `Segue o link do pedido de compra ${p.numero}`
        + ` (${(ROTULO_STATUS_COMPRA[p.status] || p.status || '').toLowerCase()}):`
  }
  return `${ola}\n\n${corpo}\n${link}\n\nPara abrir, entre com o seu usuário do portal.\n\nGrupo Papa - Compras`
}

async function copiarTexto(texto) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(texto)
    return
  }
  // site em http: a area de transferencia moderna nao fica disponivel
  const campo = document.createElement('textarea')
  campo.value = texto
  campo.style.position = 'fixed'
  campo.style.opacity = '0'
  document.body.appendChild(campo)
  campo.select()
  document.execCommand('copy')
  document.body.removeChild(campo)
}

/**
 * Botao (admin) de cada pedido: monta a mensagem com o link direto do pedido para enviar
 * ao fornecedor (e-mail/WhatsApp). O link passa pelo login e cai no pedido.
 */
export default function LinkPedidoCompra({ pedido }) {
  const link = `${window.location.origin}/compras/${pedido.id}`
  return <BotaoLinkMensagem titulo={`Link do pedido ${pedido.numero}`} link={link}
                            gerarMensagem={() => mensagemPadrao(pedido, link)} />
}

/** Link de uma sugestao do Systock: abre a sugestao para o fornecedor (ou o pedido, se ja trazida). */
export function LinkSugestaoSystock({ sugestao: s }) {
  const origem = window.location.origin
  const link = s.importado
    ? `${origem}/compras/${s.importado.pedidoId}`
    : `${origem}/compras?aba=systock&sugestao=${s.idPedido}`
  const ola = s.nomeFornecedor ? `Olá, ${s.nomeFornecedor}!` : 'Olá!'
  const corpo = s.importado
    ? `A sugestão de compra nº ${s.idPedido} já está no portal como o pedido ${s.importado.numero}. Segue o link:`
    : `Temos uma sugestão de compra (nº ${s.idPedido}, ${s.qtdItens} item(ns)) para você no Portal do Fornecedor. `
      + 'Abra o link, confira os itens e clique em "Editar pedido" para ajustar quantidades e preços e enviar para análise:'
  const mensagem = `${ola}\n\n${corpo}\n${link}\n\nPara abrir, entre com o seu usuário do portal.\n\nGrupo Papa - Compras`
  return <BotaoLinkMensagem titulo={`Link da sugestão ${s.idPedido}`} link={link} gerarMensagem={() => mensagem}
                            aviso={s.fornecedorIdPortal ? null
                              : 'Este fornecedor ainda não tem cadastro no portal: cadastre o fornecedor e o usuário dele antes de enviar o link.'} />
}

/** Botao "Link" + janela com a mensagem editavel e as opcoes de copiar. */
export function BotaoLinkMensagem({ titulo, link, gerarMensagem, aviso }) {
  const [texto, setTexto] = useState(null) // null = fechado
  const [copiado, setCopiado] = useState(false)

  async function copiar(t) {
    try {
      await copiarTexto(t)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch {
      setCopiado(false)
    }
  }

  function abrir() {
    const t = gerarMensagem()
    setTexto(t)
    copiar(t)
  }

  return (
    <>
      <button type="button" className="btn-secundario btn-pequeno" onClick={abrir}
              title="Copiar a mensagem com o link para enviar ao fornecedor">
        Link
      </button>
      {texto !== null && (
        <Modal titulo={titulo} aoFechar={() => setTexto(null)}
               rodape={<>
                 <button type="button" className="btn-secundario" onClick={() => setTexto(null)}>Fechar</button>
                 <button type="button" className="btn-secundario" onClick={() => copiar(link)}>Copiar só o link</button>
                 <button type="button" className="btn-primario" onClick={() => copiar(texto)}>
                   {copiado ? 'Copiado!' : 'Copiar mensagem'}
                 </button>
               </>}>
          {aviso && <div className="aviso atencao">{aviso}</div>}
          {copiado && <div className="aviso sucesso">Copiado. É só colar no e-mail ou no WhatsApp do fornecedor.</div>}
          <div className="bloco-mensagem-link">
            <span className="texto-suave">Mensagem (pode editar antes de copiar)</span>
            <textarea className="mensagem-link" rows={10} value={texto} onChange={(e) => setTexto(e.target.value)} />
          </div>
        </Modal>
      )}
    </>
  )
}
