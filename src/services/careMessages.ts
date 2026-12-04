// Mensagens acolhedoras do perfil cuidador (Regras de produto, doc do plano de lançamento).
// Regras: sempre o nome da criança, nunca "seu filho"; nunca comentar o valor da glicemia;
// nada de orientação clínica. O adulto autônomo mantém o tom direto do tema Padrão.
// Sem imports "@/" para o teste rodar no node (scripts/check-care-messages.ts).

export type Article = "a" | "o";

/** `generic`: o nome é uma palavra comum ("criança"), não um nome próprio. */
type Subject = { name: string; article?: Article; generic?: boolean };

function displayName({ name, generic }: Subject) {
  return generic ? name.trim() : firstName(name);
}

function firstName(name: string) {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return first.charAt(0).toUpperCase() + first.slice(1);
}

/** "a Lia", "o Theo" ou só "Lia" quando o artigo não foi informado. */
export function withArticle(subject: Subject) {
  const { article } = subject;
  const first = displayName(subject);
  return article ? `${article} ${first}` : first;
}

/** "da Lia", "do Theo" ou "de Lia". */
export function ofSubject(subject: Subject) {
  const { article } = subject;
  const first = displayName(subject);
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
