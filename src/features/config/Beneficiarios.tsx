import { Pencil, Plus, Trash2, User, Users } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Aviso, Cabecalho, Campo, Folha, Vazio } from '@/components/comum'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { formatarData, hojeISO, idadeEm } from '@/domain/datas'
import { ANO_MINIMO_NASCIMENTO, erroCnpj, erroCpf, erroDataNascimento, formatarCnpj, formatarCpf } from '@/domain/documentos'
import { SITUACOES_TITULAR, TIPOS_DEPENDENTE, validarDependente } from '@/domain/dependentes'
import type { Dependente, Parentesco, SituacaoTitular, Titular, TipoDependente } from '@/domain/tipos'
import { PARENTESCOS, ROTULO_PARENTESCO } from '@/domain/parentesco'
import { adicionarTitular, excluir, registrosDoTitular, restaurar, salvar, useConfig, useDependentes, usePerfil, useTitular } from '@/data/repositorio'
import { usePessoas } from '@/data/pessoa'
import { usuarioDoBanco } from '@/data/db'
import { Select } from '../despesas/FormDespesa'

export function FormTitular({ titular, aoSalvar, nomePadrao }: { titular: Titular; aoSalvar?: () => void; /** sugestão quando o nome está vazio (principal: nome do perfil) */ nomePadrao?: string }) {
  const [t, setT] = useState(titular)
  const errCpf = erroCpf(t.cpf)
  const cnpjs = t.cnpjs_vinculados.map((c) => c.trim()).filter(Boolean)
  const cnpjInvalido = cnpjs.find((c) => erroCnpj(c))
  const errCnpjs = cnpjInvalido ? `${erroCnpj(cnpjInvalido)} (${cnpjInvalido})` : null
  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        if (errCpf || errCnpjs) return toast.error('Corrija o CPF/CNPJ antes de salvar.')
        await salvar('titulares', { ...t, nome: t.nome?.trim() || null, cpf: t.cpf ? formatarCpf(t.cpf) : null, cnpjs_vinculados: cnpjs.map(formatarCnpj), _padrao: 0 } as Titular)
        toast.success('Dados do titular salvos.')
        aoSalvar?.()
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome" ajuda="Aparece nos botões do Início, do Lançar e dos Relatórios.">{(id) => <Input id={id} maxLength={60} placeholder={nomePadrao} value={t.nome ?? ''} onChange={(e) => setT({ ...t, nome: e.target.value })} />}</Campo>
        <Campo rotulo="Situação" ajuda="IN 334/2026, art. 5º, I">
          {(id) => (
            <Select id={id} value={t.situacao} onChange={(e) => setT({ ...t, situacao: e.target.value as SituacaoTitular })}>
              {Object.entries(SITUACOES_TITULAR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          )}
        </Campo>
        <Campo rotulo="Matrícula (opcional)">{(id) => <Input id={id} inputMode="numeric" value={t.matricula ?? ''} onChange={(e) => setT({ ...t, matricula: e.target.value || null })} />}</Campo>
        <Campo rotulo="CPF (opcional)" ajuda="Usado no relatório de IR e para alertar se o prestador for você mesmo." erro={errCpf}>{(id) => <Input id={id} inputMode="numeric" autoComplete="off" maxLength={14} aria-invalid={Boolean(errCpf)} value={t.cpf ?? ''} onChange={(e) => setT({ ...t, cpf: formatarCpf(e.target.value) || null })} />}</Campo>
        <Campo rotulo="CNPJs de empresas suas, do cônjuge ou de dependentes (opcional)" ajuda="Separe por vírgula. Serviço prestado por essas empresas não é ressarcido (FAQ, art. 21 da Portaria DGP/PF 3.255/2026)." erro={errCnpjs}>
          {(id) => <Input id={id} value={t.cnpjs_vinculados.join(', ')} onChange={(e) => setT({ ...t, cnpjs_vinculados: e.target.value.split(',').map((x) => x.trim()) })} />}
        </Campo>
      </div>
      <label className="flex min-h-11 items-start gap-3 text-sm">
        <Checkbox className="mt-0.5 size-5" checked={t.renuncia_per_capita} onCheckedChange={(v) => setT({ ...t, renuncia_per_capita: Boolean(v) })} />
        <span>Formalizei o termo de opção/renúncia à participação da União no custeio da saúde suplementar (per capita).</span>
      </label>
      {!t.renuncia_per_capita && (
        <Aviso nivel="aviso" fonte="IN 334/2026, arts. 4º e 6º, III; Parecer nº 988/2026/CONJUR-MJSP (opinativo)">
          A IN veda receber o auxílio junto com o per capita e exige a renúncia formal. O Parecer 988/2026 opina pela possibilidade de cumulação no caso de plano de autogestão, mas é opinativo e não há ato de aprovação nas fontes carregadas.
        </Aviso>
      )}
      <Button type="submit" size="lg">Salvar titular</Button>
    </form>
  )
}

function FormDependente({ inicial, situacao, aoFechar }: { inicial: Dependente; situacao: SituacaoTitular; aoFechar: () => void }) {
  const [d, setD] = useState(inicial)
  const avisos = validarDependente(d, situacao)
  const hoje = hojeISO()
  const errCpf = erroCpf(d.cpf)
  const errNasc = erroDataNascimento(d.data_nascimento, hoje)
  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        if (!d.nome.trim()) return toast.error('Informe o nome.')
        if (errCpf || errNasc) return toast.error('Corrija o CPF e a data de nascimento antes de salvar.')
        await salvar('dependentes', d)
        toast.success('Dependente salvo.')
        aoFechar()
      }}
    >
      <Campo rotulo="Nome">{(id) => <Input id={id} value={d.nome} onChange={(e) => setD({ ...d, nome: e.target.value })} required />}</Campo>
      <Campo rotulo="Parentesco" ajuda="Usado na pergunta &quot;De quem é?&quot; ao lançar.">
        {(id) => (
          <Select id={id} value={d.parentesco ?? 'outro'} onChange={(e) => {
            const p = e.target.value as Parentesco
            const def = PARENTESCOS.find((x) => x.id === p)
            setD({ ...d, parentesco: p, tipo: def?.tipo ?? d.tipo })
          }}>
            {Object.entries(ROTULO_PARENTESCO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        )}
      </Campo>
      <Campo rotulo="Tipo" ajuda={TIPOS_DEPENDENTE[d.tipo].ref}>
        {(id) => (
          <Select id={id} value={d.tipo} onChange={(e) => setD({ ...d, tipo: e.target.value as TipoDependente })}>
            {Object.entries(TIPOS_DEPENDENTE).map(([k, v]) => <option key={k} value={k}>{v.rotulo}</option>)}
          </Select>
        )}
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="CPF" erro={errCpf}>{(id) => <Input id={id} inputMode="numeric" autoComplete="off" maxLength={14} aria-invalid={Boolean(errCpf)} value={d.cpf ?? ''} onChange={(e) => setD({ ...d, cpf: formatarCpf(e.target.value) || null })} />}</Campo>
        <Campo rotulo="Data de nascimento" erro={errNasc}>{(id) => <Input id={id} type="date" min={`${ANO_MINIMO_NASCIMENTO}-01-01`} max={hoje} aria-invalid={Boolean(errNasc)} value={d.data_nascimento ?? ''} onChange={(e) => setD({ ...d, data_nascimento: e.target.value || null })} />}</Campo>
      </div>
      {(d.tipo === 'filho' || d.tipo === 'enteado_tutelado_guarda') && (
        <div className="grid gap-1">
          <label className="flex min-h-11 items-center gap-3 text-sm"><Checkbox className="size-5" checked={d.invalido_pcd} onCheckedChange={(v) => setD({ ...d, invalido_pcd: Boolean(v) })} /> Inválido ou pessoa com deficiência</label>
          <label className="flex min-h-11 items-center gap-3 text-sm"><Checkbox className="size-5" checked={d.estudante} onCheckedChange={(v) => setD({ ...d, estudante: Boolean(v) })} /> Estudante de curso reconhecido pelo MEC</label>
        </div>
      )}
      {avisos.map((a, i) => <Aviso key={i} nivel={a.nivel} fonte={a.ref}>{a.texto}</Aviso>)}
      <Button type="submit" size="lg">Salvar dependente</Button>
    </form>
  )
}

