import { env } from "cloudflare:workers";
import { ENTITY_NAMES } from "@/lib/entities";

const parseRecord = (row) => ({
  ...JSON.parse(row.data),
  id: row.id,
  created_date: row.created_date,
  updated_date: row.updated_date,
});

const jsonPath = (key) => `$."${key.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

function whereClause(entity, query) {
  const clauses = ["entity = ?"];
  const bindings = [entity];
  for (const [key, value] of Object.entries(query)) {
    const path = jsonPath(key);
    if (value === null) {
      clauses.push("json_type(data, ?) = 'null'");
      bindings.push(path);
    } else {
      clauses.push("json_extract(data, ?) = ?");
      bindings.push(path, typeof value === "boolean" ? Number(value) : typeof value === "object" ? JSON.stringify(value) : value);
    }
  }
  return { sql: clauses.join(" AND "), bindings };
}

function createEntity(db, entity) {
  const filter = async (query = {}, options = {}) => {
    const sort = options.sort || "-created_date";
    const descending = sort.startsWith("-");
    const field = descending ? sort.slice(1) : sort;
    const offset = Math.max(0, Number(options.offset) || 0);
    const limit = Math.min(1000, Math.max(0, Number(options.limit ?? 100)));
    const orderBy =
      field === "id" || field === "created_date" || field === "updated_date"
        ? field
        : "json_extract(data, ?)";
    const { sql, bindings } = whereClause(entity, query);
    const sortBindings = orderBy.startsWith("json_extract") ? [jsonPath(field)] : [];
    const { results } = await db
      .prepare(
        `SELECT id, created_date, updated_date, data FROM app_records WHERE ${sql} ORDER BY ${orderBy} ${descending ? "DESC" : "ASC"} LIMIT ? OFFSET ?`,
      )
      .bind(...bindings, ...sortBindings, limit, offset)
      .all();
    return results.map(parseRecord);
  };

  return {
    async get(id) {
      const row = await db
        .prepare("SELECT id, created_date, updated_date, data FROM app_records WHERE entity = ? AND id = ?")
        .bind(entity, id)
        .first();
      if (!row) throw new Error(`${entity} record not found`);
      return parseRecord(row);
    },
    filter,
    async list(options = {}) {
      return filter({}, options);
    },
    async count(query = {}) {
      const { sql, bindings } = whereClause(entity, query);
      const result = await db.prepare(`SELECT COUNT(*) AS count FROM app_records WHERE ${sql}`).bind(...bindings).first();
      return result.count;
    },
    async create(input) {
      const now = new Date().toISOString();
      const record = {
        ...input,
        id: input.id || crypto.randomUUID(),
        created_date: input.created_date || now,
        updated_date: input.updated_date || now,
      };
      const { id, created_date, updated_date, ...data } = record;
      await db
        .prepare("INSERT INTO app_records (id, entity, created_date, updated_date, data) VALUES (?, ?, ?, ?, ?)")
        .bind(id, entity, created_date, updated_date, JSON.stringify(data))
        .run();
      return record;
    },
    async bulkCreate(inputs) {
      if (!inputs.length) return [];
      const now = new Date().toISOString();
      const records = inputs.map((input) => ({
        ...input,
        id: input.id || crypto.randomUUID(),
        created_date: input.created_date || now,
        updated_date: input.updated_date || now,
      }));
      const statements = records.map((record) => {
        const { id, created_date, updated_date, ...data } = record;
        return db
          .prepare("INSERT INTO app_records (id, entity, created_date, updated_date, data) VALUES (?, ?, ?, ?, ?)")
          .bind(id, entity, created_date, updated_date, JSON.stringify(data));
      });
      await db.batch(statements);
      return records;
    },
    async update(id, changes) {
      const current = await this.get(id);
      const record = { ...current, ...changes, id, updated_date: new Date().toISOString() };
      const { created_date, updated_date, ...data } = record;
      await db
        .prepare("UPDATE app_records SET created_date = ?, updated_date = ?, data = ? WHERE entity = ? AND id = ?")
        .bind(created_date, updated_date, JSON.stringify(data), entity, id)
        .run();
      return record;
    },
    async deleteMany(query = {}) {
      const { sql, bindings } = whereClause(entity, query);
      const result = await db.prepare(`DELETE FROM app_records WHERE ${sql}`).bind(...bindings).run();
      return { deleted: result.meta.changes };
    },
  };
}

export function getDatabase() {
  if (!env.DB) throw new Error("D1 binding DB is missing. Configure it in wrangler.jsonc.");
  return {
    entities: Object.fromEntries(ENTITY_NAMES.map((entity) => [entity, createEntity(env.DB, entity)])),
  };
}
