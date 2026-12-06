# Bloco A (F1): visão do cuidador

Fonte: doc "NIVELO — Plano de implementação, estratégia e lançamento" (Bloco A e Regras de produto),
design system NIVELO e canvas "teste do tema Acolhedor".

Escopo desta etapa: só os itens F1. Compartilhamento entre cuidadores (F2) e plano pago (F3) ficam fora.
Decisões: Acolhedor escuro = opção "Madrugada acolhedora"; fazenda e ATP continuam por conta.

## Modelo de dados

- **Conta** (`profiles`, uma por usuário): nome do responsável (`caregiver_name`), para quem é o app
  (`care_for`: `self` | `other`), perfil ativo, fazenda, lembretes, consentimento LGPD.
- **Perfil de cuidado** (`care_profiles`, vários por conta): a pessoa cujas glicemias são registradas.
  `kind` = `child` (cuidador) ou `self` (adulto). Nome, artigo (a/o), nascimento, tipo, tratamento,
  metas, ficha de saúde, consentimento parental (quando, quem, versão do texto).
- **Medição**: ganha `profile_id`, `recorded_by` (usuário) e `recorded_by_name`.
- RLS: perfil só do dono; medição só entra em perfil do próprio usuário.
- Migração: cada conta existente ganha um perfil a partir dos dados de `profiles`, e as medições
  passam a apontar para ele. `profile_id` fica opcional para não quebrar versões antigas do app.

No aparelho, `glicotrack_care_profiles` guarda os perfis e o ativo. `getUserProfile()` continua
devolvendo a visão do perfil ativo (conta + perfil), então as telas não mudam de contrato.

## Telas

1. Onboarding: "Para quem é o NIVELO?" → responsável: seu nome → criança: nome, artigo,
   nascimento, tipo, meta → consentimento parental (se menor de 12 anos) → consentimento LGPD.
2. Adicionar outro perfil (irmão) pelo seletor do título, reaproveitando os passos da criança.
3. Tema Acolhedor (claro e escuro "Madrugada acolhedora") por tokens; o atum segue `mark`/`accent`.
4. Início do cuidador: "Boa noite, Mariana" + "Como a Lia está hoje?" com troca de perfil.
5. Mensagens acolhedoras (Regras de produto) e "registrado por" nas medições.
6. `docs/textos-para-revisao.md`: todos os textos de onboarding e de glicemia para o profissional.

## Fora desta etapa

Convite de outro cuidador, "Quem cuidou hoje" com várias pessoas, "Avisar o outro cuidador",
limite do plano grátis, rodízio de aplicação, relatórios avançados.
