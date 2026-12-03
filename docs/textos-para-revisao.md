# Textos para revisão por profissional de saúde

Regra de produto: todo texto que fala de glicemia alta ou baixa, e os textos de entrada e
consentimento, passam por um profissional de saúde antes de ir ao ar. Esta lista junta esses
textos como estão no código hoje. `[nome]` é o nome da criança; `a`/`o` vem do artigo escolhido.

Status: **aguardando revisão** (ninguém revisou ainda). Anotar ao lado de cada item: aprovado,
ou o texto sugerido.

## Onboarding (`src/routes/onboarding.tsx`)

| Tela | Texto |
| --- | --- |
| Boas-vindas | "Sempre em movimento. O atum não pode parar de nadar. O cuidado com a glicemia também é contínuo, e a gente nada junto com você." |
| Meta | "Um ponto de partida comum. Combine a meta com a equipe de saúde." (sugere 70 a 180 mg/dL) |
| Autorização do responsável | "Como [a nome] tem menos de 12 anos, a Lei Geral de Proteção de Dados (art. 14) pede a autorização específica de um dos pais ou do responsável legal para tratar os dados de saúde [dela/dele]." |
| Autorização do responsável | "Sou mãe, pai ou responsável legal por [nome] e autorizo o tratamento dos dados de saúde [dela/dele] para essas finalidades." |
| Seus dados de saúde | Itens: dados coletados, finalidade, armazenamento, compartilhamento, seus direitos. |
| Seus dados de saúde | "Lembrete não é alarme: o NIVELO não monitora [a nome]. Os lembretes avisam a hora de medir, mas não acompanham a glicemia sozinhos." |
| Seus dados de saúde | "Aviso importante. O NIVELO é uma ferramenta de registro e não é um dispositivo médico. As informações exibidas não substituem a orientação da equipe de saúde." |

## Glicemia na tela inicial (`src/routes/app.index.tsx`)

| Situação | Texto |
| --- | --- |
| Acima da meta | "Acontece. Anotar o que você comeu ajuda a entender esse número depois." + botão "Adicionar refeição" |
| Abaixo da meta | "Glicemia baixa" / "Siga agora o plano para glicemia baixa combinado com sua equipe de saúde." |
| Abaixo da meta | Botão "Lembrar de medir de novo" (lembrete em 15 min, só com o app aberto) |
| Tendência | "Estável", "Subindo", "Caindo" (diferença de 15 mg/dL ou mais entre as duas últimas) |

Ponto de atenção para a revisão: no perfil cuidador, "Anotar o que você comeu" fala com o
responsável, mas quem comeu foi a criança.

## Mensagens acolhedoras do cuidador (`src/services/careMessages.ts`)

| Onde | Texto |
| --- | --- |
| Título da home | "Como [a nome] está hoje?" |
| Nenhuma medição hoje | "Vamos checar a glicemia [da nome]?" |
| Registro salvo | "Pronto, a glicemia [da nome] foi registrada." |
| Dia completo | "Hoje vocês registraram todas as medições [da nome]." |

## Relatórios (`src/routes/app.reports.tsx`)

| Situação | Texto |
| --- | --- |
| Padrão encontrado | "[Momento], X de Y medições ficaram abaixo/acima da meta." / "Pode ser um bom assunto para a próxima consulta." |
| Sem padrão | "Nenhum momento do dia ficou fora da meta com frequência." |
