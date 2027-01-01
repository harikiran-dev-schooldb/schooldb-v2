import { CONTACT_MODEL_RELATIONS } from "./server-contact-models.ts";
import { SERVER_CONTACT_FIELDS, SERVER_CONTACT_JSON_FIELDS, SERVER_CONTACT_PREFIX, serverContactEnabled, serverContactStrict, fullContactSearch } from "./server-contact-contract.ts";
import { ContactEncryptionError, contactKeyring, contactLookupPrefixes, encryptServerContact, decryptServerContact } from "./server-contact-crypto.ts";

type ObjectValue = Record<string, unknown>;
function object(value: unknown): value is ObjectValue { return !!value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype; }
function clone(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(clone);
  if (object(value)) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, clone(item)]));
  return value;
}
const fields = (model: string) => SERVER_CONTACT_FIELDS[model] ?? [];
const jsonFields = (model: string) => SERVER_CONTACT_JSON_FIELDS[model] ?? [];
const relation = (model: string, name: string) => CONTACT_MODEL_RELATIONS[model]?.[name];
const never = (field: string) => ({ [field]: { equals: "__schooldb_contact_exact_search_only__" } });

function match(model: string, field: string, condition: unknown): ObjectValue {
  if (condition === null) return { [field]: null };
  if (typeof condition === "string") return { OR: [
    ...contactLookupPrefixes(model, field, condition).map(prefix => ({ [field]: { startsWith: prefix } })),
    // Mixed-storage compatibility exists only during the fenced migration.
    { [field]: /email|replyTo/i.test(field) ? { equals: condition, mode: "insensitive" } : condition },
  ] };
  if (!object(condition)) throw new ContactEncryptionError();
  const clauses: unknown[] = [];
  for (const [operator, value] of Object.entries(condition)) {
    if (operator === "mode") continue;
    if (operator === "equals") clauses.push(match(model, field, value));
    else if (operator === "not") clauses.push({ NOT: match(model, field, value) });
    else if ((operator === "in" || operator === "notIn") && Array.isArray(value)) {
      const expression = { OR: value.map(item => match(model, field, item)) };
      clauses.push(operator === "notIn" ? { NOT: expression } : expression);
    } else if ((operator === "contains" || operator === "startsWith" || operator === "endsWith") && typeof value === "string") {
      // Name/admission-number branches still work. Encrypted contacts support
      // full-number/full-email matching, never a misleading plaintext scan.
      clauses.push(fullContactSearch(field, value) ? match(model, field, value) : never(field));
    } else throw new ContactEncryptionError();
  }
  return { AND: clauses };
}

function where(model: string, value: unknown): unknown {
  if (Array.isArray(value)) return value.map(item => where(model, item));
  if (!object(value)) return value;
  const result: ObjectValue = {}, clauses: unknown[] = [];
  for (const [name, item] of Object.entries(value)) {
    if (["AND", "OR", "NOT"].includes(name)) result[name] = where(model, item);
    else if (fields(model).includes(name)) clauses.push(match(model, name, item));
    else if (jsonFields(model).includes(name)) throw new ContactEncryptionError();
    else if (relation(model, name) && object(item)) {
      const target = relation(model, name)!;
      const operators = ["some", "every", "none", "is", "isNot"];
      result[name] = Object.keys(item).some(key => operators.includes(key))
        ? Object.fromEntries(Object.entries(item).map(([key, nested]) => [key, where(target, nested)])) : where(target, item);
    } else if (object(item) && name.includes("_") && Object.keys(item).some(key => fields(model).includes(key))) {
      // Compound unique inputs cannot be replaced with non-unique predicates.
      throw new ContactEncryptionError();
    } else result[name] = item;
  }
  if (clauses.length) result.AND = [...(Array.isArray(result.AND) ? result.AND : result.AND ? [result.AND] : []), ...clauses];
  return result;
}

