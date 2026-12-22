import { test } from "node:test";
import assert from "node:assert/strict";
import { clientConfig, clusterCa, createRoleSql } from "../scripts/newsletter-db-config.mjs";

const ADMIN = "postgres://doadmin:x@host:25060/defaultdb?sslmode=require";

test("the admin connection verifies the cluster", () => {
  const ca = clusterCa({ DATABASE_CA_CERT: String.raw`-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----` });
  const config = clientConfig(ADMIN, "krizaka_newsletter", ca);
  assert.equal(config.ssl.rejectUnauthorized, true);
  assert.equal(config.ssl.ca, "-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----");
  assert.equal(new URL(config.connectionString).pathname, "/krizaka_newsletter");
  assert.equal(new URL(config.connectionString).searchParams.has("sslmode"), false);
});

test("no CA, no connection", () => {
  assert.throws(() => clusterCa({}), /DATABASE_CA_CERT is required/);
  assert.throws(() => clusterCa({ DATABASE_CA_CERT: "unset" }), /DATABASE_CA_CERT is required/);
  assert.throws(() => clientConfig(ADMIN, "defaultdb", undefined), /DATABASE_CA_CERT is required/);
});

test("a quote in the password is escaped by the driver", () => {
  const seen = [];
  const client = { escapeLiteral: (v) => (seen.push(v), "'escaped'") };
  assert.equal(createRoleSql(client, "pa'ss"), "create role krizaka_newsletter login password 'escaped'");
  assert.deepEqual(seen, ["pa'ss"]);
});
