import { useEffect, useMemo, useState } from 'react'
import { verbasBiApi } from '../api/servicos'
import { mensagemErro } from '../api/http'
import { formatarMoeda } from '../utils/format'

/**
 * Painel de verbas do fornecedor (WinThor), mesmas regras do painel do Portal Grupo Papa / rotina 1809:
 * saldo a receber = debitos (D) - baixas (C); "a aplicar" = valor - aplicado.
 */
export const STATUS_VERBA = {
  A_APURAR: { rotulo: 'A apurar', classe: 'cinza' },
  A_APLICAR: { rotulo: 'A aplicar', classe: 'azul' },
  APLICACAO_PARCIAL: { rotulo: 'Aplicação parcial', classe: 'anil' },
  APLICADA: { rotulo: 'Aplicada', classe: 'ambar' },
  BAIXA_PARCIAL: { rotulo: 'Baixa parcial', classe: 'roxo' },
  BAIXADA: { rotulo: 'Baixada', classe: 'verde' },
  CANCELADA: { rotulo: 'Cancelada', classe: 'vermelho' }
}
const PENDENCIAS = {
  RECEBER_APLICAR: { rotulo: 'Saldo a receber e aplicar', ajuda: 'Verba parada: não foi aplicada nem recebida.' },
  SO_RECEBER: { rotulo: 'Somente saldo a receber', ajuda: 'Já aplicada, o fornecedor ainda não pagou.' },
  SO_APLICAR: { rotulo: 'Somente saldo a aplicar', ajuda: 'Já recebida, nunca aplicada.' },
  SEM_SALDO: { rotulo: 'Sem saldo (encerrada)', ajuda: 'Ciclo completo: aplicada e recebida.' }
}
const COR = { lancado: '#2a6fdb', aplicado: '#e8a33d', baixado: '#5b34a8' }
const POR_PAGINA = 50

function inicioPadrao() {
  return '2026-08-01'
}

function hojeIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function VerbasPainel({ fornecedorId, admin, aoCarregar }) {
  const [periodo, setPeriodo] = useState({ dataInicio: inicioPadrao(), dataFim: hojeIso() })
  const [dados, setDados] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [filtro, setFiltro] = useState({ status: '', pendencia: '', vencidas: false, fornec: '', conta: '', filial: '', texto: '' })
  const [ordem, setOrdem] = useState({ campo: 'emissao', desc: true })
  const [pagina, setPagina] = useState(1)
  const [detalhe, setDetalhe] = useState(null)

  useEffect(() => {
    let vivo = true
    setCarregando(true)
    setErro('')
    const params = { ...periodo }
    if (admin && fornecedorId) params.fornecedorId = fornecedorId
    verbasBiApi.painel(params)
      .then((d) => { if (vivo) { setDados(d); aoCarregar?.(d) } })
      .catch((e) => { if (vivo) { setErro(mensagemErro(e, 'Não foi possível consultar as verbas no WinThor.')); aoCarregar?.(null) } })
      .finally(() => { if (vivo) setCarregando(false) })
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodo, fornecedorId, admin])

  useEffect(() => { setFiltro((f) => ({ ...f, fornec: '', conta: '', filial: '' })) }, [fornecedorId])
  useEffect(() => { setPagina(1) }, [filtro, ordem])

  const verbas = dados?.verbas || []
  const k = dados?.kpis || {}
  const geral = !!dados?.visaoGeral

  const contagemStatus = useMemo(() => {
    const c = {}
    verbas.forEach((v) => { c[v.status] = (c[v.status] || 0) + 1 })
    return c
  }, [verbas])

  const filtradas = useMemo(() => {
    const t = filtro.texto.trim().toUpperCase()
    const r = verbas.filter((v) =>
      (!filtro.status || v.status === filtro.status)
      && (!filtro.pendencia || v.pendencia === filtro.pendencia)
      && (!filtro.vencidas || v.vencida)
      && (!filtro.fornec || String(v.codFornec) === filtro.fornec)
      && (!filtro.conta || String(v.codConta ?? '(nao informado)') === filtro.conta)
      && (!filtro.filial || String(v.codFilial ?? '(nao informado)') === filtro.filial)
      && (!t || [v.numVerba, v.fornecedor, v.codFornec, v.conta, v.tipoVerba, v.historico, v.numPed]
        .some((x) => x != null && String(x).toUpperCase().includes(t))))
    const { campo, desc } = ordem
    return [...r].sort((a, b) => {
      const x = a[campo], y = b[campo]
      const cmp = x == null ? 1 : y == null ? -1 : (typeof x === 'number' ? x - y : String(x).localeCompare(String(y)))
      return desc ? -cmp : cmp
    })
  }, [verbas, filtro, ordem])

  const algumFiltro = filtro.status || filtro.pendencia || filtro.vencidas || filtro.fornec || filtro.conta || filtro.filial || filtro.texto

  function abrirDetalhe(v) {
    setDetalhe({ verba: v, carregando: true })
    verbasBiApi.detalhe(v.numVerba)
      .then((d) => setDetalhe({ verba: v, dados: d }))
      .catch((e) => setDetalhe({ verba: v, erro: mensagemErro(e, 'Não foi possível abrir o detalhe.') }))
  }

  function exportarCsv() {
    const col = ['Filial', 'Verba', 'Cod. fornecedor', 'Fornecedor', 'Tipo', 'Conta', 'Forma pgto', 'Emissão', 'Vencimento',
      'Lançado', 'Aplicado', 'A aplicar', 'Saldo a aplicar (1809)', 'Débito', 'Baixado', 'Saldo a receber', 'Status', 'Pendência',
      'Vencida', 'Histórico']
    const linhas = filtradas.map((v) => [v.codFilial, v.numVerba, v.codFornec, v.fornecedor, v.tipoVerba || v.codTipoVerba,
      v.conta, v.formaPgto, dataBr(v.emissao), dataBr(v.vencimento), v.valor, v.aplicado, v.aAplicar, v.aAplicarBruto,
      v.debito, v.baixado, v.saldo, STATUS_VERBA[v.status]?.rotulo, PENDENCIAS[v.pendencia]?.rotulo || v.pendencia,
      v.vencida ? 'SIM' : 'NAO', v.historico])
    const csv = [col, ...linhas].map((l) => l.map((x) => {
      const s = x == null ? '' : (typeof x === 'number' ? String(x).replace('.', ',') : String(x))
      return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
    }).join(';')).join('\n')
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `verbas_${periodo.dataInicio}_${periodo.dataFim}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const ordenar = (campo) => setOrdem((o) => ({ campo, desc: o.campo === campo ? !o.desc : true }))
  const Th = ({ campo, children, num }) => (
    <th className={`ordenavel ${num ? 'numero' : ''}`} onClick={() => ordenar(campo)} aria-sort={ordem.campo === campo ? (ordem.desc ? 'descending' : 'ascending') : 'none'}>
      {children}<span className="seta-ordem">{ordem.campo === campo ? (ordem.desc ? '▼' : '▲') : '↕'}</span>
    </th>
  )

  return (
    <section className="bi-painel vp" id="verbas">
      <header className="vp-cabecalho">
        <div>
          <h4>Verbas {geral ? '- todos os fornecedores' : 'com a PMC'}</h4>
          <p>Verbas do WinThor emitidas no período{geral ? '' : ', do fornecedor e do grupo dele'}.
            Saldo a receber = verba gerada − baixas (confere com a rotina 1809).</p>
        </div>
        <div className="vp-periodo">
          <label>Emissão de
            <input type="date" value={periodo.dataInicio} max={periodo.dataFim}
                   onChange={(e) => e.target.value && setPeriodo((p) => ({ ...p, dataInicio: e.target.value }))} />
          </label>
          <label>até
            <input type="date" value={periodo.dataFim} min={periodo.dataInicio}
                   onChange={(e) => e.target.value && setPeriodo((p) => ({ ...p, dataFim: e.target.value }))} />
          </label>
          {carregando && <span className="texto-suave">Consultando o WinThor...</span>}
        </div>
      </header>

      {erro && <div className="aviso erro">{erro}</div>}
      {dados?.truncado && <div className="aviso">Mostrando as {dados.limite} verbas mais recentes do período. Reduza o período para ver todas.</div>}

      {dados && (
        <>
          <div className="vp-kpis">
            <div className="vp-kpi azul">
              <small>A aplicar</small>
              <strong>{formatarMoeda(k.vlAAplicar)}</strong>
              <span>{k.qtAAplicar} verba(s) aguardando aplicação · de {formatarMoeda(k.vlLancado)} lançados</span>
            </div>
            <div className="vp-kpi ambar">
              <small>Aplicado</small>
              <strong>{formatarMoeda(k.vlAplicado)}</strong>
              <span>{pct(k.percAplicado)} do lançado · {k.qtAplicadas} verba(s) aplicada(s)</span>
            </div>
            <div className="vp-kpi verde">
              <small>Baixado (recebido)</small>
              <strong>{formatarMoeda(k.vlBaixado)}</strong>
              <span>{pct(k.percBaixado)} do lançado · ainda a receber <b className="texto-erro">{formatarMoeda(k.vlSaldo)}</b></span>
            </div>
            <div className="vp-kpi roxo">
              <small>Saldo a receber</small>
              <strong>{formatarMoeda(k.vlSaldo)}</strong>
              <span>{k.vlVencendo30Dias > 0 ? <>desse saldo, {formatarMoeda(k.vlVencendo30Dias)} vencem em 30 dias</> : 'débitos − baixas (1809)'}</span>
            </div>
          </div>

          {k.qtVencidas > 0 && (
            <div className="vp-alerta">
              <span>⚠ <b>{k.qtVencidas}</b> verba(s) vencida(s) com <b>{formatarMoeda(k.vlVencidas)}</b> ainda a receber do fornecedor.</span>
              <button type="button" className="link-botao" onClick={() => setFiltro((f) => ({ ...f, vencidas: !f.vencidas }))}>
                {filtro.vencidas ? 'Mostrar todas' : 'Ver somente vencidas ›'}
              </button>
            </div>
          )}
          {k.qtParadas > 0 && (
            <div className="vp-alerta suave">
              <span><b>{k.qtParadas}</b> verba(s) parada(s) (nem aplicadas nem recebidas), {formatarMoeda(k.vlParadas)}
                {k.diasParadaMax > 0 && <> · a mais antiga há {k.diasParadaMax} dias</>}.</span>
              <button type="button" className="link-botao"
                      onClick={() => setFiltro((f) => ({ ...f, pendencia: f.pendencia === 'RECEBER_APLICAR' ? '' : 'RECEBER_APLICAR' }))}>
                {filtro.pendencia === 'RECEBER_APLICAR' ? 'Mostrar todas' : 'Ver paradas ›'}
              </button>
            </div>
          )}

          <div className="vp-chips" role="group" aria-label="Filtrar por status">
            <button type="button" className={`vp-chip ${!filtro.status ? 'ativo' : ''}`}
                    onClick={() => setFiltro((f) => ({ ...f, status: '' }))}>Todos <b>{verbas.length}</b></button>
            {Object.entries(STATUS_VERBA).filter(([s]) => contagemStatus[s]).map(([s, m]) => (
              <button key={s} type="button" className={`vp-chip ${filtro.status === s ? 'ativo' : ''}`}
                      onClick={() => setFiltro((f) => ({ ...f, status: f.status === s ? '' : s }))}>
                <i className={`ponto ${m.classe}`} />{m.rotulo} <b>{contagemStatus[s]}</b>
              </button>
            ))}
            <select value={filtro.pendencia} onChange={(e) => setFiltro((f) => ({ ...f, pendencia: e.target.value }))}
                    aria-label="Pendência (filtro da 1809)" title="Mesmo filtro 'Verbas' da rotina 1809">
              <option value="">Pendência (1809): todas</option>
              {Object.entries(PENDENCIAS).map(([p, m]) => (
                <option key={p} value={p}>{m.rotulo} ({k.contagemPendencia?.[p] || 0})</option>
              ))}
            </select>
          </div>

          <div className={`bi-grade ${geral ? 'bi-3' : 'bi-2'}`}>
            <div className="vp-caixa">
              <h5>Valor por status</h5>
              <BarrasStatus itens={dados.porStatus || []} ativo={filtro.status}
                            aoClicar={(s) => setFiltro((f) => ({ ...f, status: f.status === s ? '' : s }))} />
            </div>
            {geral && (
              <div className="vp-caixa">
                <h5>Top 10 fornecedores</h5>
                <BarrasGrupo itens={dados.porFornecedor || []} ativo={filtro.fornec} series={['valor', 'baixado']}
                             aoClicar={(c) => setFiltro((f) => ({ ...f, fornec: f.fornec === c ? '' : c }))} />
              </div>
            )}
            <div className="vp-caixa">
              <h5>Ciclo por filial</h5>
              <BarrasGrupo itens={(dados.porFilial || []).map((x) => ({ ...x, label: `Filial ${x.label}` }))}
                           ativo={filtro.filial} series={['valor', 'aplicado', 'baixado']}
                           aoClicar={(c) => setFiltro((f) => ({ ...f, filial: f.filial === c ? '' : c }))} />
            </div>
          </div>

          <div className="bi-grade bi-2">
            <div className="vp-caixa">
              <h5>Por tipo de verba</h5>
              <TabelaGrupo itens={dados.porTipo || []} />
            </div>
            <div className="vp-caixa">
              <h5>Top 10 contas gerenciais</h5>
              <TabelaGrupo itens={dados.porConta || []} ativo={filtro.conta}
                           aoClicar={(c) => setFiltro((f) => ({ ...f, conta: f.conta === c ? '' : c }))} />
            </div>
          </div>

          <div className="vp-caixa">
            <div className="vp-tabela-topo">
              <h5>Detalhamento das verbas</h5>
              <div className="vp-tabela-acoes">
                {algumFiltro && (
                  <button type="button" className="btn-secundario btn-pequeno"
                          onClick={() => setFiltro({ status: '', pendencia: '', vencidas: false, fornec: '', conta: '', filial: '', texto: '' })}>
                    Limpar filtros
                  </button>
                )}
                <input type="search" placeholder="Filtrar na tabela..." value={filtro.texto}
                       onChange={(e) => setFiltro((f) => ({ ...f, texto: e.target.value }))} />
                <span className="vp-contagem">{filtradas.length}</span>
                <button type="button" className="btn-secundario btn-pequeno" onClick={exportarCsv} disabled={!filtradas.length}>
                  Exportar CSV
                </button>
              </div>
            </div>
            <div className="vp-rolagem">
              <table className="bi-tabela vp-tabela">
                <thead>
                  <tr>
                    <Th campo="codFilial">Filial</Th>
                    <Th campo="numVerba" num>Nº verba</Th>
                    {geral && <Th campo="fornecedor">Fornecedor</Th>}
                    <Th campo="conta">Tipo / conta</Th>
                    <Th campo="emissao">Emissão</Th>
                    <Th campo="vencimento">Vencto.</Th>
                    <Th campo="valor" num>Lançado</Th>
                    <Th campo="aplicado" num>Aplicado</Th>
                    <Th campo="aAplicar" num>A aplicar</Th>
                    <Th campo="aAplicarBruto" num>S. aplicar (1809)</Th>
                    <Th campo="baixado" num>Baixado</Th>
                    <Th campo="saldo" num>Saldo</Th>
                    <Th campo="status">Status</Th>
                    <th aria-label="Detalhe" />
                  </tr>
                </thead>
                <tbody>
                  {filtradas.slice(0, pagina * POR_PAGINA).map((v) => (
                    <tr key={v.numVerba} className={v.vencida ? 'vencida' : undefined}>
                      <td><span className="vp-filial">{v.codFilial}</span></td>
                      <td className="numero"><b>{v.numVerba}</b></td>
                      {geral && <td><div className="vp-forn">{v.fornecedor}</div><small className="texto-suave">Código: {v.codFornec}</small></td>}
                      <td>{v.tipoVerba || (v.codTipoVerba != null ? `Tipo ${v.codTipoVerba}` : '—')}
                        <small className="vp-conta">{v.conta}</small></td>
                      <td>{dataBr(v.emissao)}{v.diasParada > 0 && <span className="vp-dias" title="Dias parada (nem aplicada nem recebida)">⏳ {v.diasParada}d</span>}</td>
                      <td>{dataBr(v.vencimento)}
                        {v.vencida && <span className="vp-dias erro" title="Dias vencida">⚠ {v.diasVencida}d</span>}
                        {!v.vencida && v.diasParaVencer != null && v.diasParaVencer <= 30 && v.saldo > 0.01 &&
                          <span className="vp-dias alerta" title="Dias para vencer">{v.diasParaVencer}d</span>}</td>
                      <td className="numero">{moeda(v.valor)}</td>
                      <td className="numero">{moeda(v.aplicado)}<Progresso p={v.percAplicado} cor={COR.aplicado} /></td>
                      <td className="numero">{moeda(v.aAplicar)}</td>
                      <td className="numero texto-suave">{moeda(v.aAplicarBruto)}</td>
                      <td className="numero">{moeda(v.baixado)}<Progresso p={v.percBaixado} cor={COR.baixado} /></td>
                      <td className={`numero ${v.saldo > 0.01 ? 'texto-erro' : 'texto-ok'}`}><b>{moeda(v.saldo)}</b></td>
                      <td><span className={`vp-status ${STATUS_VERBA[v.status]?.classe}`}>{STATUS_VERBA[v.status]?.rotulo || v.status}</span></td>
                      <td><button type="button" className="vp-olho" title="Ver aplicações e movimentos" onClick={() => abrirDetalhe(v)}>👁</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filtradas.length === 0 && <p className="bi-vazio">Nenhuma verba com esses filtros.</p>}
            {filtradas.length > pagina * POR_PAGINA && (
              <button type="button" className="btn-secundario btn-pequeno vp-mais" onClick={() => setPagina((p) => p + 1)}>
                Mostrar mais ({filtradas.length - pagina * POR_PAGINA} restantes)
              </button>
            )}
          </div>
        </>
      )}

      {detalhe && <DetalheVerba detalhe={detalhe} admin={admin} aoFechar={() => setDetalhe(null)} />}
    </section>
  )
}

function BarrasStatus({ itens, ativo, aoClicar }) {
  const total = itens.reduce((s, x) => s + (x.valor || 0), 0) || 1
  if (!itens.length) return <p className="bi-vazio">Sem verbas no período.</p>
  return (
    <ul className="vp-status-barras">
      {itens.map((x) => {
        const m = STATUS_VERBA[x.status] || {}
        return (
          <li key={x.status}>
            <button type="button" className={ativo === x.status ? 'ativo' : ''} onClick={() => aoClicar(x.status)}
                    title={`Saldo a receber: ${formatarMoeda(x.saldo)}`}>
              <span className="rotulo"><i className={`ponto ${m.classe}`} />{m.rotulo || x.status} <small>({x.qt})</small></span>
              <span className="trilho"><span className={`cheio ${m.classe}`} style={{ width: `${(x.valor / total) * 100}%` }} /></span>
              <span className="valor">{formatarMoeda(x.valor)}<small>{Math.round((x.valor / total) * 100)}%</small></span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

const NOME_SERIE = { valor: 'Lançado', aplicado: 'Aplicado', baixado: 'Baixado' }
const COR_SERIE = { valor: COR.lancado, aplicado: COR.aplicado, baixado: COR.baixado }

function BarrasGrupo({ itens, series, ativo, aoClicar }) {
  const max = Math.max(1, ...itens.flatMap((x) => series.map((s) => x[s] || 0)))
  if (!itens.length) return <p className="bi-vazio">Sem verbas no período.</p>
  return (
    <>
      <div className="bi-legenda">{series.map((s) => <span key={s}><i style={{ background: COR_SERIE[s] }} />{NOME_SERIE[s]}</span>)}</div>
      <ul className="vp-grupo">
        {itens.map((x) => (
          <li key={x.chave}>
            <button type="button" className={ativo === x.chave ? 'ativo' : ''} onClick={() => aoClicar(x.chave)}
                    title={series.map((s) => `${NOME_SERIE[s]}: ${formatarMoeda(x[s])}`).join('\n')}>
              <span className="rotulo">{x.label}</span>
              <span className="barras">
                {series.map((s) => (
                  <span key={s} className="linha">
                    <span className="barra" style={{ width: `${((x[s] || 0) / max) * 100}%`, background: COR_SERIE[s] }} />
                    <small>{moedaCurta(x[s])}</small>
                  </span>
                ))}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

function TabelaGrupo({ itens, ativo, aoClicar }) {
  if (!itens.length) return <p className="bi-vazio">Sem verbas no período.</p>
  return (
    <table className="bi-tabela">
      <thead><tr><th>{aoClicar ? 'Conta' : 'Tipo'}</th><th className="numero">Qtd</th><th className="numero">Lançado</th>
        <th className="numero">Aplicado</th><th className="numero">Baixado</th><th className="numero">Saldo</th></tr></thead>
      <tbody>
        {itens.map((x) => (
          <tr key={x.chave} className={ativo === x.chave ? 'linha-ativa' : undefined}>
            <td>{aoClicar
              ? <button type="button" className="link-botao" onClick={() => aoClicar(x.chave)}>{x.label}</button>
              : (x.label === '(nao informado)' ? '(não informado)' : x.label)}</td>
            <td className="numero">{x.qt}</td>
            <td className="numero">{moeda(x.valor)}</td>
            <td className="numero">{moeda(x.aplicado)}</td>
            <td className="numero">{moeda(x.baixado)}</td>
            <td className="numero"><b>{moeda(x.saldo)}</b></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function DetalheVerba({ detalhe, admin, aoFechar }) {
  const v = detalhe.verba
  const d = detalhe.dados
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [aoFechar])
  return (
    <div className="fundo-modal" onClick={aoFechar}>
      <div className="modal vp-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="vp-modal-topo">
          <h3>Verba {v.numVerba} <span className={`vp-status ${STATUS_VERBA[v.status]?.classe}`}>{STATUS_VERBA[v.status]?.rotulo}</span></h3>
          <button type="button" className="btn-secundario btn-pequeno" onClick={aoFechar}>Fechar</button>
        </div>
        <div className="vp-resumo">
          <div><small>Fornecedor</small>{v.codFornec} - {v.fornecedor}</div>
          <div><small>Filial</small>{v.codFilial}</div>
          <div><small>Emissão / vencimento</small>{dataBr(v.emissao)} / {dataBr(v.vencimento)}</div>
          <div><small>Forma de pagamento</small>{v.formaPgto || '-'}{v.qtPedidosVinc > 0 && ` · ${v.qtPedidosVinc} pedido(s) vinculado(s)`}</div>
          <div><small>Lançado</small>{formatarMoeda(v.valor)}</div>
          <div><small>Aplicado</small>{formatarMoeda(v.aplicado)}</div>
          <div><small>Baixado</small>{formatarMoeda(v.baixado)}</div>
          <div><small>Saldo a receber</small><b>{formatarMoeda(v.saldo)}</b></div>
          <div className="largo"><small>Pendência (1809)</small>{PENDENCIAS[v.pendencia]?.rotulo || v.pendencia}</div>
          {v.historico && <div className="largo"><small>Histórico</small>{v.historico}</div>}
        </div>
        {detalhe.carregando && <p className="texto-suave">Carregando...</p>}
        {detalhe.erro && <div className="aviso erro">{detalhe.erro}</div>}
        {d && (
          <>
            <ListaRegistros titulo="Aplicações (PCAPLICVERBA)" linhas={d.aplicacoes} />
            <ListaRegistros titulo="Movimentos da conta corrente (PCMOVCRFOR) - D = verba gerada, C = baixa" linhas={d.movimentos} />
            {admin && <ListaRegistros titulo="Auditoria (PCLOGVERBA)" linhas={d.logs} />}
          </>
        )}
      </div>
    </div>
  )
}

function ListaRegistros({ titulo, linhas }) {
  const cols = linhas?.length ? Object.keys(linhas[0]) : []
  return (
    <div className="vp-registros">
      <h5>{titulo}</h5>
      {!linhas?.length ? <p className="bi-vazio">Nenhum registro.</p> : (
        <div className="vp-rolagem">
          <table className="bi-tabela">
            <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>
              {linhas.map((l, i) => (
                <tr key={i}>{cols.map((c) => <td key={c}>{celula(l[c])}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function celula(x) {
  if (x == null) return ''
  if (typeof x === 'number') return x.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
  const s = String(x)
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const [dt, h] = s.split('T')
    const hora = h.slice(0, 5)
    return `${dataBr(dt)}${hora !== '00:00' ? ` ${hora}` : ''}`
  }
  return s
}

function Progresso({ p, cor }) {
  return <span className="vp-progresso"><span style={{ width: `${Math.min(100, Math.max(0, p || 0))}%`, background: cor }} /></span>
}

function dataBr(iso) {
  if (!iso) return '-'
  const [a, m, d] = String(iso).slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

function moeda(v) {
  return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function moedaCurta(v) {
  const n = Number(v) || 0
  if (n >= 1e6) return `${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
  if (n >= 1e3) return `${(n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`
  return n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })
}

function pct(v) {
  return `${Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
}

