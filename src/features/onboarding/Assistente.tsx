import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Aviso, Logo, Rodape } from '@/components/comum'
import { Button } from '@/components/ui/button'
import { AVISO_LIMITE_PADRAO } from '@/domain/limites'
import { NOME_APP } from '@/domain/avisos'
import { usePerfil, useTitular } from '@/data/repositorio'
import { marcarOnboardingConcluido } from '@/data/perfil'
import { FormTitular, ListaDependentes } from '../config/Beneficiarios'

/** Assistente de primeiro uso: perfil do titular e dependentes. Tudo opcional, pode pular. */
export default function Assistente() {
  const perfil = usePerfil()
  const titular = useTitular()
  const [passo, setPasso] = useState(1)
  const navegar = useNavigate()
  const concluir = async () => {
    await marcarOnboardingConcluido()
    navegar('/', { replace: true })
  }

  return (
    <div className="flex min-h-dvh flex-col bg-muted/40">
      <main className="mx-auto w-full max-w-xl flex-1 p-4">
        <div className="mb-4 flex items-center gap-3"><Logo /><span className="font-semibold">{NOME_APP}</span></div>
        <div className="rounded-2xl bg-card p-5 ring-1 ring-foreground/5">
          <p className="text-sm text-muted-foreground">Passo {passo} de 3</p>
          {passo === 1 && (
            <div className="grid gap-4">
              <h1 className="text-xl font-bold tracking-wide uppercase">Olá{perfil?.nome ? `, ${perfil.nome.split(' ')[0]}` : ''}!</h1>
              <p>Este app ajuda a controlar seus gastos com saúde, os reembolsos do auxílio-saúde e a montar a documentação. Ele <strong>não</strong> envia pedidos ao portal oficial.</p>
              <Aviso nivel="aviso" fonte="IN 334/2026, art. 10; resumo jornalístico (fonte secundária)">{AVISO_LIMITE_PADRAO}</Aviso>
              <Button size="lg" onClick={() => setPasso(2)}>Começar</Button>
            </div>
          )}
          {passo === 2 && (
            <div className="grid gap-4">
              <h1 className="text-xl font-bold tracking-wide uppercase">Seus dados de titular (opcional)</h1>
              {titular && <FormTitular titular={titular} aoSalvar={() => setPasso(3)} />}
              <Button variant="ghost" onClick={() => setPasso(3)}>Pular</Button>
            </div>
          )}
          {passo === 3 && (
            <div className="grid gap-4">
              <h1 className="text-xl font-bold tracking-wide uppercase">Dependentes (opcional)</h1>
              <ListaDependentes />
              <Button size="lg" onClick={concluir}>Concluir</Button>
            </div>
          )}
          {passo < 3 && <Button variant="link" className="mt-2" onClick={concluir}>Pular assistente</Button>}
        </div>
      </main>
      <Rodape />
    </div>
  )
}
