# Onboarding e anamnese — design

## Por quê
Hoje a pessoa sai do login direto para `/app`, sem boas-vindas, sem consentimento e sem perguntas. Os dados vão para o Supabase, e glicemia é dado sensível pela LGPD (art. 5º, II e art. 11). A anamnese tem dois usos: **personalizar o app** (metas, períodos, insulina) e **completar o relatório em PDF para o médico** (`src/utils/glucosePdf.ts`).

## Objetivos
- A pessoa chega à fazenda em até 1 minuto e faz o primeiro registro.
- Consentimento específico e destacado antes de qualquer dado de saúde ser salvo na nuvem.
- No 2º dia de uso, o app convida para a ficha de saúde completa, que depois aparece no PDF.

## Fora do escopo
- Orientação clínica, cálculo de dose ou alertas baseados na ficha (o app **não é dispositivo médico**).
- Compartilhar a ficha com terceiros além do PDF que a própria pessoa gera.

## Anti-objetivos
- Recompensar com ATP o preenchimento de dados de saúde. Isso enfraquece o consentimento "livre" e contraria a regra do jogo de premiar o hábito.
- Travar o app até a ficha completa estar preenchida.

## Abordagens consideradas
- **Só a entrada curta, com a ficha opcional no Perfil:** é leve, mas a ficha corre o risco de nunca ser preenchida.
- **A anamnese completa logo na entrada:** os dados chegam completos, mas a pessoa enfrenta um formulário longo antes de ver o app.
- **Ficha como missões que rendem ATP:** descartada por causa da LGPD e da regra do jogo.
- **Escolhida (pela pessoa dona do produto):** entrada curta + ficha completa no 2º dia, numa sessão só.

## Fluxo

### 1. Entrada (rota `/onboarding`, 4 telas, uma ideia por tela, com barra de progresso)
1. **Boas-vindas:** o mascote e a frase "registre, cuide da fazenda".
2. **Consentimento:** o texto lista o que é coletado (glicemias, insulina, ficha de saúde), para quê (diário, relatório pessoal), onde fica (conta Supabase) e como revogar (Perfil → apagar ficha / excluir conta). O checkbox **não vem marcado**. Sem aceite, a pessoa não avança.
3. **Sobre você:** nome, data de nascimento, tipo de diabetes e tratamento atual (sem insulina / insulina basal / basal + rápida / bomba).
4. **Sua meta:** faixa-alvo (padrão 70–180, com "meu médico passou outra" para editar) e se quer lembretes. Termina em "Fazer meu primeiro registro", que leva para `/app/new`.

O nome da fazenda continua só no Perfil, porque não é essencial na entrada.

### 2. Convite para a ficha (2º dia)
- **Condição:** a entrada foi concluída num dia anterior ao de hoje (pela data local) e a ficha não está completa.
- **O que aparece:** um cartão em tela cheia ao abrir `/app`, com "Completar agora" e "Agora não".
- **Se a pessoa pular:** o convite volta no dia seguinte. Depois de 3 "agora não", o convite em tela cheia para e sobra só um cartão discreto na home.
- **Outros caminhos:** a ficha também fica sempre acessível pelo Perfil, e é sugerida ao gerar o PDF quando está vazia.

### 3. Ficha de saúde (rota `/app/health`, 5 blocos curtos, cada um com "pular")
1. **Diagnóstico:** ano do diagnóstico e médico(a) que acompanha (opcional).
2. **Tratamento:**
   - insulinas: nome e dose habitual, em texto livre;
   - outros remédios para diabetes, com múltipla escolha (metformina, iSGLT2, GLP-1, sulfonilureia, outro);
   - se usa sensor contínuo (não / Libre / Dexcom / outro).
3. **Exames:** última HbA1c (% e mês/ano), peso e altura.
4. **Hipoglicemias:**
   - quantas vezes ficou abaixo de 70 nos últimos 3 meses (nenhuma / 1–3 / 4–10 / mais de 10);
   - se já teve hipo grave, em que precisou da ajuda de outra pessoa (sim/não);
   - se costuma sentir os sintomas (sim / às vezes / não).
5. **Outras condições:** múltipla escolha com hipertensão, colesterol alto, rins, olhos (retinopatia), nervos (neuropatia), coração, tireoide e gestação atual, mais um campo de texto livre.

A ficha conta como "completa" quando todos os blocos foram vistos (salvos ou pulados).

### 4. PDF
O cabeçalho do relatório ganha um bloco "Ficha clínica", com os campos preenchidos e a data da última atualização. Campos vazios não aparecem.

## Dados
- **Migração nova em `profiles`:**
  - `birth_date`: a coluna já existe; passa a ser usada;
  - `treatment TEXT`;
  - `consent_at TIMESTAMPTZ`;
  - `onboarded_at TIMESTAMPTZ`;
  - `health_record JSONB`, que guarda a ficha mais `updated_at`;
  - `health_prompt JSONB`, com `{ dismissals, lastShown }`.
- **Por que JSONB:** os campos da ficha são muitos, todos opcionais, e só são exibidos e impressos, nunca consultados.
- **Local:** o `UserProfile` em `src/services/profile.ts` ganha os mesmos campos e segue o padrão atual (localStorage + `pushProfile` em `cloudSync.ts`). Tudo passa por `normalizeProfile`, que valida os tipos e limites.
- **Revogação:** no Perfil, "Apagar ficha de saúde" zera `health_record`. A exclusão de conta já existe.

## Pessoas que já usam o app
Quem já tem perfil e não tem `consent_at` vê só a tela de consentimento. O resto da entrada fica pré-preenchido e é pulado. O convite da ficha segue a mesma regra do 2º dia, contando a partir do consentimento.

## Decisões que tomei (revisar)
- Um consentimento único cobre o diário e a ficha, porque os dois servem à mesma finalidade, já listada no texto.
- O consentimento é obrigatório para usar o app, já que sincronizar na nuvem é o funcionamento básico dele.
- A regra de "3 agora não" para encerrar o convite em tela cheia.
- As opções de resposta das hipoglicemias e a lista de condições. O ideal é validar com um(a) profissional de saúde antes de lançar.

## Fica a critério de quem implementa
Visual das telas (seguindo `CozyCard`/`PixelMascot`), textos finais e a ordem interna dos campos.
