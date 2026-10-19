// Compatibility for the application's parameterized queries; never accepts user SQL.
export function postgresSql(sql: string) {
  let parameter = 0;
  const ignore = /^INSERT OR IGNORE /i.test(sql);
  sql = sql.replace(/^INSERT OR IGNORE /i, 'INSERT ');
  sql = sql.replace(/'([^']|'')*'|"([^"]|"")*"|\?|\b[A-Za-z_][A-Za-z_0-9]*\b/g, token => {
    if (token.startsWith("'") || token.startsWith('"')) return token;
    if (token === '?') return '$' + (++parameter);
    if (token === 'user' || /[a-z][A-Z]/.test(token)) return '"' + token + '"';
    if (token.toUpperCase() === 'LIKE') return 'ILIKE';
    return token;
  });
  sql = sql.replace(/(\$\d+) IS NULL/g, '$1::text IS NULL');
  return ignore ? sql + ' ON CONFLICT DO NOTHING' : sql;
}
