// A quoted run has to open on a special character, and an apostrophe inside it is doubled
export function escapeIcuLiteral(text: string, hash = false) {
  const pattern = hash ? /'|[{}#][{}#']*/gu : /'|[{}][{}']*/gu;
  return text.replace(pattern, (run) => {
    if (run === "'") return "''";
    return `'${run.replaceAll("'", "''")}'`;
  });
}
