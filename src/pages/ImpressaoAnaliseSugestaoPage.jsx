import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { systockApi } from '../api/servicos'
import { mensagemErro } from '../api/http'
import { formatarData, formatarDataHora } from '../utils/format'
import { indicadorPreco } from '../components/SugestoesSystock'
import './ImpressaoPedidoPage.css'

/**
 * Impressao (PDF) da analise de uma sugestao de compra do Systock: por item, codigo, fabrica,
 * descricao, unidade, ultima entrada, estoque disponivel, pedidos pendentes, qtde do Systock,
 * qtde de compra (em branco, para anotar) e preco atual.
 */
export default function ImpressaoAnaliseSugestaoPage() {
  const { id } = useParams()
  const [sugestao, setSugestao] = useState(null)
  const [estoque, setEstoque] = useState(null)
  const [erro, setErro] = useState('')
  const imprimiu = useRef(false)

  useEffect(() => {
    (async () => {
      try {
        const dados = await systockApi.sugestoes({})
        const s = (dados.sugestoes || []).find((x) => String(x.idPedido) === String(id))
        if (!s) {
          setErro(`Sugestão ${id} não encontrada no Systock (ou finalizada há mais de ${dados.diasFinalizados || 90} dias).`)
          return
        }
        setSugestao(s)
        const codigos = (s.itens || []).map((i) => i.codProd).filter(Boolean)
        setEstoque(codigos.length ? await systockApi.estoque(codigos) : { filiais: [], itens: {} })
      } catch (err) {
        setErro(mensagemErro(err, 'Não foi possível montar a análise da sugestão.'))
      }
    })()
  }, [id])

  useEffect(() => {
    if (!sugestao || !estoque) return
    document.title = `analise_sugestao_${sugestao.idPedido}`
    if (!imprimiu.current) {
      imprimiu.current = true
      setTimeout(() => window.print(), 400)
    }
  }, [sugestao, estoque])

  if (erro) return <div className="impressao-barra"><div className="aviso erro">{erro}</div></div>
  if (!sugestao || !estoque) return <div className="impressao-barra"><p>Montando a análise da sugestão {id}...</p></div>

  const itens = sugestao.itens || []
  const est = estoque.itens || {}

  return (
    <>
      <div className="impressao-barra impressao-barra-larga nao-imprimir">
        <span>Análise da sugestão <strong>{sugestao.idPedido}</strong> · use <strong>Salvar como PDF</strong> na janela de impressão.</span>
        <div className="botoes">
          <button type="button" className="btn-primario" onClick={() => window.print()}>Imprimir / Salvar PDF</button>
          <button type="button" className="btn-secundario" onClick={() => window.close()}>Fechar</button>
        </div>
      </div>

      <div className="folha-analise">
        <div className="an-cabecalho">
          <div>
            <div className="an-titulo">Análise de sugestão de compra nº {sugestao.idPedido}</div>
            <div><b>Fornecedor:</b> {sugestao.idFornecedorErp} - {sugestao.nomeFornecedor}</div>
            <div><b>Comprador:</b> {sugestao.usuario || '-'} &nbsp; <b>Abertura:</b> {formatarData(sugestao.dataAbertura)}
              &nbsp; <b>Situação no Systock:</b> {sugestao.statusRotulo}</div>
          </div>
          <div className="an-direita">
            <div>Emitido em {formatarDataHora(new Date().toISOString())}</div>
            <div><b>Estoque das filiais:</b> {(estoque.filiais || []).join(', ') || 'todas'}</div>
          </div>
        </div>

        <table className="an-itens">
          <thead>
            <tr>
              <th>Cód. interno</th>
              <th>Cód. fábrica</th>
              <th className="esq">Descrição</th>
              <th>Und</th>
              <th className="num">Últ. entrada</th>
              <th className="num">Estoque disponível</th>
              <th className="num">Pedidos pendentes</th>
              <th className="num">Qtde. sugestão Systock</th>
              <th className="num an-col-compra">Qtde. sugestão compra</th>
              <th className="num">Preço atual</th>
              <th className="num">Indicador (%)</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((i, n) => {
              const e = est[i.codProd] || {}
              const u = i.ultimaEntrada
              return (
                <tr key={n}>
                  <td><b>{i.codProd || i.idProduto}</b></td>
                  <td>{i.codigoFabrica}</td>
                  <td className="esq">{i.descricao}</td>
                  <td>{e.unidade || i.embalagem}</td>
                  <td className="num">
                    {u ? <>{moeda(u.valorUnitario)}<div className="an-sub">{formatarData(u.data)}</div></> : '-'}
                  </td>
                  <td className="num">{qtd(e.disponivel)}</td>
                  <td className="num">{qtd(e.pedidosPendentes)}</td>
                  <td className="num">{qtd(i.quantidadeSugerida)}</td>
                  <td className="an-col-compra"></td>
                  <td className="num">{moeda(i.preco)}</td>
                  <td className="num">{indic(indicadorPreco(u, i.preco))}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <div className="an-rodape">
          {itens.length} item(ns) · Estoque disponível = estoque − reservado − bloqueado − pendente (WinThor).
          Pedidos pendentes = compras já pedidas e ainda não recebidas.
          Indicador = variação do preço atual sobre o valor da última entrada.
        </div>
      </div>
    </>
  )
}

function indic(v) {
  if (v === null) return '-'
  return `${v > 0 ? '▲ ' : v < 0 ? '▼ ' : ''}${Math.abs(v).toFixed(2).replace('.', ',')}`
}

function qtd(v) {
  if (v === null || v === undefined) return '-'
  return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 })
}

function moeda(v) {
  if (v === null || v === undefined) return '-'
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 4 })
}