export function ListaDependentes() {
  const dependentes = useDependentes()
  const titular = useTitular()
  const [editando, setEditando] = useState<Dependente | null>(null)
  const novo = (): Dependente => ({ id: crypto.randomUUID(), user_id: usuarioDoBanco(), nome: '', cpf: null, data_nascimento: null, tipo: 'filho', invalido_pcd: false, estudante: false, observacoes: null })
  const situacao = titular?.situacao ?? 'ativo'
  return (
    <div className="grid gap-3">
      {situacao === 'pensionista' && <Aviso nivel="erro" fonte="IN 334/2026, art. 5º, § 3º">O pensionista não pode incluir dependentes no auxílio-saúde.</Aviso>}
      {dependentes.length === 0 ? (
        <Vazio titulo="Nenhum dependente cadastrado">Dependentes são opcionais.</Vazio>
      ) : (
        <ul className="grid gap-2">
          {dependentes.map((d) => {
            const avisos = validarDependente(d, situacao)
            return (
              <li key={d.id} className="flex items-center gap-2 rounded-xl bg-card p-3 ring-1 ring-foreground/5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{d.nome}</p>
                  <p className="text-xs text-muted-foreground">
                    {d.parentesco && d.parentesco !== 'outro' ? `${ROTULO_PARENTESCO[d.parentesco]} · ` : ''}{TIPOS_DEPENDENTE[d.tipo].rotulo}
                    {d.data_nascimento && ` · ${formatarData(d.data_nascimento)} (${idadeEm(d.data_nascimento, hojeISO())} anos)`}
                  </p>
                  {avisos.filter((a) => a.nivel === 'erro').map((a, i) => <p key={i} className="text-xs text-destructive">{a.texto}</p>)}
                </div>
                <Button variant="ghost" size="icon" aria-label={`Editar ${d.nome}`} onClick={() => setEditando(d)}><Pencil /></Button>
                <Button variant="ghost" size="icon" aria-label={`Excluir ${d.nome}`} onClick={async () => { await excluir('dependentes', d.id); toast('Dependente excluído', { action: { label: 'Desfazer', onClick: () => void restaurar('dependentes', d.id) } }) }}><Trash2 /></Button>
              </li>
            )
          })}
        </ul>
      )}
      <Button variant="outline" onClick={() => setEditando(novo())}><Plus aria-hidden /> Adicionar dependente</Button>
      <Folha aberta={editando != null} aoFechar={() => setEditando(null)} titulo={editando?.nome ? 'Editar dependente' : 'Novo dependente'} descricao="IN 334/2026, art. 5º, II">
        {editando && <FormDependente key={editando.id} inicial={editando} situacao={situacao} aoFechar={() => setEditando(null)} />}
      </Folha>
    </div>
  )
}

