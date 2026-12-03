import { Download, Plus, Trash2, Upload } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Aviso, Cabecalho, Campo, CampoMoeda, Folha, Valor } from '@/components/comum'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { CATEGORIAS } from '@/domain/categorias'
import { formatarData } from '@/domain/datas'
import { AVISO_IRPF, tabelaIrpf } from '@/domain/irpf'
import { AVISO_ACUMULA_NO_ANO, AVISO_DATA_INICIAL, AVISO_LIMITE_PADRAO } from '@/domain/limites'
import type { Configuracoes as Config, Limite } from '@/domain/tipos'
import { gerarBackup, restaurarBackup } from '@/data/backup'
import { salvarChaveIa, useChaveIa } from '@/data/chaveIa'
import { carregarDemo, removerDemo } from '@/data/demo'
import { excluir, salvar, useAdicionais, useConfig, useLimites } from '@/data/repositorio'
import { usuarioDoBanco } from '@/data/db'
import { baixar } from '@/lib/export/relatorio'
import { useTema, type PreferenciaTema } from '@/lib/tema'
import { MODELO_PADRAO } from '@/knowledge/ia'
import { Select } from '../despesas/FormDespesa'

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mb-4 grid gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
      <h2 className="font-semibold">{titulo}</h2>
      {children}
    </section>
  )
}

