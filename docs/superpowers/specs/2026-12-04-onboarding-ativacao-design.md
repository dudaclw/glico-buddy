# Onboarding e ativação (04/12/2026)

Objetivo: a pessoa registra a primeira glicemia em menos de 1 minuto, sem conta, e o app pede a
conta só depois que ela já viu valor. Nada do que foi registrado se perde ao criar ou entrar
numa conta.

## Conta opcional

- O app funciona sem conta: os dados ficam no `localStorage`, como no modo local.
- Com o Supabase configurado e sem sessão, o app mostra:
  - o aviso "Seus registros estão só neste celular" na home e no Perfil, com "Criar conta";
  - o cartão "Crie sua conta" no 3º registro. Se a pessoa fechar, ele volta no 7º registro.
    Fechado de novo, some (o aviso continua).
- Criar conta reaproveita o consentimento do onboarding (`consentAt`): a tela de cadastro não
  pede de novo e diz que o aceite já foi dado. Sem `consentAt` (raro), o aceite continua pedido.
- "Já tenho conta" na primeira tela do onboarding leva ao login.

## Entrar numa conta que já tem dados

Junta o que está no celular com a nuvem, sem apagar nem duplicar (`mergeOnSignIn`, testado em
`scripts/check-merge.ts`):

- Medições: a nuvem + as do celular que não existem lá (mesmo id, ou mesmo dia, hora, período e
  valor, contam como a mesma).
- Perfis de cuidado: um perfil do celular com o mesmo tipo e o mesmo nome de um da nuvem vira o
  da nuvem, e as medições passam a apontar para ele. Os outros perfis do celular são mantidos.
- ATP: o que foi ganho no celular antes de entrar soma ao da conta.

## Entrada mais curta

1. Boas-vindas
2. Para quem é: adulto informa só o nome e a meta; cuidador informa o próprio nome.
   Saíram o tipo de diabetes e a data de nascimento do adulto (não mudavam nada no app).
3. Criança (só cuidador): nome, artigo, data de nascimento (exigida pela LGPD), tipo, meta.
4. Autorização do responsável (só criança com menos de 12 anos)
5. Seus dados de saúde (consentimento LGPD)
6. **Primeiro registro**: campo de glicemia, período sugerido pela hora do celular, botões
   "Registrar" e "Registrar depois".

Ao terminar, a transição **subir à superfície**: o oceano do onboarding sobe e revela a home.
Com "reduzir movimento" ligado no celular, nada se desloca: o oceano só some.

## Home da primeira semana

- Enquanto houver menos de 3 dias com registro: cartão "Sua semana vai ficar assim", marcado
  **EXEMPLO**, com uma linha tracejada sobre a faixa da meta.
- Checklist **Primeiros passos** (some quando tudo estiver feito):
  1. Fazer o primeiro registro
  2. Registrar em 3 dias diferentes
  3. Criar conta para não perder os registros (só sem conta; com conta, já vem marcado)

## Ficha de saúde

O convite só aparece a partir de 3 dias com registro (antes era a partir do 2º dia de uso).
