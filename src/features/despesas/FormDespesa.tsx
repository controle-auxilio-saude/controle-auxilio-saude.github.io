import { ClipboardCopy } from 'lucide-react'
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Aviso, Campo, CampoMoeda } from '@/components/comum'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { CATEGORIAS, getSubcategoria, subcategoriasDa, type CategoriaId } from '@/domain/categorias'
import { montarChecklist } from '@/domain/checklist'
import { competenciaDe } from '@/domain/datas'
import { erroCpfCnpj, formatarCpfCnpj } from '@/domain/documentos'
import { lerValor, subtrair } from '@/domain/dinheiro'
import { gerarObservacao } from '@/domain/observacao'
import { GLOSA_DESCRICAO, ORDEM_STATUS, STATUS } from '@/domain/status'
import type { Despesa, StatusDespesa } from '@/domain/tipos'
import { validarDespesa } from '@/domain/validacoes'
import { resolverBeneficiario, useConfig, useDependentes, useDespesas, useTitular } from '@/data/repositorio'
import { valorDoBeneficiario, type ValorBeneficiario } from '@/domain/parentesco'
import { SelectBeneficiario } from './SeletorBeneficiario'
import { cn } from '@/lib/utils'
import { usePessoas } from '@/data/pessoa'
import { titularDoRegistro } from '@/domain/titulares'
import { AnexosPendentes, AnexosSalvos } from './Anexos'

export const Select = ({ className, ...p }: React.ComponentProps<'select'>) => (
  <select {...p} className={cn('h-11 w-full rounded-lg border border-input bg-background px-3 text-base', className)} />
)

function Secao({ titulo, children, aberta = true }: { titulo: string; children: ReactNode; aberta?: boolean }) {
  return (
    <details open={aberta} className="group rounded-xl bg-card ring-1 ring-foreground/5">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 font-medium">
        {titulo}
        <span aria-hidden className="text-muted-foreground transition group-open:rotate-90">›</span>
      </summary>
      <div className="grid gap-4 px-4 pb-4">{children}</div>
    </details>
  )
}

/**
 * Formulário guiado da despesa: a subcategoria mostra o checklist da Matriz e as condições;
 * os avisos citam a regra (IN 334/2026, art. 8º; FAQ; Guia Ilustrado).
 */
