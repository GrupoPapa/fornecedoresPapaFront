import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { biApi, fornecedoresApi } from '../api/servicos'
import { mensagemErro } from '../api/http'
import { useAuth } from '../context/AuthContext'
import {
  formatarDataHora, formatarMoeda, ROTULO_EVENTO_COMPRA, ROTULO_STATUS, ROTULO_STATUS_COMPRA, ROTULO_STATUS_FAR
} from '../utils/format'

const PERIODOS = [30, 90, 180, 365]
const COR_A = '#2a6fdb'
const COR_B = '#d1700f'
/** No B.I.: antes da aprovacao e cotacao; aprovada vira pedido. */
const ROTULO_BI_COMPRA = {
  RASCUNHO: 'Cotação aberta',
  REVISAO: 'Cotação devolvida p/ revisão',
  EM_ANALISE: 'Cotação em análise',
  AGUARDANDO_DIRETORIA: 'Cotação com a diretoria',
  DIVERGENCIA: 'Cotação com divergência',
  APROVADO: 'Pedido aprovado',
  REPROVADO: 'Cotação reprovada',
  CANCELADO: 'Cancelada'
}
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** B.I. do portal: fornecedor ve os indicadores do CNPJ dele; admin ve tudo (ou um fornecedor). */
export default function BiPage() {
  const { usuario, admin } = useAuth()
  const [dias, setDias] = useState(90)
  const [fornecedorId, setFornecedorId] = useState('')
  const [fornecedores, setFornecedores] = useState([])
  const [dados, setDados] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!admin) return
    fornecedoresApi.todos().then(setFornecedores).catch(() => setFornecedores([]))
  }, [admin])

  useEffect(() => {
    let vivo = true
    setCarregando(true)
    setErro('')
    const params = { dias }
    if (admin && fornecedorId) params.fornecedorId = fornecedorId
    biApi.indicadores(params)
      .then((d) => { if (vivo) setDados(d) })
      .catch((err) => { if (vivo) setErro(mensagemErro(err, 'Não foi possível carregar os indicadores.')) })
      .finally(() => { if (vivo) setCarregando(false) })
    return () => { vivo = false }
  }, [dias, fornecedorId, admin])

  const fornecedoresOrdenados = useMemo(
    () => [...fornecedores].sort((a, b) => (a.razaoSocial || '').localeCompare(b.razaoSocial || '')), [fornecedores])

  const d = dados || {}
  const c = d.compras || {}
  const p = d.produtos || {}
  const f = d.far
  const pr = d.precos || {}
  const visaoGeral = admin && !fornecedorId
  const cot = d.cotacoes || {}
  const st = d.systock || {}
  const systockAbertas = (st.quantidade || 0) + (cot.abertas?.doSystock || 0)
  const abertasTotal = (st.quantidade || 0) + (cot.abertas?.quantidade || 0)

  return (
    <div className="bi">
      <div className="cabecalho-pagina">
        <div>
          <h2>{admin ? 'B.I. - Indicadores do portal' : 'Meus indicadores'}</h2>
          <p className="subtitulo">
            {admin
              ? (visaoGeral ? 'Visão geral de todos os fornecedores.' : 'Indicadores do fornecedor selecionado.')
              : <>Resumo do relacionamento de <b>{usuario?.fornecedorNome}</b> com a PMC.</>}
            {dados?.inicio && <> Período: desde {formatarDataBr(dados.inicio)}.</>}
          </p>
        </div>
      </div>

      <div className="bi-filtros">
        <div className="bi-periodos" role="group" aria-label="Período">
          {PERIODOS.map((n) => (
            <button key={n} type="button" className={n === dias ? 'ativo' : ''} onClick={() => setDias(n)}>
              {n === 365 ? '12 meses' : `${n} dias`}
            </button>
          ))}
        </div>
        {admin && (
          <select value={fornecedorId} onChange={(e) => setFornecedorId(e.target.value)} aria-label="Fornecedor">
            <option value="">Todos os fornecedores</option>
            {fornecedoresOrdenados.map((x) => (
              <option key={x.id} value={x.id}>{x.codFornecedorErp ? `${x.codFornecedorErp} - ` : ''}{x.razaoSocial}</option>
            ))}
          </select>
        )}
        {carregando && <span className="texto-suave">Atualizando...</span>}
      </div>

      {erro && <div className="aviso erro">{erro}</div>}
      {(d.avisos || []).length > 0 && <div className="aviso">{d.avisos.join(' ')}</div>}

      {dados && (
        <>
          <div className="bi-destaques">
            <Destaque cor="laranja" icone="prancheta" titulo="Cotações abertas"
                      valor={num(abertasTotal)}
                      detalhe={admin ? 'com os fornecedores, sem envio ainda' : 'esperando você preencher e enviar'}
                      selo={systockAbertas > 0 ? `${num(systockAbertas)} do Systock` : null}
                      para={(st.quantidade || 0) > 0 ? '/compras?aba=systock' : '/compras?status=RASCUNHO'} />
            <Destaque cor="azul" icone="relogio" titulo="Cotações em análise"
                      valor={num(cot.emAnalise?.quantidade)}
                      detalhe={`${formatarMoeda(cot.emAnalise?.valor)} aguardando aprovação`}
                      selo={cot.emAnalise?.doSystock > 0 ? `${num(cot.emAnalise.doSystock)} do Systock` : null}
                      para="/compras?status=EM_ANALISE" />
            <Destaque cor="verde" icone="carrinho" titulo="Pedidos aprovados"
                      valor={formatarMoeda(c.valorAprovadoPeriodo)}
                      detalhe={`${num(c.aprovadosPeriodo)} pedido(s) no período`}
                      para="/compras?status=APROVADO" />
            {d.verba ? (
              <Destaque cor="roxo" icone="carteira" titulo="Verba a receber"
                        valor={d.verba.saldoAReceber != null ? formatarMoeda(d.verba.saldoAReceber) : '-'}
                        detalhe={d.verba.vencendo30Dias > 0 ? `${formatarMoeda(d.verba.vencendo30Dias)} vencem em 30 dias`
                          : `${num(d.verba.quantidadeComSaldo)} verba(s) com saldo`}
                        ancora="#verba" />
            ) : (
              <Destaque cor="roxo" icone="caixa" titulo={admin ? 'Produtos aguardando análise' : 'Produtos aprovados'}
                        valor={num(admin ? p.porStatus?.ENVIADO : p.porStatus?.APROVADO)}
                        detalhe={admin ? `${num(p.enviadosPeriodo)} enviado(s) no período` : `de ${num(p.total)} cadastrado(s)`}
                        para={admin ? '/pedidos?status=ENVIADO' : '/produtos'} />
            )}
          </div>

          <div className="bi-fluxo" aria-hidden="true">
            <span>Cotação aberta</span><i>→</i><span>Cotação em análise</span><i>→</i><span>Pedido aprovado</span><i>→</i><span>WinThor</span>
          </div>

          <div className="bi-grade bi-2">
            <Painel titulo="Cotações abertas" nota={admin ? 'Com os fornecedores: ainda não enviadas para análise.'
              : 'Preencha e envie para análise. Depois de aprovada, a cotação vira pedido.'}>
              <ListaCotacoes
                itens={[
                  ...(st.lista || []).map((x) => ({
                    chave: `s${x.idSystock}`, systock: true, titulo: `Sugestão ${x.idSystock}`,
                    situacao: 'Não iniciada', sub: `${x.status || ''}${x.itens ? ` · ${x.itens} item(ns)` : ''}`,
                    valor: x.valor, data: x.dataAbertura, fornecedor: admin ? x.fornecedor : null,
                    para: `/compras?aba=systock&sugestao=${x.idSystock}`, acao: admin ? 'Abrir' : 'Começar'
                  })),
                  ...(cot.abertas?.lista || []).map((x) => ({
                    chave: `c${x.id}`, systock: !!x.systockId, titulo: `Cotação ${x.numero || x.id}`,
                    situacao: x.status === 'REVISAO' ? 'Devolvida para revisão' : 'Em digitação',
                    alerta: x.status === 'REVISAO', sub: `${x.itens} item(ns)${x.systockId ? ` · Systock ${x.systockId}` : ''}`,
                    valor: x.valor, data: x.data, fornecedor: admin ? x.fornecedor : null,
                    para: `/compras/${x.id}`, acao: x.status === 'REVISAO' ? 'Revisar' : 'Continuar'
                  }))
                ]}
                vazio="Nenhuma cotação aberta. Tudo enviado!"
                total={abertasTotal} verTodas={(st.quantidade || 0) > 0 ? '/compras?aba=systock' : '/compras?status=RASCUNHO'} />
              {st.aviso && <p className="bi-nota">{st.aviso}</p>}
            </Painel>
            <Painel titulo="Cotações em análise" nota="Enviadas e aguardando a aprovação da PMC.">
              <ListaCotacoes
                itens={(cot.emAnalise?.lista || []).map((x) => ({
                  chave: `c${x.id}`, systock: !!x.systockId, titulo: `Cotação ${x.numero || x.id}`,
                  situacao: x.status === 'AGUARDANDO_DIRETORIA' ? 'Com a diretoria'
                    : x.status === 'DIVERGENCIA' ? 'Divergência de cadastro' : 'Em análise',
                  alerta: x.status === 'DIVERGENCIA', sub: `${x.itens} item(ns)${x.systockId ? ` · Systock ${x.systockId}` : ''}`,
                  valor: x.valor, data: x.data, fornecedor: admin ? x.fornecedor : null,
                  para: `/compras/${x.id}`, acao: admin ? 'Analisar' : 'Ver'
                }))}
                vazio="Nenhuma cotação em análise."
                total={cot.emAnalise?.quantidade} verTodas="/compras?status=EM_ANALISE" />
            </Painel>
          </div>

          {d.verba && (
            <div id="verba">
              <Painel titulo="Verba com a PMC" nota="Verbas do fornecedor e do grupo dele no WinThor. Saldo = valor da verba − aplicado (estornos voltam ao saldo).">
                {d.verba.aviso && <p className="bi-nota">{d.verba.aviso}</p>}
                <div className="bi-verba-resumo">
                  <div className="principal">
                    <small>Saldo a receber</small>
                    <strong>{formatarMoeda(d.verba.saldoAReceber)}</strong>
                    <span className="bi-verba-nota">verbas não vencidas: valor − aplicado</span>
                  </div>
                  <div className="parte">
                    <small>↳ desse saldo, vence em até 30 dias</small>
                    <strong className={d.verba.vencendo30Dias > 0 ? 'atencao' : ''}>{formatarMoeda(d.verba.vencendo30Dias)}</strong>
                  </div>
                  <div className="parte">
                    <small>↳ desse saldo, em mercadoria (bonificação)</small>
                    <strong>{formatarMoeda(d.verba.emMercadoria)}</strong>
                  </div>
                  <div className="fora">
                    <small>Vencida com saldo <em>(fora do total)</em></small>
                    <strong className={d.verba.vencida > 0 ? 'critico' : ''}>{formatarMoeda(d.verba.vencida)}</strong>
                  </div>
                </div>
                <p className="bi-nota">
                  Lançado no período: <b>{formatarMoeda(d.verba.lancadaPeriodo)}</b>
                  {d.verba.aApurar > 0 && <> · <b>{d.verba.aApurar}</b> verba(s) com valor ainda a apurar (sem saldo definido)</>}
                </p>
                {(d.verba.verbas || []).length === 0 ? <Vazio texto="Nenhuma verba com saldo." /> : (
                  <table className="bi-tabela">
                    <thead><tr><th>Verba</th><th>Forma</th><th>Emissão</th><th>Vencimento</th>
                      <th className="numero">Valor</th><th className="numero">Aplicado</th><th className="numero">Saldo</th></tr></thead>
                    <tbody>
                      {d.verba.verbas.map((v) => (
                        <tr key={v.numVerba}>
                          <td><b>{v.numVerba}</b>
                            {v.situacao === 'A_APURAR' && <span className="bi-cot-situacao">a apurar</span>}
                            {v.situacao === 'PARCIAL' && <span className="bi-cot-situacao">parcial</span>}
                            {v.historico && <div className="bi-mov-desc">{v.historico}</div>}</td>
                          <td>{v.mercadoria ? 'Mercadoria' : formaPgto(v.formaPgto)}</td>
                          <td>{v.emissao ? formatarDataBr(v.emissao) : '-'}</td>
                          <td>{v.vencimento ? formatarDataBr(v.vencimento) : '-'}
                            {v.situacao === 'VENCIDA' && <span className="etiqueta REPROVADO" style={{ marginLeft: 6 }}>vencida</span>}</td>
                          <td className="numero">{v.situacao === 'A_APURAR' ? 'a apurar' : formatarMoeda(v.valor)}</td>
                          <td className="numero">{v.aplicado != null ? formatarMoeda(v.aplicado) : '-'}</td>
                          <td className="numero"><b>{v.saldo != null ? formatarMoeda(v.saldo) : '-'}</b></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {d.verba.quantidadeComSaldo > (d.verba.verbas || []).length && (
                  <p className="bi-nota">Mostrando {d.verba.verbas.length} de {d.verba.quantidadeComSaldo} verbas com saldo.</p>
                )}
              </Painel>
            </div>
          )}

          <div className="bi-kpis">
            {d.verba && (
              <Kpi icone="caixa" titulo={admin ? 'Produtos aguardando análise' : 'Produtos aprovados'}
                   valor={num(admin ? p.porStatus?.ENVIADO : p.porStatus?.APROVADO)}
                   detalhe={admin ? `${num(p.enviadosPeriodo)} enviado(s) no período` : `de ${num(p.total)} cadastrado(s)`}
                   para={admin ? '/pedidos?status=ENVIADO' : '/produtos'} />
            )}
            {!(admin && !d.verba) && (
              <Kpi icone="relogio" titulo="Cadastros de produtos em análise" valor={num(p.porStatus?.ENVIADO)}
                   detalhe="enviados, aguardando a análise da PMC" para="/pedidos?status=ENVIADO" />
            )}
            <Kpi icone="prancheta" titulo="Cadastros em digitação" valor={num(p.porStatus?.RASCUNHO)}
                 detalhe={p.porStatus?.REPROVADO ? `ainda não enviados · ${num(p.porStatus.REPROVADO)} devolvido(s) p/ correção`
                   : 'ainda não enviados para análise'} para="/pedidos?status=ABERTO" />
            {f && <Kpi icone="alerta" titulo="FAR em aberto" valor={num(f.abertas)}
                        detalhe={`${num(f.registradasPeriodo)} registrada(s) no período`} para="/far" />}
            {visaoGeral && d.acessos && (
              <Kpi icone="pessoas" titulo="Fornecedores que acessaram"
                   valor={`${num(d.acessos.usuariosQueAcessaram)} / ${num(d.acessos.usuariosFornecedor)}`}
                   detalhe={`usuários no período · ${num(d.acessos.fornecedoresAtivos)} fornecedores ativos`} />
            )}
          </div>

          <div className="bi-grade bi-2">
            <Painel titulo="Valor de pedidos aprovados por mês" nota="Últimos 12 meses, pela data da aprovação da cotação.">
              <Barras dados={(d.mensal || []).map((m) => ({ rotulo: rotuloMes(m.mes), valores: [Number(m.valorAprovado || 0)] }))}
                      series={[{ nome: 'Valor aprovado', cor: COR_A }]} formato={moedaCurta} formatoDica={(v) => formatarMoeda(v)} />
            </Painel>
            <Painel titulo="Envios por mês" nota="Últimos 12 meses.">
              <Barras dados={(d.mensal || []).map((m) => ({ rotulo: rotuloMes(m.mes), valores: [m.comprasEnviadas || 0, m.produtosEnviados || 0] }))}
                      series={[{ nome: 'Cotações enviadas', cor: COR_A }, { nome: 'Produtos', cor: COR_B }]} formato={num} />
            </Painel>
          </div>

          <div className="bi-grade bi-2">
            <Painel titulo="Cotações e pedidos por situação" nota="Todos, quantidade e valor.">
              <BarrasH itens={(c.porStatus || [])
                .sort((a, b) => b.quantidade - a.quantidade)
                .map((s) => ({ rotulo: ROTULO_BI_COMPRA[s.status] || ROTULO_STATUS_COMPRA[s.status] || s.status, valor: s.quantidade, extra: formatarMoeda(s.valor),
                  para: `/compras?status=${s.status}` }))} />
            </Painel>
            <Painel titulo="Produtos por situação"
                    nota={p.taxaAprovacao != null ? `Taxa de aprovação no período: ${dec(p.taxaAprovacao, 1)}%` : 'Todos os produtos cadastrados.'}>
              <BarrasH itens={Object.entries(p.porStatus || {}).map(([s, v]) => ({
                rotulo: ROTULO_STATUS[s] || s, valor: v, para: '/produtos'
              }))} />
            </Painel>
          </div>

          <div className="bi-grade bi-2">
            <Painel titulo="Produtos mais comprados" nota="Pedidos aprovados no período, por valor.">
              {(d.topProdutos || []).length === 0 ? <Vazio texto="Nenhum pedido aprovado no período." /> : (
                <TabelaBarra
                  colunas={['Produto', 'Qtde.', 'Valor']}
                  linhas={d.topProdutos.map((t) => ({
                    chave: t.codProd ?? t.descricao,
                    celulas: [<><b>{t.codProd ?? '-'}</b> {t.descricao}</>, `${num(t.quantidade)} ${t.unidade || ''}`, formatarMoeda(t.valor)],
                    valor: Number(t.valor || 0)
                  }))} />
              )}
            </Painel>
            {f ? (
              <Painel titulo="FAR - avarias" nota="Situação de todas as FARs e principais motivos do período.">
                <div className="bi-far-status">
                  {Object.entries(f.porStatus || {}).map(([s, v]) => (
                    <Link key={s} to={`/far?status=${s}`} className={`bi-far-caixa far-${s}`}>
                      <span>{ROTULO_STATUS_FAR[s] || s}</span><strong>{num(v)}</strong>
                    </Link>
                  ))}
                </div>
                <h5 className="bi-subtitulo">Motivos no período</h5>
                {(f.motivos || []).length === 0 ? <Vazio texto="Nenhuma FAR no período." /> : (
                  <BarrasH itens={f.motivos.map((m) => ({ rotulo: m.motivo, valor: m.fars, extra: `${num(m.quantidade)} un.` }))} />
                )}
              </Painel>
            ) : (
              <Painel titulo="Resumo do período">
                <ResumoPeriodo c={c} p={p} />
              </Painel>
            )}
          </div>

          {visaoGeral && (
            <div className="bi-grade bi-2">
              <Painel titulo="Ranking de fornecedores" nota="Valor de pedidos aprovados no período.">
                {(d.rankingFornecedores || []).length === 0 ? <Vazio texto="Nenhum pedido aprovado no período." /> : (
                  <TabelaBarra colunas={['Fornecedor', 'Pedidos', 'Valor']}
                    linhas={d.rankingFornecedores.map((r) => ({
                      chave: r.fornecedorId,
                      celulas: [<button key="b" type="button" className="link-botao" onClick={() => setFornecedorId(String(r.fornecedorId))}
                                        title="Ver os indicadores deste fornecedor">
                        {r.codErp ? `${r.codErp} - ` : ''}{r.fornecedor}</button>, num(r.pedidos), formatarMoeda(r.valor)],
                      valor: Number(r.valor || 0)
                    }))} />
                )}
              </Painel>
              <Painel titulo="Pendências por fornecedor" nota="O que está esperando análise da equipe agora.">
                {(d.pendenciasFornecedores || []).length === 0 ? <Vazio texto="Nenhuma pendência." /> : (
                  <table className="bi-tabela">
                    <thead><tr><th>Fornecedor</th><th className="numero">Produtos</th><th className="numero">Pedidos</th><th className="numero">FAR</th></tr></thead>
                    <tbody>
                      {d.pendenciasFornecedores.map((x) => (
                        <tr key={x.fornecedorId}>
                          <td>{x.codErp ? `${x.codErp} - ` : ''}{x.fornecedor}</td>
                          <td className="numero">{x.produtos || '-'}</td>
                          <td className="numero">{x.compras || '-'}</td>
                          <td className="numero">{x.fars || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Painel>
            </div>
          )}

          <div className={`bi-grade ${visaoGeral ? 'bi-2' : 'bi-1'}`}>
            {visaoGeral && (
              <Painel titulo="Análises por pessoa da equipe" nota="Produtos e pedidos de compra analisados no período.">
                {(d.analistas || []).length === 0 ? <Vazio texto="Nenhuma análise no período." /> : (
                  <table className="bi-tabela">
                    <thead><tr><th>Pessoa</th><th className="numero">Produtos</th><th className="numero">Pedidos de compra</th><th className="numero">Total</th></tr></thead>
                    <tbody>
                      {d.analistas.map((a) => (
                        <tr key={a.nome}><td>{a.nome}</td><td className="numero">{num(a.produtos)}</td>
                          <td className="numero">{num(a.compras)}</td><td className="numero"><b>{num(a.produtos + a.compras)}</b></td></tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {d.acessos?.fornecedoresSemUsuario > 0 && (
                  <p className="bi-nota">{d.acessos.fornecedoresSemUsuario} fornecedor(es) ativo(s) ainda sem usuário de acesso.
                    {' '}<Link to="/admin/usuarios">Criar acessos</Link></p>
                )}
              </Painel>
            )}
            <Painel titulo="Últimas movimentações" nota="Últimos 60 dias.">
              {(d.movimentos || []).length === 0 ? <Vazio texto="Nenhuma movimentação recente." /> : (
                <ul className="bi-movimentos">
                  {d.movimentos.map((m, i) => (
                    <li key={i}>
                      <span className={`bi-mov-tipo ${m.tipo}`}>{m.tipo === 'FAR' ? 'FAR' : 'Compra'}</span>
                      <div>
                        <Link to={m.tipo === 'FAR' ? `/far/${m.id}` : `/compras/${m.id}`}>
                          {m.tipo === 'FAR' ? `FAR ${m.numero || m.id}` : `Pedido ${m.numero || m.id}`}
                        </Link>
                        {' · '}{(m.tipo === 'COMPRA' && ROTULO_EVENTO_COMPRA[m.evento]) || rotuloEvento(m.evento)}
                        {m.fornecedor && <span className="texto-suave"> · {m.fornecedor}</span>}
                        {m.descricao && <div className="bi-mov-desc">{m.descricao}</div>}
                      </div>
                      <time>{formatarDataHora(m.data)}</time>
                    </li>
                  ))}
                </ul>
              )}
            </Painel>
          </div>
        </>
      )}
    </div>
  )
}

function ResumoPeriodo({ c, p }) {
  return (
    <ul className="bi-resumo">
      <li><span>Pedidos de compra criados</span><b>{num(c.criadosPeriodo)}</b></li>
      <li><span>Vindos de sugestão do Systock</span><b>{num(c.doSystockPeriodo)}</b></li>
      <li><span>Aprovados</span><b>{num(c.aprovadosPeriodo)}</b></li>
      <li><span>Ticket médio aprovado</span><b>{c.ticketMedio != null ? formatarMoeda(c.ticketMedio) : '-'}</b></li>
      <li><span>Produtos enviados para análise</span><b>{num(p.enviadosPeriodo)}</b></li>
      <li><span>Produtos aprovados</span><b>{num(p.aprovadosPeriodo)}</b></li>
    </ul>
  )
}

function Destaque({ cor, icone, titulo, valor, detalhe, selo, para, ancora }) {
  const corpo = (
    <>
      <div className="bi-destaque-topo">
        <span className="bi-destaque-icone"><Icone nome={icone} /></span>
        <span className="bi-destaque-titulo">{titulo}</span>
        {(para || ancora) && <span className="bi-destaque-seta">›</span>}
      </div>
      <strong>{valor}</strong>
      <small>{detalhe}</small>
      {selo && <span className="selo-systock">{selo}</span>}
    </>
  )
  if (ancora) return <a href={ancora} className={`bi-destaque cor-${cor}`}>{corpo}</a>
  return para ? <Link to={para} className={`bi-destaque cor-${cor}`}>{corpo}</Link>
    : <div className={`bi-destaque cor-${cor}`}>{corpo}</div>
}

function ListaCotacoes({ itens, vazio, total, verTodas }) {
  if (itens.length === 0) return <Vazio texto={vazio} />
  return (
    <>
      <ul className="bi-cotacoes">
        {itens.slice(0, 8).map((x) => (
          <li key={x.chave}>
            <div className="bi-cot-info">
              <div>
                <b>{x.titulo}</b>
                {x.systock && <span className="selo-systock">Systock</span>}
                <span className={`bi-cot-situacao ${x.alerta ? 'alerta' : ''}`}>{x.situacao}</span>
              </div>
              <small>{x.sub}{x.fornecedor ? ` · ${x.fornecedor}` : ''}{x.data ? ` · ${formatarDataCurta(x.data)}` : ''}</small>
            </div>
            <span className="bi-cot-valor">{x.valor ? formatarMoeda(x.valor) : ''}</span>
            <Link to={x.para} className="btn-secundario btn-pequeno">{x.acao}</Link>
          </li>
        ))}
      </ul>
      {total > itens.slice(0, 8).length && <Link to={verTodas} className="bi-ver-todas">Ver todas ({num(total)}) ›</Link>}
    </>
  )
}

function formaPgto(f) {
  const x = String(f || '').trim().toUpperCase().replace('.', '')
  if (!x) return '-'
  if (x === 'D' || x.startsWith('DIN')) return 'Dinheiro'
  return f
}

function formatarDataCurta(v) {
  const t = String(v).slice(0, 10).split('-')
  return t.length === 3 ? `${t[2]}/${t[1]}/${t[0]}` : ''
}

function Kpi({ icone, titulo, valor, detalhe, para }) {
  const corpo = (
    <>
      <span className="bi-kpi-icone"><Icone nome={icone} /></span>
      <div>
        <span className="bi-kpi-titulo">{titulo}</span>
        <strong>{valor}</strong>
        {detalhe && <small>{detalhe}</small>}
      </div>
    </>
  )
  return para ? <Link to={para} className="bi-kpi clicavel">{corpo}</Link> : <div className="bi-kpi">{corpo}</div>
}

function Painel({ titulo, nota, children }) {
  return (
    <section className="bi-painel">
      <header><h4>{titulo}</h4>{nota && <p>{nota}</p>}</header>
      {children}
    </section>
  )
}

function Vazio({ texto }) {
  return <p className="bi-vazio">{texto}</p>
}

/** Colunas verticais (1 ou 2 series), com dica ao passar o mouse. */
function Barras({ dados, series, formato, formatoDica }) {
  const [foco, setFoco] = useState(null)
  const max = Math.max(1, ...dados.flatMap((x) => x.valores))
  const passos = [1, 0.5, 0]
  const fmtDica = formatoDica || formato
  if (dados.every((x) => x.valores.every((v) => !v))) return <Vazio texto="Sem dados nos últimos 12 meses." />
  return (
    <div className="bi-barras">
      {series.length > 1 && (
        <div className="bi-legenda">
          {series.map((s) => <span key={s.nome}><i style={{ background: s.cor }} />{s.nome}</span>)}
        </div>
      )}
      <div className="bi-barras-area">
        <div className="bi-eixo">
          {passos.map((k) => <span key={k}>{formato(max * k)}</span>)}
        </div>
        <div className="bi-colunas">
          {passos.map((k) => <div key={k} className="bi-grade-linha" style={{ bottom: `calc(20px + ${k} * (100% - 20px))` }} />)}
          {dados.map((x, i) => (
            <div key={i} className={`bi-coluna ${foco === i ? 'foco' : ''} ${i < 2 ? 'dica-esq' : ''} ${i >= dados.length - 2 ? 'dica-dir' : ''} ${i % 2 ? 'rotulo-alt' : ''}`}
                 onMouseEnter={() => setFoco(i)} onMouseLeave={() => setFoco(null)}>
              <div className="bi-coluna-barras">
                {x.valores.map((v, j) => (
                  <div key={j} className="bi-barra" style={{ height: `${(v / max) * 100}%`, background: series[j].cor }} />
                ))}
              </div>
              <span className="bi-coluna-rotulo">{x.rotulo}</span>
              {foco === i && (
                <div className="bi-dica">
                  <b>{x.rotulo}</b>
                  {x.valores.map((v, j) => (
                    <div key={j}><i style={{ background: series[j].cor }} />{series[j].nome}: <b>{fmtDica(v)}</b></div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Barras horizontais com rotulo e valor escritos (cor unica: e magnitude, nao categoria). */
function BarrasH({ itens }) {
  const max = Math.max(1, ...itens.map((i) => Number(i.valor) || 0))
  if (itens.length === 0) return <Vazio texto="Sem dados." />
  return (
    <ul className="bi-barrash">
      {itens.map((i) => {
        const conteudo = (
          <>
            <span className="bi-barrash-rotulo">{i.rotulo}</span>
            <span className="bi-barrash-trilho"><span style={{ width: `${((Number(i.valor) || 0) / max) * 100}%` }} /></span>
            <span className="bi-barrash-valor">{num(i.valor)}{i.extra && <small>{i.extra}</small>}</span>
          </>
        )
        return <li key={i.rotulo}>{i.para ? <Link to={i.para}>{conteudo}</Link> : <div>{conteudo}</div>}</li>
      })}
    </ul>
  )
}

/** Tabela com uma barra de fundo proporcional ao valor da linha. */
function TabelaBarra({ colunas, linhas }) {
  const max = Math.max(1, ...linhas.map((l) => l.valor))
  return (
    <table className="bi-tabela">
      <thead><tr>{colunas.map((c, i) => <th key={c} className={i > 0 ? 'numero' : undefined}>{c}</th>)}</tr></thead>
      <tbody>
        {linhas.map((l) => (
          <tr key={l.chave}>
            {l.celulas.map((c, i) => (
              <td key={i} className={i > 0 ? 'numero' : undefined}>
                {c}
                {i === 0 && <span className="bi-linha-barra"><span style={{ width: `${(l.valor / max) * 100}%` }} /></span>}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function rotuloMes(m) {
  const [a, mm] = (m || '').split('-')
  return `${MESES[Number(mm) - 1] || mm}/${(a || '').slice(2)}`
}

function rotuloEvento(e) {
  if (!e) return ''
  return e.charAt(0) + e.slice(1).toLowerCase().replaceAll('_', ' ')
}

function formatarDataBr(iso) {
  const [a, m, d] = String(iso).split('-')
  return `${d}/${m}/${a}`
}

function num(v) {
  if (v === null || v === undefined || v === '') return '0'
  return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
}

function dec(v, casas) {
  return Number(v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
}

function moedaCurta(v) {
  const n = Number(v) || 0
  if (n >= 1e6) return `R$ ${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  if (n >= 1e3) return `R$ ${(n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mil`
  return `R$ ${n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`
}

function Icone({ nome }) {
  const p = {
    carrinho: <><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M2 3h3l2.5 12h12L22 7H6" /></>,
    relogio: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    caixa: <><path d="M3 7l9-4 9 4-9 4-9-4z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></>,
    raio: <><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" /></>,
    alerta: <><path d="M12 3L2 21h20L12 3z" /><path d="M12 10v5M12 18v.5" /></>,
    prancheta: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3" /></>,
    carteira: <><path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" /><path d="M3 7l12-4 2 4" /><circle cx="16.5" cy="13.5" r="1.2" /></>,
    sistema: <><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3" /><path d="M18 3v4h-4M6 21v-4h4" /></>,
    pessoas: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5" /><circle cx="17" cy="9" r="2.5" /><path d="M16.5 14.5c2.6.2 4.4 2 5 5" /></>
  }[nome]
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8"
         strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{p}</svg>
  )
}
