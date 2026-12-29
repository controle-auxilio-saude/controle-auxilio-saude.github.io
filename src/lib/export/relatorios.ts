import { getCategoria } from '@/domain/categorias'
import { formatarData, MESES } from '@/domain/datas'
import { somar } from '@/domain/dinheiro'
import { AVISO_IRPF, AVISO_NATUREZA, type RelatorioIR } from '@/domain/irpf'
import { AVISO_ACUMULA_NO_ANO, AVISO_EXCEDENTE, solicitadoDe, type ResumoAno } from '@/domain/limites'
import { porCategoria, totais } from '@/domain/painel'
import { STATUS } from '@/domain/status'
import type { Dependente, Despesa } from '@/domain/tipos'
import type { Relatorio } from './relatorio'

const SITUACAO = { aberto: 'Aberto', solicitado: 'Solicitado', pago: 'Pago' } as const
const emitido = () => `Emitido em ${new Date().toLocaleString('pt-BR')}`

/** Tabela anual mês a mês (tela Início). */
export function relatorioAnual(r: ResumoAno, quem?: string): Relatorio {
  const sufixo = quem ? ` — ${quem}` : ''
  const arquivoQuem = quem ? `-${quem.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').toLowerCase()}` : ''
  return {
    titulo: `Controle anual ${r.ano}${sufixo}`,
    subtitulo: [emitido()],
    arquivo: `controle-anual-${r.ano}${arquivoQuem}`,
    secoes: [
      {
        titulo: `Meses de ${r.ano}`,
        aba: `Ano ${r.ano}`,
        colunas: ['Mês', 'Gasto', 'Limite', 'Verba extra usada', 'Reembolsável', r.acumulaNoAno ? 'Saldo p/ próximo mês' : 'Excedente (não acumula)', 'Solicitado', 'Reembolsado', 'Glosado', 'Situação'],
        moeda: [1, 2, 3, 4, 5, 6, 7, 8],
        linhas: r.meses.map((m) => [MESES[m.mes - 1], m.totalGasto, m.limite, m.adicionalUsado, m.reembolsavel, m.excedente, m.solicitado, m.reembolsado, m.glosado, SITUACAO[m.situacao]]),
        total: ['Total do ano', r.totalGasto, null, r.adicionalUsado, r.reembolsavel, r.excedente, r.solicitado, r.reembolsado, r.glosado, ''],
      },
    ],
    notas: [r.acumulaNoAno ? `Saldo: ${AVISO_ACUMULA_NO_ANO} O total do ano nessa coluna é o saldo que sobrou em 31/12.` : `Excedente: ${AVISO_EXCEDENTE}`, r.adicional > 0 ? `Verba extra da PF informada para o ano (cobre o excedente do ano): ${r.adicional.toFixed(2).replace('.', ',')} (IN 334/2026, art. 10, §§ 4º a 7º).` : ''].filter(Boolean),
  }
}

/** Nome do titular: um texto fixo, ou uma função por despesa (visão Família, com vários titulares). */
export type NomeTitular = string | ((d: Despesa) => string)
const nomeBenef = (d: Despesa, deps: Dependente[], titular: NomeTitular) => (d.beneficiario_id ? (deps.find((x) => x.id === d.beneficiario_id)?.nome ?? 'Dependente') : typeof titular === 'function' ? titular(d) : titular)

