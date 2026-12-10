import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { comprasApi, farApi, pedidosApi, produtosApi } from '../api/servicos'
import { useAuth } from '../context/AuthContext'
import { formatarCnpj } from '../utils/format'

/**
 * Pagina inicial: cards que levam a cada parte do portal, com o que precisa de atencao
 * e um passo a passo do processo. Conteudo diferente para fornecedor e administrador.
 */
export default function InicioPage() {
  const { usuario, admin } = useAuth()
  const far = !!usuario?.farHabilitado
  const [totais, setTotais] = useState(null)

  useEffect(() => {
    let vivo = true
    const conta = (api, status) => api.listar({ status, pagina: 0, tamanho: 1 }).then((r) => r.totalElementos ?? 0)
    const pedidos = {
      pedidosEnviados: conta(pedidosApi, 'ENVIADO'),
      pedidosDevolvidos: conta(pedidosApi, 'REPROVADO'),
      pedidosAbertos: conta(pedidosApi, 'ABERTO'),
      comprasAnalise: conta(comprasApi, 'EM_ANALISE'),
      comprasDiretoria: conta(comprasApi, 'AGUARDANDO_DIRETORIA'),
      comprasDivergencia: conta(comprasApi, 'DIVERGENCIA'),
      comprasRevisao: conta(comprasApi, 'REVISAO'),
      comprasDigitacao: conta(comprasApi, 'RASCUNHO'),
      produtos: produtosApi.resumo()
    }
    if (far) {
      pedidos.farAnalise = conta(farApi, 'EM_ANALISE')
      pedidos.farPendente = conta(farApi, 'PENDENTE_INFORMACOES')
    }
    const chaves = Object.keys(pedidos)
    Promise.allSettled(Object.values(pedidos)).then((res) => {
      if (!vivo) return
      const t = {}
      res.forEach((r, i) => { t[chaves[i]] = r.status === 'fulfilled' ? r.value : null })
      setTotais(t)
    })
    return () => { vivo = false }
  }, [far, usuario?.fornecedorId])

  const t = totais || {}
  const primeiroNome = (usuario?.nome || '').split(' ')[0]

  const atencao = admin
    ? [
        { n: t.pedidosEnviados, texto: 'cadastro(s) de produtos aguardando análise', para: '/pedidos?status=ENVIADO' },
        { n: t.comprasAnalise, texto: 'pedido(s) de compra em análise', para: '/compras?status=EM_ANALISE' },
        { n: t.comprasDiretoria, texto: 'pedido(s) aguardando a diretoria', para: '/compras?status=AGUARDANDO_DIRETORIA' },
        { n: t.comprasDivergencia, texto: 'pedido(s) com divergência de cadastro', para: '/compras?status=DIVERGENCIA' },
        far && { n: t.farAnalise, texto: 'FAR(s) em análise', para: '/far?status=EM_ANALISE' }
      ]
    : [
        { n: t.pedidosDevolvidos, texto: 'cadastro(s) devolvido(s) para correção', para: '/pedidos?status=REPROVADO' },
        { n: t.pedidosAbertos, texto: 'cadastro(s) em preenchimento, ainda não enviado(s)', para: '/pedidos?status=ABERTO' },
        { n: t.comprasRevisao, texto: 'pedido(s) de compra devolvido(s) para revisão', para: '/compras?status=REVISAO' },
        { n: t.comprasDigitacao, texto: 'pedido(s) de compra em digitação', para: '/compras?status=RASCUNHO' },
        far && { n: t.farPendente, texto: 'FAR(s) pendente(s) de informações', para: '/far?status=PENDENTE_INFORMACOES' }
      ]
  const pendencias = atencao.filter((a) => a && a.n > 0)

  const cards = admin ? cardsAdmin(t, far) : cardsFornecedor(t, far)

  return (
    <div className="inicio">
      <section className="inicio-boas-vindas">
        <div>
          <h2>Olá, {primeiroNome}!</h2>
          <p>
            {admin
              ? 'Acompanhe o que os fornecedores enviaram e o que está esperando por você.'
              : 'Por aqui você cadastra seus produtos, monta pedidos de compra e acompanha cada etapa.'}
          </p>
          {!admin && usuario?.fornecedorNome && (
            <p className="inicio-empresa">
              {usuario.fornecedorNome}
              {usuario.fornecedorCnpj && <> · CNPJ {formatarCnpj(usuario.fornecedorCnpj)}</>}
              {(usuario.fornecedores || []).length > 1 && <span> · troque de CNPJ no topo da tela</span>}
            </p>
          )}
        </div>
      </section>

      <section className="inicio-atencao" aria-live="polite">
        <h3>{admin ? 'Esperando por você' : 'Precisa da sua atenção'}</h3>
        {!totais && <p className="texto-suave">Verificando pendências...</p>}
        {totais && pendencias.length === 0 && (
          <div className="atencao-ok"><Icone nome="ok" /> Tudo em dia. Nenhuma pendência no momento.</div>
        )}
        {totais && pendencias.length > 0 && (
          <div className="atencao-lista">
            {pendencias.map((a) => (
              <Link key={a.para} to={a.para} className="atencao-item">
                <strong>{a.n}</strong> <span>{a.texto}</span> <span className="seta">→</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h3 className="inicio-titulo-secao">O que você quer fazer?</h3>
        <div className="inicio-cards">
          {cards.filter(Boolean).map((c) => (
            <article key={c.titulo} className={`inicio-card cor-${c.cor}`}>
              <div className="inicio-card-topo">
                <span className="inicio-icone"><Icone nome={c.icone} /></span>
                {c.numero != null && <span className="inicio-numero" title={c.rotuloNumero}>{c.numero}<small>{c.rotuloNumero}</small></span>}
              </div>
              <h4>{c.titulo}</h4>
              <p>{c.texto}</p>
              <div className="inicio-acoes">
                {c.acoes.map((a, i) => (
                  <Link key={a.para} to={a.para} className={i === 0 ? 'btn-primario' : 'btn-secundario'}>{a.rotulo}</Link>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="inicio-passos">
        <h3 className="inicio-titulo-secao">{admin ? 'Como o processo anda' : 'Como funciona'}</h3>
        <ol>
          {(admin ? PASSOS_ADMIN : PASSOS_FORNECEDOR).map((p, i) => (
            <li key={p.titulo}>
              <span className="passo-numero">{i + 1}</span>
              <div><strong>{p.titulo}</strong><p>{p.texto}</p></div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

function cardsFornecedor(t, far) {
  return [
    {
      titulo: 'Cadastrar produtos', icone: 'caixa', cor: 'vermelho',
      texto: 'Cadastre produtos novos com fotos, medidas e códigos de barras e envie para a nossa equipe analisar.',
      numero: t.pedidosAbertos, rotuloNumero: 'em preenchimento',
      acoes: [{ rotulo: 'Cadastrar produto', para: '/produtos/novo' }, { rotulo: 'Meus envios', para: '/pedidos' }]
    },
    {
      titulo: 'Pedidos de compra', icone: 'carrinho', cor: 'azul',
      texto: 'Monte um pedido com os produtos já aprovados ou edite uma sugestão de compra que enviamos pelo Systock.',
      numero: t.comprasAnalise, rotuloNumero: 'em análise',
      acoes: [{ rotulo: 'Novo pedido', para: '/compras/novo' }, { rotulo: 'Sugestões', para: '/compras?aba=systock' },
        { rotulo: 'Meus pedidos', para: '/compras' }]
    },
    {
      titulo: 'Meus produtos', icone: 'lista', cor: 'verde',
      texto: 'Veja todos os produtos que você já cadastrou e a situação de cada um: rascunho, enviado, aprovado ou reprovado.',
      numero: t.produtos?.aprovado, rotuloNumero: 'aprovados',
      acoes: [{ rotulo: 'Ver produtos', para: '/produtos' }]
    },
    {
      titulo: 'Meus indicadores', icone: 'grafico', cor: 'roxo',
      texto: 'Acompanhe quanto foi aprovado, o tempo de análise, seus produtos mais comprados e a variação de preço.',
      acoes: [{ rotulo: 'Ver indicadores', para: '/bi' }]
    },
    far && {
      titulo: 'Controle de avarias (FAR)', icone: 'alerta', cor: 'laranja',
      texto: 'Registre produtos que chegaram avariados, anexe fotos e acompanhe a análise e a baixa fiscal.',
      numero: t.farPendente, rotuloNumero: 'pendentes',
      acoes: [{ rotulo: 'Nova FAR', para: '/far/novo' }, { rotulo: 'Minhas FARs', para: '/far' }]
    }
  ]
}

function cardsAdmin(t, far) {
  return [
    {
      titulo: 'Analisar cadastros', icone: 'caixa', cor: 'vermelho',
      texto: 'Confira os produtos enviados pelos fornecedores, complete os dados do WinThor e aprove ou devolva.',
      numero: t.pedidosEnviados, rotuloNumero: 'aguardando',
      acoes: [{ rotulo: 'Ver aguardando', para: '/pedidos?status=ENVIADO' }, { rotulo: 'Todos', para: '/pedidos' }]
    },
    {
      titulo: 'Pedidos de compra', icone: 'carrinho', cor: 'azul',
      texto: 'Analise os pedidos, compare preços com a última entrada e aprove para gerar a sugestão no WinThor.',
      numero: (t.comprasAnalise ?? 0) + (t.comprasDiretoria ?? 0), rotuloNumero: 'para analisar',
      acoes: [{ rotulo: 'Em análise', para: '/compras?status=EM_ANALISE' }, { rotulo: 'Systock', para: '/compras?aba=systock' },
        { rotulo: 'Todos', para: '/compras' }]
    },
    {
      titulo: 'Todos os produtos', icone: 'lista', cor: 'verde',
      texto: 'Consulte o catálogo de produtos de todos os fornecedores e a situação de cada cadastro.',
      numero: t.produtos?.enviado, rotuloNumero: 'enviados',
      acoes: [{ rotulo: 'Ver produtos', para: '/produtos' }]
    },
    far && {
      titulo: 'Controle de avarias (FAR)', icone: 'alerta', cor: 'laranja',
      texto: 'Confira as avarias registradas, peça informações ao fornecedor e vincule a baixa fiscal.',
      numero: t.farAnalise, rotuloNumero: 'em análise',
      acoes: [{ rotulo: 'Em análise', para: '/far?status=EM_ANALISE' }, { rotulo: 'Todas as FARs', para: '/far' }]
    },
    {
      titulo: 'B.I. - Indicadores', icone: 'grafico', cor: 'azul',
      texto: 'Valores de compras, tempo de análise, ranking de fornecedores, avarias e produtos mais comprados.',
      acoes: [{ rotulo: 'Abrir B.I.', para: '/bi' }]
    },
    {
      titulo: 'Fornecedores', icone: 'predio', cor: 'roxo',
      texto: 'Cadastre fornecedores a partir do WinThor e libere módulos como o controle de avarias.',
      acoes: [{ rotulo: 'Gerenciar fornecedores', para: '/admin/fornecedores' }]
    },
    {
      titulo: 'Usuários', icone: 'pessoas', cor: 'cinza',
      texto: 'Crie acessos, defina senhas, vincule vários CNPJs a um mesmo e-mail e marque quem aprova pela diretoria.',
      acoes: [{ rotulo: 'Gerenciar usuários', para: '/admin/usuarios' }]
    }
  ]
}

const PASSOS_FORNECEDOR = [
  { titulo: 'Cadastre o produto', texto: 'Preencha os dados, anexe pelo menos uma foto e salve.' },
  { titulo: 'Envie para análise', texto: 'Nossa equipe confere o cadastro. Se faltar algo, ele volta para você corrigir.' },
  { titulo: 'Produto aprovado', texto: 'Com a aprovação, o produto entra no nosso sistema e fica disponível para compra.' },
  { titulo: 'Monte o pedido de compra', texto: 'Use os produtos aprovados ou uma sugestão do Systock e envie. Você acompanha cada etapa pelo histórico.' }
]

const PASSOS_ADMIN = [
  { titulo: 'Fornecedor envia', texto: 'Cadastros de produtos e pedidos de compra chegam como "aguardando análise".' },
  { titulo: 'Analise', texto: 'Confira dados, fotos e preços. Devolva com um parecer quando algo precisar de correção.' },
  { titulo: 'Aprove ou envie à diretoria', texto: 'Aprove direto ou mande para a diretoria quando o pedido exigir.' },
  { titulo: 'WinThor', texto: 'Na aprovação, o produto é integrado e o pedido vira sugestão de compra na rotina 220.' }
]

function Icone({ nome }) {
  const p = {
    caixa: <><path d="M3 7l9-4 9 4-9 4-9-4z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></>,
    carrinho: <><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M2 3h3l2.5 12h12L22 7H6" /></>,
    lista: <><path d="M9 6h12M9 12h12M9 18h12" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></>,
    alerta: <><path d="M12 3L2 21h20L12 3z" /><path d="M12 10v5M12 18v.5" /></>,
    predio: <><path d="M4 21V5l8-3v19M12 9h8v12" /><path d="M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2" /><path d="M2 21h20" /></>,
    pessoas: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5" /><circle cx="17" cy="9" r="2.5" /><path d="M16.5 14.5c2.6.2 4.4 2 5 5" /></>,
    grafico: <><path d="M3 3v18h18" /><path d="M7 15v2M11 11v6M15 13v4M19 7v10" /></>,
    ok: <><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.7 2.7L16 10" /></>
  }[nome]
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8"
         strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{p}</svg>
  )
}