export default function Configuracoes() {
  const config = useConfig()
  const limites = useLimites()
  const adicionais = useAdicionais()
  const { preferencia, definir } = useTema()
  const [novoLimite, setNovoLimite] = useState<Limite | null>(null)
  const atualizar = (p: Partial<Config>) => config && void salvar('configuracoes', { ...config, ...p })
  const prefs = config?.preferencias ?? {}
  const irpf = tabelaIrpf(config)
  const chaveIa = useChaveIa()

  return (
    <>
      <Cabecalho titulo="Configurações" voltar="/mais" />

      <Secao titulo="Histórico do limite mensal">
        <Aviso nivel="aviso" fonte="IN 334/2026, art. 10, caput e §§ 1º e 2º (Redação dada pela IN 345)">{AVISO_LIMITE_PADRAO} Cada mês usa o limite vigente na época.</Aviso>
        <ul className="grid gap-2">
          {limites.map((l) => (
            <li key={l.id} className="flex items-center gap-2 rounded-lg bg-muted/40 p-2 text-sm">
              <div className="flex-1">
                <Valor v={l.valor} className="font-semibold" /> a partir de {formatarData(l.inicio_vigencia)}
                {l.fonte && <span className="block text-xs text-muted-foreground">Fonte: {l.fonte}</span>}
              </div>
              <Button variant="ghost" size="sm" onClick={() => setNovoLimite(l)}>Editar</Button>
              <Button variant="ghost" size="icon" aria-label="Excluir limite" onClick={() => void excluir('limites', l.id)}><Trash2 /></Button>
            </li>
          ))}
        </ul>
        <Button variant="outline" onClick={() => setNovoLimite({ id: crypto.randomUUID(), user_id: usuarioDoBanco(), valor: 0, inicio_vigencia: new Date().toISOString().slice(0, 10), fonte: '' })}><Plus aria-hidden /> Novo valor de limite</Button>
      </Secao>

      <Secao titulo="O que passar do limite">
        <label className="flex min-h-11 items-start gap-3 text-sm">
          <Switch className="mt-0.5" checked={Boolean(prefs.excedenteAcumulaNoAno)} onCheckedChange={(v) => atualizar({ preferencias: { ...prefs, excedenteAcumulaNoAno: Boolean(v) } })} aria-label="Excedente acumula para os meses seguintes do mesmo ano" />
          <span>
            <strong>Excedente acumula para os meses seguintes do mesmo ano</strong>
            <span className="block text-muted-foreground">O que passar do limite num mês vira saldo, reembolsável nos meses seguintes até caber no limite de cada um. A sobra do limite (quando você gasta menos que ele) não passa para o mês seguinte. Zera em 31/12.</span>
          </span>
        </label>
        <Aviso nivel="aviso" fonte="IN 334/2026, art. 10, § 8º">{prefs.excedenteAcumulaNoAno ? AVISO_ACUMULA_NO_ANO : 'Desligado: segue a IN 334/2026, art. 10, § 8º — o excedente não gera crédito nem saldo acumulado.'}</Aviso>
      </Secao>

      <Secao titulo="Limite adicional do último bimestre">
        <p className="text-sm text-muted-foreground">IN 334/2026, art. 10, §§ 4º a 7º. Só informe se houver ato autorizando. Edite pela tela Início (botão abaixo dos meses).</p>
        {adicionais.length === 0 ? <p className="text-sm">Nenhum informado.</p> : (
          <ul className="text-sm">{adicionais.map((a) => <li key={a.id}>{a.ano}: <Valor v={a.valor} />{a.ato && ` (${a.ato})`}</li>)}</ul>
        )}
      </Secao>

      <Secao titulo="Data inicial e ano-base do IR">
        <Campo rotulo="Data inicial das despesas elegíveis">{(id) => <Input id={id} type="date" value={config?.data_inicial ?? ''} onChange={(e) => atualizar({ data_inicial: e.target.value || null })} />}</Campo>
        <Aviso nivel="aviso">{AVISO_DATA_INICIAL}</Aviso>
        <Campo rotulo="Ano-base do relatório de IR">{(id) => <Input id={id} type="number" inputMode="numeric" value={config?.ano_base_ir ?? ''} onChange={(e) => atualizar({ ano_base_ir: Number(e.target.value) || null })} />}</Campo>
      </Secao>

      <Secao titulo="Tabela de dedutibilidade e códigos do IRPF">
        <Aviso nivel="aviso">{AVISO_IRPF} As fontes carregadas não tratam de IRPF; por isso tudo começa como "verificar" e sem código.</Aviso>
        <ul className="grid gap-2">
          {CATEGORIAS.map((c) => (
            <li key={c.id} className="grid gap-2 rounded-lg bg-muted/40 p-2 sm:grid-cols-[1fr_10rem_8rem] sm:items-center">
              <span className="text-sm">{c.nome}{irpf[c.id].observacao && <span className="block text-xs text-amber-700 dark:text-amber-400">{irpf[c.id].observacao}</span>}</span>
              <Select aria-label={`Dedutibilidade de ${c.nome}`} value={irpf[c.id].dedutibilidade} onChange={(e) => atualizar({ irpf: { ...config?.irpf, [c.id]: { ...irpf[c.id], dedutibilidade: e.target.value as 'sim' | 'nao' | 'verificar' } } })}>
                <option value="verificar">Verificar</option>
                <option value="sim">Dedutível</option>
                <option value="nao">Não dedutível</option>
              </Select>
              <Input aria-label={`Código IRPF de ${c.nome}`} placeholder="Código" value={irpf[c.id].codigo} onChange={(e) => atualizar({ irpf: { ...config?.irpf, [c.id]: { ...irpf[c.id], codigo: e.target.value } } })} />
            </li>
          ))}
        </ul>
      </Secao>

      <Secao titulo="Aparência e sessão">
        <Campo rotulo="Tema">
          {(id) => (
            <Select id={id} value={preferencia} onChange={(e) => definir(e.target.value as PreferenciaTema)}>
              <option value="sistema">Automático (do aparelho)</option>
              <option value="claro">Claro</option>
              <option value="escuro">Escuro</option>
            </Select>
          )}
        </Campo>
        <Campo rotulo="Encerrar a sessão após inatividade (minutos)">{(id) => <Input id={id} type="number" min={5} max={480} inputMode="numeric" value={prefs.inatividadeMin ?? 30} onChange={(e) => atualizar({ preferencias: { ...prefs, inatividadeMin: Math.max(5, Number(e.target.value) || 30) } })} />}</Campo>
      </Secao>

      <Secao titulo="Modo IA no tira-dúvidas (opcional)">
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <Switch checked={Boolean(prefs.iaAtiva)} onCheckedChange={(v) => atualizar({ preferencias: { ...prefs, iaAtiva: Boolean(v) } })} />
          Ativar respostas resumidas por IA (Anthropic)
        </label>
        <Aviso>Usa a sua própria chave da API da Anthropic. Só a pergunta e os trechos das normas são enviados; nunca os seus dados de despesas. A IA é instruída a responder apenas com base nos trechos, com citação, e a dizer "não consta" quando faltar informação.</Aviso>
        <Aviso nivel="aviso">A chave fica guardada só neste aparelho e é apagada ao sair. Configure-a em cada aparelho.</Aviso>
        {prefs.iaAtiva && (
          <>
            <Campo rotulo="Chave da API (sk-ant-…)">{(id) => <Input id={id} type="password" autoComplete="off" spellCheck={false} value={chaveIa} onChange={(e) => void salvarChaveIa(e.target.value)} />}</Campo>
            {chaveIa && <Button variant="outline" onClick={() => void salvarChaveIa('')}>Remover a chave deste aparelho</Button>}
            <Campo rotulo="Modelo" ajuda={`Padrão: ${MODELO_PADRAO}`}>{(id) => <Input id={id} value={prefs.modeloIa ?? ''} placeholder={MODELO_PADRAO} onChange={(e) => atualizar({ preferencias: { ...prefs, modeloIa: e.target.value.trim() } })} />}</Campo>
          </>
        )}
      </Secao>

      <Secao titulo="Backup e dados de demonstração">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={async () => baixar(await gerarBackup(), `backup-auxilio-saude-${new Date().toISOString().slice(0, 10)}.json`)}><Download aria-hidden /> Fazer backup (.json)</Button>
          <label className="inline-flex">
            <span className="sr-only">Restaurar backup</span>
            <input type="file" accept="application/json,.json" className="sr-only" id="restaurar" onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                const r = await restaurarBackup(f)
                toast.success(`${r.linhas} registros restaurados.`)
              } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Backup inválido.')
              }
            }} />
            <Button variant="outline" onClick={() => document.getElementById('restaurar')?.click()}><Upload aria-hidden /> Restaurar backup</Button>
          </label>
        </div>
        <p className="text-xs text-muted-foreground">O backup traz despesas, dependentes, limites e configurações. Os arquivos anexados ficam na nuvem; para tê-los no computador, use o pacote de comprovantes (ZIP) em Exportações.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={async () => toast.success(`${await carregarDemo(new Date().getFullYear())} despesas fictícias criadas.`)}>Carregar dados fictícios de demonstração</Button>
          <Button variant="ghost" onClick={async () => toast.success(`${await removerDemo()} registros de demonstração removidos.`)}>Remover dados de demonstração</Button>
        </div>
      </Secao>

      <Folha aberta={novoLimite != null} aoFechar={() => setNovoLimite(null)} titulo="Limite mensal" descricao="IN 334/2026, art. 10, § 1º: o ato fixa o valor e a data de início da vigência.">
        {novoLimite && (
          <div className="grid gap-3">
            <Campo rotulo="Valor">{(id) => <CampoMoeda id={id} valor={novoLimite.valor || null} aoMudar={(v) => setNovoLimite({ ...novoLimite, valor: v ?? 0 })} />}</Campo>
            <Campo rotulo="Início da vigência">{(id) => <Input id={id} type="date" value={novoLimite.inicio_vigencia} onChange={(e) => setNovoLimite({ ...novoLimite, inicio_vigencia: e.target.value })} />}</Campo>
            <Campo rotulo="Fonte (ato que fixou o valor)">{(id) => <Input id={id} value={novoLimite.fonte ?? ''} onChange={(e) => setNovoLimite({ ...novoLimite, fonte: e.target.value })} />}</Campo>
            <Button size="lg" disabled={!novoLimite.valor} onClick={async () => { await salvar('limites', novoLimite); toast.success('Limite salvo.'); setNovoLimite(null) }}>Salvar</Button>
          </div>
        )}
      </Folha>
    </>
  )
}