/** Relatório geral do período/filtros (Exportações). Os totais são os mesmos do painel. */
export function relatorioGeral(ds: Despesa[], descricaoFiltros: string[], deps: Dependente[], titular: NomeTitular, reembolsadoRecebido: number | null = null): Relatorio {
  const t = totais(ds, reembolsadoRecebido)
  const ordenadas = [...ds].sort((a, b) => a.data_despesa.localeCompare(b.data_despesa))
  return {
    titulo: 'Relatório de despesas do auxílio-saúde',
    subtitulo: [...descricaoFiltros, emitido()],
    arquivo: 'relatorio-despesas',
    grafico: { titulo: 'Gasto por categoria', itens: porCategoria(ds).map((f) => ({ nome: `${f.nome} (${f.percentual.toLocaleString('pt-BR')}%)`, valor: f.valor })) },
    secoes: [
      {
        titulo: 'Resumo',
        colunas: ['Indicador', 'Valor'],
        moeda: [1],
        linhas: [
          ['Total gasto', t.gasto],
          ['Total solicitado', t.solicitado],
          ['Total reembolsado', t.reembolsado],
          ['Total glosado', t.glosado],
          ['Taxa de glosa (%)', `${t.taxaGlosa.toLocaleString('pt-BR')}%`],
          ['Quantidade de despesas', String(ds.length)],
        ],
      },
      {
        titulo: 'Despesas',
        colunas: ['Data', 'Competência', 'Beneficiário', 'Categoria', 'Prestador', 'CPF/CNPJ', 'Nº doc.', 'Pago', 'Solicitado', 'Reembolsado', 'Glosado', 'Situação'],
        moeda: [7, 8, 9, 10],
        linhas: ordenadas.map((d) => [
          formatarData(d.data_despesa),
          d.competencia,
          nomeBenef(d, deps, titular),
          getCategoria(d.categoria).nome,
          d.prestador_nome ?? '',
          d.prestador_doc ?? '',
          d.numero_documento ?? '',
          d.valor_pago,
          solicitadoDe(d),
          d.valor_reembolsado,
          d.valor_glosado,
          STATUS[d.status].rotulo + (d.glosa ? ` (glosa ${d.glosa})` : ''),
        ]),
        total: ['Total', '', '', '', '', '', '', t.gasto, t.solicitado, t.reembolsado, t.glosado, ''],
      },
    ],
    notas: [
      'Solicitado: o valor solicitado informado na despesa ou, se não informado, o valor pago.',
      reembolsadoRecebido != null ? 'Total reembolsado: soma da tela Recebidos no período (pode diferir da soma por despesa, que mostra só o informado em cada uma).' : '',
    ].filter(Boolean),
  }
}

/** Relatório para a Declaração de IR: uma aba por beneficiário + aba resumo. */
export function relatorioIRArquivo(r: RelatorioIR): Relatorio {
  return {
    titulo: `Relatório para a Declaração de IR — ano-base ${r.anoBase}`,
    subtitulo: [emitido()],
    arquivo: `relatorio-ir-${r.anoBase}`,
    secoes: [
      {
        titulo: 'Resumo por beneficiário',
        aba: 'Resumo',
        colunas: ['Beneficiário', 'Tipo', 'CPF', 'Valor pago', 'Reembolsado pelo auxílio', 'Valor líquido (pago − reembolsado)'],
        moeda: [3, 4, 5],
        linhas: r.beneficiarios.map((b) => [b.nome, b.tipo, b.cpf, b.pago, b.reembolsado, b.liquido]),
        total: ['Total', '', '', r.pago, r.reembolsado, r.liquido],
      },
      ...r.beneficiarios.map((b) => ({
        titulo: `${b.nome}${b.cpf ? ` — CPF ${b.cpf}` : ''}`,
        aba: b.nome,
        colunas: ['Prestador', 'CPF/CNPJ', 'Categorias', 'Dedutibilidade', 'Código IRPF', 'Valor pago', 'Reembolsado', 'Líquido'],
        moeda: [5, 6, 7],
        linhas: b.prestadores.map((p) => [p.prestador, p.documento, p.categorias.join(', '), p.dedutibilidade, p.codigo || 'verificar', p.pago, p.reembolsado, p.liquido]),
        total: ['Total', '', '', '', '', b.pago, b.reembolsado, b.liquido],
      })),
    ],
    notas: [
      `Total recebido de auxílio-saúde em ${r.anoBase} (pelos Valores recebidos, quando cadastrados; senão, pelo reembolsado nas despesas): ${somar([r.totalAuxilioRecebido]).toFixed(2).replace('.', ',')}.`,
      AVISO_NATUREZA,
      `Dedutibilidade e códigos: ${AVISO_IRPF} Itens marcados "verificar" não foram conferidos.`,
      'Na ficha "Pagamentos Efetuados" do IRPF, o valor reembolsado corresponde ao campo "parcela não dedutível/valor reembolsado".',
    ],
  }
}