export function FormDespesa({ inicial, salva, aoSalvar, aoAnexar }: { inicial: Despesa; salva: boolean; aoSalvar: (d: Despesa, arquivos: File[]) => Promise<void>; aoAnexar?: (fs: File[]) => void }) {
  const [d, setD] = useState<Despesa>(inicial)
  const [arquivos, setArquivos] = useState<File[]>([])
  const [salvando, setSalvando] = useState(false)
  const [benef, setBenef] = useState<ValorBeneficiario>(valorDoBeneficiario(inicial.beneficiario_id))
  const dependentes = useDependentes()
  const principalTitular = useTitular()
  const pessoas = usePessoas()
  const idTitular = titularDoRegistro(d, pessoas.titulares)
  // validações (CPF do titular, CNPJs vinculados) usam o titular dono desta despesa
  const titular = pessoas.titulares.find((t) => t.id === idTitular) ?? principalTitular
  const config = useConfig()
  const existentes = useDespesas()
  const up = (p: Partial<Despesa>) => setD((x) => ({ ...x, ...p }))

  const checklist = useMemo(() => (d.subcategoria ? montarChecklist(d.subcategoria, { prestador: d.prestador_tipo ?? undefined, exterior: d.exterior }) : []), [d.subcategoria, d.prestador_tipo, d.exterior])
  const alertas = useMemo(() => validarDespesa(d, { titular, dependentes, existentes: existentes ?? [], dataInicial: config?.data_inicial }), [d, titular, dependentes, existentes, config])
  const sub = d.subcategoria ? getSubcategoria(d.subcategoria) : null

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!d.valor_pago || d.valor_pago <= 0) return toast.error('Informe o valor pago.')
    if (erroCpfCnpj(d.prestador_doc)) return toast.error('Corrija o CPF/CNPJ do prestador antes de salvar.')
    setSalvando(true)
    await aoSalvar({ ...d, beneficiario_id: await resolverBeneficiario(benef) }, arquivos)
    setSalvando(false)
  }

  const atualizarCambio = (p: Partial<Despesa>) => {
    const n = { ...d, ...p }
    if (n.valor_original != null && n.taxa_cambio != null) n.valor_pago = Math.round(n.valor_original * n.taxa_cambio * 100) / 100
    setD(n)
  }

  return (
    <form onSubmit={enviar} className="grid gap-3" noValidate>
      <Secao titulo="Despesa">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Valor pago">{(id) => <CampoMoeda key={d.exterior ? `ext-${d.valor_pago}` : 'brl'} id={id} valor={d.valor_pago || null} aoMudar={(v) => up({ valor_pago: v ?? 0 })} />}</Campo>
          <Campo rotulo="Data da despesa">{(id) => <Input id={id} type="date" value={d.data_despesa} onChange={(e) => up({ data_despesa: e.target.value, competencia: competenciaDe(e.target.value || d.data_despesa) })} required />}</Campo>
          <Campo rotulo="Competência (mês do pagamento)" ajuda="Parcelas: cada uma entra no mês em que foi paga (FAQ, pagamento parcelado).">{(id) => <Input id={id} type="month" value={d.competencia} onChange={(e) => up({ competencia: e.target.value })} />}</Campo>
          {pessoas.varios && (
            <Campo rotulo="Titular do auxílio" ajuda="Em nome de quem o reembolso é pedido.">
              {(id) => (
                <Select id={id} value={idTitular ?? ''} onChange={(e) => up({ titular_id: e.target.value })}>
                  {pessoas.titulares.map((t) => <option key={t.id} value={t.id}>{pessoas.nome(t)}</option>)}
                </Select>
              )}
            </Campo>
          )}
          <Campo rotulo="De quem é?">
            {(id) => <SelectBeneficiario id={id} valor={benef} aoMudar={(v) => { setBenef(v); up({ beneficiario_id: v.startsWith('dep:') ? v.slice(4) : null }) }} />}
          </Campo>
          <Campo rotulo="Categoria">
            {(id) => (
              <Select id={id} value={d.categoria} onChange={(e) => { const c = e.target.value as CategoriaId; up({ categoria: c, subcategoria: subcategoriasDa(c)[0]?.id ?? null }) }}>
                {CATEGORIAS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </Select>
            )}
          </Campo>
          <Campo rotulo="Tipo (linha da Matriz)">
            {(id) => (
              <Select id={id} value={d.subcategoria ?? ''} onChange={(e) => up({ subcategoria: e.target.value || null })}>
                <option value="">Escolha…</option>
                {subcategoriasDa(d.categoria).map((s) => <option key={s.id} value={s.id}>{s.despesa}</option>)}
              </Select>
            )}
          </Campo>
        </div>
      </Secao>

      {sub && (
        <Secao titulo={`Documentos exigidos — ${sub.despesa}`}>
          <p className="text-xs text-muted-foreground">Matriz de Comprovação Documental · art. 7º, {sub.inciso}, da IN 334/2026. Marque o que você já tem.</p>
          <ul className="grid gap-2">
            {checklist.map((i) => (
              <li key={i.id}>
                <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
                  <Checkbox className="mt-0.5 size-5" checked={Boolean(d.checklist.marcados?.[i.id])} onCheckedChange={(v) => up({ checklist: { ...d.checklist, marcados: { ...d.checklist.marcados, [i.id]: Boolean(v) } } })} />
                  <span>
                    {i.nivel === 'recomendado' && <strong className="text-amber-700 dark:text-amber-400">Recomendado: </strong>}
                    {i.texto}
                    <span className="block text-xs text-muted-foreground">Fonte: {i.fonte}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {sub.documentoTecnico !== 'Dispensado' && (
            <Campo rotulo="Data da prescrição/indicação (opcional)" ajuda={sub.validadePrescricaoMeses ? `A Matriz aceita prescrição com até ${sub.validadePrescricaoMeses} meses.` : undefined}>
              {(id) => <Input id={id} type="date" value={d.checklist.data_prescricao ?? ''} onChange={(e) => up({ checklist: { ...d.checklist, data_prescricao: e.target.value || undefined } })} />}
            </Campo>
          )}
        </Secao>
      )}

      <Secao titulo="Prestador e documento" aberta={salva}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Nome do prestador">{(id) => <Input id={id} value={d.prestador_nome ?? ''} onChange={(e) => up({ prestador_nome: e.target.value || null })} autoComplete="off" />}</Campo>
          <Campo rotulo="CPF/CNPJ do prestador" erro={erroCpfCnpj(d.prestador_doc)}>{(id) => <Input id={id} inputMode="numeric" autoComplete="off" maxLength={18} aria-invalid={Boolean(erroCpfCnpj(d.prestador_doc))} value={d.prestador_doc ?? ''} onChange={(e) => up({ prestador_doc: formatarCpfCnpj(e.target.value) || null })} />}</Campo>
          <Campo rotulo="Pessoa física ou jurídica">
            {(id) => (
              <Select id={id} value={d.prestador_tipo ?? ''} onChange={(e) => up({ prestador_tipo: (e.target.value || null) as Despesa['prestador_tipo'] })}>
                <option value="">Não informado</option>
                <option value="PJ">Pessoa jurídica (clínica, hospital, loja)</option>
                <option value="PF">Pessoa física (profissional)</option>
              </Select>
            )}
          </Campo>
          <Campo rotulo="Registro profissional (CRM, CRP, CREF…)">{(id) => <Input id={id} value={d.prestador_registro ?? ''} onChange={(e) => up({ prestador_registro: e.target.value || null })} />}</Campo>
          <Campo rotulo="Nº da nota fiscal/recibo" ajuda="Se não houver número, o Guia Ilustrado orienta usar 00001.">{(id) => <Input id={id} value={d.numero_documento ?? ''} onChange={(e) => up({ numero_documento: e.target.value || null })} />}</Campo>
          <Campo rotulo="Quanto o plano já cobriu/reembolsou (se houver)" ajuda="Só a parte que saiu do seu bolso pode ser pedida (IN 334/2026, art. 8º, V).">
            {(id) => <CampoMoeda id={id} valor={d.checklist.valor_coberto_plano ?? null} aoMudar={(v) => up({ checklist: { ...d.checklist, valor_coberto_plano: v ?? undefined } })} />}
          </Campo>
        </div>
      </Secao>

      <Secao titulo="Despesa no exterior" aberta={d.exterior}>
        <label className="flex min-h-11 items-center gap-3">
          <Switch checked={d.exterior} onCheckedChange={(v) => up({ exterior: Boolean(v) })} aria-label="Despesa no exterior" />
          <span>Realizada no exterior (IN 334/2026, art. 7º, parágrafo único)</span>
        </label>
        {d.exterior && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Moeda">{(id) => <Input id={id} placeholder="USD, EUR…" maxLength={3} value={d.moeda ?? ''} onChange={(e) => up({ moeda: e.target.value.toUpperCase() || null })} />}</Campo>
            <Campo rotulo="Valor na moeda original">{(id) => <Input id={id} inputMode="decimal" value={d.valor_original ?? ''} onChange={(e) => atualizarCambio({ valor_original: lerValor(e.target.value) })} />}</Campo>
            <Campo rotulo="Taxa de câmbio (R$ por unidade)" ajuda="Guia Ilustrado: taxa oficial do BCB da data da despesa (não a do fechamento do cartão).">{(id) => <Input id={id} inputMode="decimal" value={d.taxa_cambio ?? ''} onChange={(e) => atualizarCambio({ taxa_cambio: lerValor(e.target.value) })} />}</Campo>
            <Campo rotulo="Data da conversão">{(id) => <Input id={id} type="date" value={d.data_conversao ?? d.data_despesa} onChange={(e) => up({ data_conversao: e.target.value })} />}</Campo>
            <div className="sm:col-span-2">
              <Aviso fonte="FAQ — Despesas no exterior; Guia Ilustrado — 9. Reembolso internacional">
                Anexe o documento fiscal com tradução simples assinada pelo titular e o comprovante oficial de conversão do BCB. No portal, o Guia Ilustrado orienta cadastrar o prestador com o CNPJ 72.892.768/0001-28 – PRESTADOR REEMBOLSO INTERNACIONAL.
              </Aviso>
            </div>
          </div>
        )}
      </Secao>

      <Secao titulo="Reembolso e situação" aberta={salva}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Situação" ajuda={STATUS[d.status].descricao}>
            {(id) => (
              <Select id={id} value={d.status} onChange={(e) => up({ status: e.target.value as StatusDespesa })}>
                {ORDEM_STATUS.map((s) => <option key={s} value={s}>{STATUS[s].rotulo}</option>)}
              </Select>
            )}
          </Campo>
          <Campo rotulo="Data da solicitação">{(id) => <Input id={id} type="date" value={d.data_solicitacao ?? ''} onChange={(e) => up({ data_solicitacao: e.target.value || null })} />}</Campo>
          <Campo rotulo="Valor solicitado">{(id) => <CampoMoeda id={id} valor={d.valor_solicitado} aoMudar={(v) => up({ valor_solicitado: v })} />}</Campo>
          <Campo rotulo="Valor reembolsado">
            {(id) => <CampoMoeda id={id} valor={d.valor_reembolsado} aoMudar={(v) => up({ valor_reembolsado: v, valor_glosado: v != null && d.valor_solicitado != null && d.glosa ? subtrair(d.valor_solicitado, v) : d.valor_glosado })} />}
          </Campo>
          <Campo rotulo="Protocolo">{(id) => <Input id={id} value={d.protocolo ?? ''} onChange={(e) => up({ protocolo: e.target.value || null })} />}</Campo>
          <Campo rotulo="Nº do reembolso">{(id) => <Input id={id} value={d.numero_reembolso ?? ''} onChange={(e) => up({ numero_reembolso: e.target.value || null })} />}</Campo>
          <Campo rotulo="Glosa" ajuda={d.glosa ? GLOSA_DESCRICAO : undefined}>
            {(id) => (
              <Select id={id} value={d.glosa ?? ''} onChange={(e) => {
                const glosa = (e.target.value || null) as Despesa['glosa']
                const glosado = glosa === 'total' ? d.valor_solicitado : glosa === 'parcial' && d.valor_solicitado != null && d.valor_reembolsado != null ? subtrair(d.valor_solicitado, d.valor_reembolsado) : glosa ? d.valor_glosado : null
                up({ glosa, valor_glosado: glosado, valor_reembolsado: glosa === 'total' ? 0 : d.valor_reembolsado })
              }}>
                <option value="">Sem glosa</option>
                <option value="parcial">Glosa parcial</option>
                <option value="total">Glosa total</option>
              </Select>
            )}
          </Campo>
          {d.glosa && <Campo rotulo="Valor glosado">{(id) => <CampoMoeda key={`g-${d.glosa}`} id={id} valor={d.valor_glosado} aoMudar={(v) => up({ valor_glosado: v })} />}</Campo>}
          {d.glosa && (
            <div className="sm:col-span-2">
              <Campo rotulo="Motivo da glosa (campo Complemento do portal)">{(id) => <Textarea id={id} value={d.motivo_glosa ?? ''} onChange={(e) => up({ motivo_glosa: e.target.value || null })} />}</Campo>
            </div>
          )}
        </div>
      </Secao>

      <Secao titulo="Observações e anexos">
        <Campo rotulo="Observações">{(id) => <Textarea id={id} value={d.observacoes ?? ''} onChange={(e) => up({ observacoes: e.target.value || null })} />}</Campo>
        {salva ? <AnexosSalvos despesaId={d.id} aoAdicionar={(fs) => aoAnexar?.(fs)} /> : <AnexosPendentes arquivos={arquivos} setArquivos={setArquivos} />}
        {d.subcategoria && (
          <Button type="button" variant="outline" onClick={() => { void navigator.clipboard.writeText(gerarObservacao([d])); toast.success('Texto da Observação copiado.') }}>
            <ClipboardCopy aria-hidden /> Copiar texto do campo Observação
          </Button>
        )}
      </Secao>

      {alertas.length > 0 && (
        <section aria-label="Avisos" className="grid gap-2">
          {alertas.map((a) => <Aviso key={a.id} nivel={a.nivel} fonte={a.ref}>{a.texto}</Aviso>)}
        </section>
      )}

      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 -mx-1 flex gap-2 rounded-xl bg-background/95 p-1 backdrop-blur lg:bottom-2">
        <Button type="submit" size="lg" className="flex-1" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar despesa'}</Button>
      </div>
    </form>
  )
}
