/* The pure parts of scripts/newsletter-db.mjs: the admin connection's config and the role statement. */

const NO_CA = "DATABASE_CA_CERT is required: the admin connection verifies the cluster's certificate";

/** The cluster CA as the functions read it (`\n` written as two characters becomes a newline); a missing CA is refused. */
export function clusterCa(env) {
  const raw = env.DATABASE_CA_CERT;
  if (typeof raw !== "string" || raw.trim() === "" || raw === "unset") throw new Error(NO_CA);
  return raw.replaceAll(String.raw`\n`, "\n");
}

/** The `pg` client config for one database of the cluster; the certificate is always verified. */
export function clientConfig(adminUrl, database, ca) {
  if (!ca) throw new Error(NO_CA);
  const url = new URL(adminUrl);
  url.pathname = `/${database}`;
  url.searchParams.delete("sslmode");
  return { connectionString: url.toString(), ssl: { ca, rejectUnauthorized: true } };
}

/** The `create role` statement; the password is quoted by the driver, never by hand. */
export const createRoleSql = (client, password) =>
  `create role krizaka_newsletter login password ${client.escapeLiteral(password)}`;
