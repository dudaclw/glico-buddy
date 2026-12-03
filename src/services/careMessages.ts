// Mensagens acolhedoras do perfil cuidador (Regras de produto, doc do plano de lançamento).
// Regras: sempre o nome da criança, nunca "seu filho"; nunca comentar o valor da glicemia;
// nada de orientação clínica. O adulto autônomo mantém o tom direto do tema Padrão.
// Sem imports "@/" para o teste rodar no node (scripts/check-care-messages.ts).

export type Article = "a" | "o";

type Subject = { name: string; article?: Article };

function firstName(name: string) {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return first.charAt(0).toUpperCase() + first.slice(1);
}

/** "a Lia", "o Theo" ou só "Lia" quando o artigo não foi informado. */
export function withArticle({ name, article }: Subject) {
  const first = firstName(name);
  return article ? `${article} ${first}` : first;
}

/** "da Lia", "do Theo" ou "de Lia". */
export function ofSubject({ name, article }: Subject) {
  const first = firstName(name);
  if (article === "a") return `da ${first}`;
  if (article === "o") return `do ${first}`;
  return `de ${first}`;
}

/** "dela", "dele" ou "dessa criança". */
export function pronounOf(article?: Article) {
  if (article === "a") return "dela";
  if (article === "o") return "dele";
  return "dessa criança";
}

export function homeTitle(subject: Subject) {
  return `Como ${withArticle(subject)} está hoje?`;
}

export function reminderMessage(subject: Subject) {
  return `Vamos checar a glicemia ${ofSubject(subject)}?`;
}

export function savedMessage(subject: Subject) {
  return `Pronto, a glicemia ${ofSubject(subject)} foi registrada.`;
}

export function dayCompleteMessage(subject: Subject) {
  return `Hoje vocês registraram todas as medições ${ofSubject(subject)}.`;
}

export function recordedByLine(name: string | undefined) {
  const first = name ? firstName(name) : "";
  return first ? `registrado por ${first}` : "";
}
