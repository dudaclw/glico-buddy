# Onboarding e ativação — design

Substitui a parte de entrada de `2026-12-01-onboarding-anamnese-design.md`. A ficha de saúde continua como lá, mas o convite muda de momento.

## Por quê
O onboarding é medido pela ativação, não pela conclusão do fluxo. Antes eram 8 a 9 passos e uma ida ao e-mail antes do primeiro registro: login obrigatório, conta, confirmação de e-mail, 4 telas e uma home vazia.

## Ativação (definição inicial, confirmar no beta)
- **Adulto:** registros em 3 dias diferentes nos primeiros 7.
- **Cuidador:** o mesmo, mais um segundo cuidador ativo (quando o convite existir).
- Quem atinge o marco precisa reter pelo menos 2x mais do que quem não atinge. `src/services/activation.ts` guarda a regra.

## Fluxo
1. **Boas-vindas.** "Já tenho conta" leva ao login.
2. **Para quem é o NIVELO?** e o mínimo: o nome e a meta (padrão 70–180). O tipo de diabetes e a data de nascimento do adulto saíram da entrada, porque não mudam nada no app. A data de nascimento da criança fica, porque é exigida pela LGPD (art. 14).
3. **Consentimento parental** (criança até 12 anos) e **consentimento LGPD**. Nada é salvo antes do aceite.
4. **Primeiro registro**, sem conta, com o período sugerido pela hora. Tem um botão discreto "Registrar depois", para ninguém inventar um número só para passar.
5. **Subir à superfície:** a mensagem ("Tudo pronto para cuidar da Lia" / "Tudo pronto, Rafael"), o oceano sobe e os cartões da home entram um de cada vez. Com "reduzir movimento" ligado, nada se desloca.

## A conta vem depois do primeiro valor
- O app funciona sem conta, com os dados só no aparelho. O login não é mais obrigatório para entrar.
- A conta é pedida com um motivo concreto: um cartão no 3º registro e, se for fechado, de novo no 7º. Fora isso, fica o aviso "Seus registros estão só neste celular" na home e no Perfil.
- Ao criar a conta, o consentimento dado no onboarding é reaproveitado e não é pedido de novo.
- **Entrar numa conta que já tem dados: juntar, nunca apagar.** Os registros do aparelho que não estão na nuvem sobem, e as duplicatas (mesmo id ou mesma leitura do mesmo perfil) viram uma só. Um perfil de criança do aparelho com o mesmo nome de um da nuvem vira o da nuvem; os outros perfis do aparelho são mantidos. O ATP ganho no aparelho antes de entrar soma ao da conta. `mergeOnSignIn` em `syncMeasurements.ts`, com teste em `scripts/check-merge.ts` (e `localExtras` em `scripts/check-sync-measurements.ts`).

## Home na primeira semana
- **Gráfico de exemplo**, marcado como "EXEMPLO", até haver 3 dias de registros.
- **Primeiros passos** (3 itens): registrar, ativar lembretes e um 3º item que depende do perfil. Para o adulto é gerar o primeiro PDF. Para o cuidador é criar a conta, até o convite de outro cuidador existir.
- O **convite para a ficha de saúde** só aparece depois da ativação (3 dias com registro), e não mais no 2º dia.

## Pendências
- **Login com Apple e Google:** precisa configurar os provedores no Supabase. Se o Google entrar, o da Apple entra junto, por regra da Apple.
- **Lembretes:** o item "Ativar lembretes" pede a permissão de notificação do navegador, mas o envio (notificação web) ainda não existe (Bloco Z, F2).
- **Convite de outro cuidador:** ainda não existe; quando existir, substitui "criar conta" no checklist do cuidador.