function NomeFamilia() {
  const config = useConfig()
  const [nome, setNome] = useState(config?.preferencias?.nomeFamilia ?? '')
  if (!config) return null
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={async (e) => {
        e.preventDefault()
        await salvar('configuracoes', { ...config, preferencias: { ...config.preferencias, nomeFamilia: nome.trim() || undefined } })
        toast.success('Nome salvo.')
      }}
    >
      <div className="min-w-0 flex-1 basis-56">
        <Campo rotulo="Nome do total de todos" ajuda="Botão que soma os titulares no Início e nos Relatórios.">{(id) => <Input id={id} maxLength={30} placeholder="Família" value={nome} onChange={(e) => setNome(e.target.value)} />}</Campo>
      </div>
      <Button type="submit" variant="outline">Salvar nome</Button>
    </form>
  )
}

/** Titulares do auxílio nesta conta (D-035): o principal e quem mais tiver o próprio auxílio. */
function ListaTitulares() {
  const p = usePessoas()
  const perfil = usePerfil()
  const [editando, setEditando] = useState<Titular | null>(null)
  const [novoNome, setNovoNome] = useState<string | null>(null)
  return (
    <div className="grid gap-3">
      {p.varios && <ul className="grid gap-2" aria-label="Titulares">
        {p.titulares.map((t, i) => (
          <li key={t.id} className="flex items-center gap-2 rounded-xl bg-card p-3 ring-1 ring-foreground/5">
            <User className="size-5 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{p.nome(t)}</p>
              <p className="text-xs text-muted-foreground">{i === 0 ? 'Titular principal' : 'Titular'}{t.cpf ? ` · CPF ${t.cpf}` : ''}</p>
            </div>
            <Button variant="ghost" size="icon" aria-label={`Editar ${p.nome(t)}`} onClick={() => setEditando(t)}><Pencil /></Button>
            {i > 0 && (
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Excluir ${p.nome(t)}`}
                onClick={async () => {
                  const n = await registrosDoTitular(t.id)
                  if (n > 0) return toast.error(`${p.nome(t)} tem ${n} lançamento(s). Exclua ou passe esses lançamentos para outro titular antes.`)
                  await excluir('titulares', t.id)
                  toast(`${p.nome(t)} excluído(a)`, { action: { label: 'Desfazer', onClick: () => void restaurar('titulares', t.id) } })
                }}
              >
                <Trash2 />
              </Button>
            )}
          </li>
        ))}
      </ul>}
      <Button variant="outline" onClick={() => setNovoNome('')}><Plus aria-hidden /> Adicionar titular (ex.: cônjuge que também tem o auxílio)</Button>
      {p.varios && <NomeFamilia />}

      <Folha aberta={editando != null} aoFechar={() => setEditando(null)} titulo={editando ? `Titular: ${p.nome(editando)}` : 'Titular'}>
        {editando && <FormTitular key={editando.id + (editando.updated_at ?? '')} titular={editando} nomePadrao={editando.id === p.titulares[0]?.id ? (perfil?.nome?.split(' ')[0] ?? '') : ''} aoSalvar={() => setEditando(null)} />}
      </Folha>
      <Folha aberta={novoNome != null} aoFechar={() => setNovoNome(null)} titulo="Novo titular" descricao="Quem também recebe o auxílio-saúde da PF. Cada titular tem despesas, recebimentos, teto mensal e verba extra próprios.">
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!novoNome?.trim()) return toast.error('Informe o nome.')
            const t = await adicionarTitular(novoNome)
            toast.success(`${t.nome} cadastrado(a). Escolha quem é quem no topo do Início, do Lançar e dos Relatórios.`)
            setNovoNome(null)
          }}
        >
          <Campo rotulo="Nome">{(id) => <Input id={id} maxLength={60} autoFocus value={novoNome ?? ''} onChange={(e) => setNovoNome(e.target.value)} placeholder="Ex.: Gleice" />}</Campo>
          <Button type="submit" size="lg"><Users aria-hidden /> Cadastrar titular</Button>
        </form>
      </Folha>
    </div>
  )
}

export default function Beneficiarios() {
  const titular = useTitular()
  const p = usePessoas()
  return (
    <>
      <Cabecalho titulo={p.varios ? 'Titulares e dependentes' : 'Titular e dependentes'} voltar="/mais" />
      <section className="mb-6 rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
        <h2 className="mb-1 font-semibold">{p.varios ? 'Titulares do auxílio' : 'Titular'}</h2>
        {p.varios ? (
          <>
            <p className="mb-3 text-sm text-muted-foreground">Cada titular tem despesas, recebimentos, teto mensal e verba extra próprios. Os dependentes abaixo valem para todos.</p>
            <ListaTitulares />
          </>
        ) : (
          <>
            {titular && <FormTitular key={titular.id + (titular.updated_at ?? '')} titular={titular} />}
            <div className="mt-4 border-t pt-4">
              <ListaTitulares />
            </div>
          </>
        )}
      </section>
      <section>
        <h2 className="mb-3 font-semibold">Dependentes</h2>
        <ListaDependentes />
      </section>
    </>
  )
}