function data(model: string, value: unknown): unknown {
  if (Array.isArray(value)) return value.map(item => data(model, item));
  if (!object(value)) return value;
  const result: ObjectValue = { ...value };
  for (const [name, item] of Object.entries(value)) {
    if (fields(model).includes(name)) {
      if (item === null || item === undefined) continue;
      if (typeof item === "string") result[name] = encryptServerContact(model, name, item);
      else if (object(item) && Object.keys(item).length === 1 && "set" in item && (typeof item.set === "string" || item.set === null)) result[name] = { set: item.set === null ? null : encryptServerContact(model, name, item.set) };
      else throw new ContactEncryptionError();
    } else if (jsonFields(model).includes(name)) {
      if (item !== null && item !== undefined && !(typeof item === "object" && ["JsonNull", "DbNull", "AnyNull"].includes(item.constructor.name))) result[name] = { _sdbc: encryptServerContact(model, name, JSON.stringify(item)) };
    } else if (relation(model, name) && object(item)) {
      const target = relation(model, name)!;
      result[name] = Object.fromEntries(Object.entries(item).map(([operation, nested]) => {
        if (["create", "createMany", "update", "updateMany", "upsert", "connectOrCreate"].includes(operation)) {
          const transform = (entry: unknown): unknown => {
            if (!object(entry)) return entry;
            if (operation === "create") return data(target, entry);
            const child = { ...entry };
            for (const key of ["data", "create", "update"]) if (key in child) child[key] = data(target, child[key]);
            if ("where" in child) child.where = where(target, child.where);
            // Nested update accepts either {where,data} or just child fields.
            return operation === "update" && !("data" in child) ? data(target, child) : child;
          };
          return [operation, Array.isArray(nested) ? nested.map(transform) : transform(nested)];
        }
        return [operation, operation === "connect" || operation === "set" || operation === "delete" ? where(target, nested) : nested];
      }));
    }
  }
  return result;
}

export function protectContactArgs(model: string, operation: string, input: unknown) {
  const result = clone(input) as ObjectValue;
  if (!object(result)) return result;
  const configured = !!process.env.SCHOOLDB_SERVER_CONTACT_KEYS;
  const enabled = serverContactEnabled();
  if (enabled) contactKeyring(); // Missing/bad keys never cause a plaintext write.
  if (configured || enabled) {
    if (result.where) result.where = where(model, result.where);
    if (result.cursor && object(result.cursor) && Object.keys(result.cursor).some(field => fields(model).includes(field))) throw new ContactEncryptionError();
    if (["findUnique", "findUniqueOrThrow", "upsert"].includes(operation) && object(input) && object(input.where) && Object.keys(input.where).some(field => fields(model).includes(field))) throw new ContactEncryptionError();
    if (operation === "groupBy" && Array.isArray(result.by) && result.by.some(field => fields(model).includes(String(field)))) throw new ContactEncryptionError();
    const order = Array.isArray(result.orderBy) ? result.orderBy : result.orderBy ? [result.orderBy] : [];
    if (order.some(item => object(item) && Object.keys(item).some(field => fields(model).includes(field)))) throw new ContactEncryptionError();
  }
  if (enabled) for (const key of ["data", "create", "update"]) if (key in result) result[key] = data(model, result[key]);
  for (const selection of ["select", "include"]) {
    if (!object(result[selection])) continue;
    result[selection] = Object.fromEntries(Object.entries(result[selection]).map(([name, nested]) => [name,
      relation(model, name) && object(nested) ? protectContactArgs(relation(model, name)!, "findMany", nested) : nested]));
  }
  return result;
}

export function revealContactResult(model: string, value: unknown): unknown {
  if (Array.isArray(value)) return value.map(item => revealContactResult(model, item));
  if (!object(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([name, item]) => {
    if (fields(model).includes(name) && typeof item === "string") {
      if (item.startsWith(SERVER_CONTACT_PREFIX)) return [name, decryptServerContact(model, name, item)];
      if (serverContactStrict()) throw new ContactEncryptionError();
    }
    if (jsonFields(model).includes(name) && object(item) && typeof item._sdbc === "string") return [name, JSON.parse(decryptServerContact(model, name, item._sdbc))];
    if (jsonFields(model).includes(name) && item !== null && serverContactStrict()) throw new ContactEncryptionError();
    return [name, relation(model, name) ? revealContactResult(relation(model, name)!, item) : item];
  }));
}
