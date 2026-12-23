/**
 * In-memory stand-ins for firebase-admin's Firestore (`db`), Auth (`adminAuth`) and
 * `FieldValue`, used by the admin API tests and the local admin demo. Never used in production.
 *
 * They copy the real SDK where the admin API depends on it:
 * - a query leaves out documents that lack a field it filters or orders on;
 * - a query that needs a composite or collection-group index fails with code 9
 *   (FAILED_PRECONDITION) unless that index is declared, in the shape of firestore.indexes.json;
 * - update() on a missing document fails with code 5, create() on an existing one with code 6;
 * - undefined field values are refused, as Firestore does by default;
 * - timestamps read back as Timestamp-like objects with toDate();
 * - an ID token carries the custom claims its account had when the token was issued.
 */

// ── Firestore values ────────────────────────────────────────

export class FakeTimestamp {
  constructor(ms) { this._ms = ms }
  toDate() { return new Date(this._ms) }
  toMillis() { return this._ms }
  // The real Timestamp serialises to this shape too, which is why responses must convert it.
  toJSON() { return { _seconds: Math.floor(this._ms / 1000), _nanoseconds: (this._ms % 1000) * 1e6 } }
}

class Transform {
  constructor(op, arg) { this.op = op; this.arg = arg }
}

export const FakeFieldValue = {
  serverTimestamp: () => new Transform('serverTimestamp'),
  delete: () => new Transform('delete'),
  increment: n => new Transform('increment', n),
  arrayUnion: (...values) => new Transform('arrayUnion', values),
  arrayRemove: (...values) => new Transform('arrayRemove', values),
}

const isPlainObject = v => v !== null && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype

function clone(v) {
  if (Array.isArray(v)) return v.map(clone)
  if (isPlainObject(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)]))
  return v // primitives, FakeTimestamp (immutable)
}

function equal(a, b) {
  if (a instanceof FakeTimestamp && b instanceof FakeTimestamp) return a.toMillis() === b.toMillis()
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => equal(x, b[i]))
  if (isPlainObject(a) && isPlainObject(b)) {
    const ka = Object.keys(a)
    return ka.length === Object.keys(b).length && ka.every(k => equal(a[k], b[k]))
  }
  return a === b
}

// Firestore orders values by type first, then within the type.
const typeRank = v => {
  if (v === null) return 0
  if (typeof v === 'boolean') return 1
  if (typeof v === 'number') return 2
  if (v instanceof FakeTimestamp) return 3
  if (typeof v === 'string') return 4
  if (Array.isArray(v)) return 6
  return 7
}

function compareValues(a, b) {
  const ra = typeRank(a)
  const rb = typeRank(b)
  if (ra !== rb) return ra - rb
  if (a instanceof FakeTimestamp) return a.toMillis() - b.toMillis()
  if (typeof a === 'string' || typeof a === 'number') return a < b ? -1 : a > b ? 1 : 0
  if (typeof a === 'boolean') return Number(a) - Number(b)
  return 0
}

function getField(data, path) {
  let v = data
  for (const part of String(path).split('.')) {
    if (!isPlainObject(v) || !(part in v)) return undefined
    v = v[part]
  }
  return v
}

function rejectUndefined(data, where = '') {
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) throw new Error(`Cannot use "undefined" as a Firestore value (found in field "${where}${k}").`)
    if (isPlainObject(v)) rejectUndefined(v, `${where}${k}.`)
  }
}

function applyTransform(target, key, t) {
  switch (t.op) {
    case 'delete': delete target[key]; break
    case 'serverTimestamp': target[key] = new FakeTimestamp(Date.now()); break
    case 'increment': target[key] = (typeof target[key] === 'number' ? target[key] : 0) + t.arg; break
    case 'arrayUnion': {
      const arr = Array.isArray(target[key]) ? [...target[key]] : []
      for (const x of t.arg) if (!arr.some(y => equal(x, y))) arr.push(clone(x))
      target[key] = arr
      break
    }
    case 'arrayRemove':
      target[key] = (Array.isArray(target[key]) ? target[key] : []).filter(y => !t.arg.some(x => equal(x, y)))
      break
    default: throw new Error(`unknown transform ${t.op}`)
  }
}

/** Writes `data` into `target`. With merge, nested maps merge field by field, as set(..., {merge}) does. */
function writeFields(target, data, merge, allowDelete) {
  for (const [k, v] of Object.entries(data)) {
    if (v instanceof Transform) {
      if (v.op === 'delete' && !allowDelete) throw new Error('FieldValue.delete() needs update() or set() with {merge: true}.')
      applyTransform(target, k, v)
    } else if (isPlainObject(v)) {
      if (merge && isPlainObject(target[k])) writeFields(target[k], v, true, allowDelete)
      else { const fresh = {}; writeFields(fresh, v, false, false); target[k] = fresh }
    } else {
      target[k] = clone(v)
    }
  }
}

const codeError = (code, message) => Object.assign(new Error(`${code} ${message}`), { code })
const segments = path => String(path).split('/').filter(Boolean)
const lastSegment = path => segments(path).at(-1)
const parentPath = path => segments(path).slice(0, -1).join('/')

let autoIdCounter = 0
const autoId = () => `auto${Date.now().toString(36)}${(++autoIdCounter).toString(36).padStart(4, '0')}`

function checkId(id) {
  if (typeof id !== 'string' || !id || id.includes('/')) {
    throw new Error(`Value for argument "documentPath" must point to a document, got "${id}".`)
  }
}

// ── Snapshots ───────────────────────────────────────────────

function project(data, mask) {
  if (!mask) return data
  const out = {}
  for (const field of mask) {
    const v = getField(data, field)
    if (v === undefined) continue
    const parts = String(field).split('.')
    let o = out
    parts.slice(0, -1).forEach(p => { o[p] ??= {}; o = o[p] })
    o[parts.at(-1)] = v
  }
  return out
}

class FakeDocSnapshot {
  constructor(ref, data, mask) {
    this.ref = ref
    this.id = ref.id
    this.exists = data !== undefined
    this._data = this.exists ? project(data, mask) : undefined
  }
  data() { return this.exists ? clone(this._data) : undefined }
  get(field) { return this.exists ? clone(getField(this._data, field)) : undefined }
}

class FakeQuerySnapshot {
  constructor(docs) {
    this.docs = docs
    this.size = docs.length
    this.empty = docs.length === 0
  }
  forEach(fn) { this.docs.forEach(fn) }
}

// ── Queries ─────────────────────────────────────────────────

const EQUALITY_OPS = new Set(['==', 'in', 'array-contains', 'array-contains-any'])
const OPS = new Set(['==', '!=', '<', '<=', '>', '>=', 'in', 'not-in', 'array-contains', 'array-contains-any'])

function matches(data, { field, op, value }) {
  const v = getField(data, field)
  if (v === undefined) return false
  switch (op) {
    case '==': return equal(v, value)
    case '!=': return !equal(v, value)
    case '<': return typeRank(v) === typeRank(value) && compareValues(v, value) < 0
    case '<=': return typeRank(v) === typeRank(value) && compareValues(v, value) <= 0
    case '>': return typeRank(v) === typeRank(value) && compareValues(v, value) > 0
    case '>=': return typeRank(v) === typeRank(value) && compareValues(v, value) >= 0
    case 'in': return value.some(x => equal(v, x))
    case 'not-in': return !value.some(x => equal(v, x))
    case 'array-contains': return Array.isArray(v) && v.some(x => equal(x, value))
    case 'array-contains-any': return Array.isArray(v) && v.some(x => value.some(y => equal(x, y)))
    default: return false
  }
}

export class FakeQuery {
  constructor(db, source) {
    this._db = db
    this._source = source // { collectionPath } or { groupId }
    this._filters = []
    this._orders = []
    this._limit = null
    this._cursor = null
    this._mask = null
  }

  _derive(patch) {
    const q = new FakeQuery(this._db, this._source)
    Object.assign(q, {
      _filters: this._filters, _orders: this._orders, _limit: this._limit,
      _cursor: this._cursor, _mask: this._mask,
    }, patch)
    return q
  }

  where(field, op, value) {
    if (!OPS.has(op)) throw new Error(`Invalid operator "${op}".`)
    if ((op === 'in' || op === 'not-in' || op === 'array-contains-any') && (!Array.isArray(value) || value.length === 0 || value.length > 30)) {
      throw new Error(`"${op}" needs a list of 1 to 30 values.`)
    }
    if (value === undefined) throw new Error('Cannot use "undefined" in a query filter.')
    return this._derive({ _filters: [...this._filters, { field, op, value }] })
  }

  orderBy(field, direction = 'asc') {
    if (direction !== 'asc' && direction !== 'desc') throw new Error(`Invalid direction "${direction}".`)
    return this._derive({ _orders: [...this._orders, { field, direction }] })
  }

  limit(n) { return this._derive({ _limit: n }) }

  /** Field values for the orderBy clauses, or one document snapshot (its values, then its path). */
  startAfter(...values) {
    if (values.length === 1 && values[0] instanceof FakeDocSnapshot) {
      const snap = values[0]
      if (!snap.exists) throw new Error('Cannot use a document that does not exist as a query cursor.')
      const data = this._db._docs.get(snap.ref.path)
      return this._derive({ _cursor: [...this._orders.map(o => getField(data, o.field)), { path: snap.ref.path }] })
    }
    if (values.length > this._orders.length) throw new Error('Too many cursor values for the orderBy clauses.')
    return this._derive({ _cursor: values })
  }

  select(...fields) { return this._derive({ _mask: fields }) }

  count() {
    return {
      get: async () => {
        this._checkIndex()
        const count = this._run().length
        return { data: () => ({ count }) }
      },
    }
  }

  async get() {
    this._checkIndex()
    return new FakeQuerySnapshot(this._run().map(({ path, data }) => new FakeDocSnapshot(this._db.doc(path), data, this._mask)))
  }

  _collectionId() { return this._source.groupId ?? lastSegment(this._source.collectionPath) }

  _checkIndex() {
    const group = Boolean(this._source.groupId)
    const fields = new Set([...this._filters.map(f => f.field), ...this._orders.map(o => o.field)])
    if (fields.size === 0) return
    const collectionId = this._collectionId()
    const scope = group ? 'COLLECTION_GROUP' : 'COLLECTION'
    if (fields.size === 1) {
      // Single-field indexes are automatic for collections, but not for collection groups.
      if (!group || this._db._hasOverride(collectionId, [...fields][0], scope)) return
      throw this._db._needsIndex(collectionId, scope, fields)
    }
    // Equality-only queries on a collection can merge single-field indexes.
    if (!group && this._orders.length === 0 && this._filters.every(f => EQUALITY_OPS.has(f.op))) return
    const found = this._db._indexes.some(ix =>
      ix.collectionGroup === collectionId
      && (ix.queryScope ?? 'COLLECTION') === scope
      && ix.fields.length === fields.size
      && ix.fields.every(f => fields.has(f.fieldPath))
      && this._orders.every(o => {
        const f = ix.fields.find(x => x.fieldPath === o.field)
        return f && (f.order ?? 'ASCENDING') === (o.direction === 'desc' ? 'DESCENDING' : 'ASCENDING')
      }))
    if (!found) throw this._db._needsIndex(collectionId, scope, fields)
  }

  _run() {
    let docs = this._db._docsFor(this._source)
    for (const f of this._filters) docs = docs.filter(d => matches(d.data, f))
    for (const o of this._orders) docs = docs.filter(d => getField(d.data, o.field) !== undefined)
    const lastDir = this._orders.at(-1)?.direction ?? 'asc'
    docs.sort((a, b) => {
      for (const o of this._orders) {
        const c = compareValues(getField(a.data, o.field), getField(b.data, o.field))
        if (c) return o.direction === 'desc' ? -c : c
      }
      const c = a.path < b.path ? -1 : a.path > b.path ? 1 : 0
      return lastDir === 'desc' ? -c : c
    })
    if (this._cursor) {
      docs = docs.filter(d => {
        for (let i = 0; i < this._cursor.length; i++) {
          const value = this._cursor[i]
          if (isPlainObject(value) && 'path' in value) {
            // A snapshot cursor ends with the document path, ordered like the last orderBy.
            const c = d.path < value.path ? -1 : d.path > value.path ? 1 : 0
            return lastDir === 'desc' ? c < 0 : c > 0
          }
          const o = this._orders[i]
          const c = compareValues(getField(d.data, o.field), value)
          if (c) return o.direction === 'desc' ? c < 0 : c > 0
        }
        return false // equal on every cursor field: startAfter skips it
      })
    }
    if (this._limit != null) docs = docs.slice(0, this._limit)
    return docs
  }
}

export class FakeCollectionRef extends FakeQuery {
  constructor(db, path) {
    super(db, { collectionPath: path })
    this.path = path
    this.id = lastSegment(path)
  }
  get parent() {
    const p = parentPath(this.path)
    return p ? new FakeDocRef(this._db, p) : null
  }
  doc(id) {
    if (id === undefined) id = autoId()
    checkId(id)
    return new FakeDocRef(this._db, `${this.path}/${id}`)
  }
  async add(data) {
    const ref = this.doc()
    await ref.create(data)
    return ref
  }
}

export class FakeDocRef {
  constructor(db, path) {
    this._db = db
    this.path = path
    this.id = lastSegment(path)
  }
  get parent() { return new FakeCollectionRef(this._db, parentPath(this.path)) }
  collection(id) {
    checkId(id)
    return new FakeCollectionRef(this._db, `${this.path}/${id}`)
  }
  async get() { return this._db._snapshot(this.path) }
  async set(data, options) { this._db._apply([{ type: 'set', path: this.path, data, merge: Boolean(options?.merge) }]) }
  async update(data) { this._db._apply([{ type: 'update', path: this.path, data }]) }
  async create(data) { this._db._apply([{ type: 'create', path: this.path, data }]) }
  async delete() { this._db._apply([{ type: 'delete', path: this.path }]) }
  async listCollections() {
    const prefix = `${this.path}/`
    const ids = new Set()
    for (const p of this._db._docs.keys()) {
      if (p.startsWith(prefix)) ids.add(p.slice(prefix.length).split('/')[0])
    }
    return [...ids].sort().map(id => new FakeCollectionRef(this._db, `${this.path}/${id}`))
  }
  isEqual(other) { return other?.path === this.path }
}

class FakeWriteBatch {
  constructor(db) { this._db = db; this._ops = [] }
  _push(op) {
    if (this._ops.length >= 500) throw new Error('A batch can hold at most 500 writes.')
    this._ops.push(op)
    return this
  }
  set(ref, data, options) { return this._push({ type: 'set', path: ref.path, data, merge: Boolean(options?.merge) }) }
  update(ref, data) { return this._push({ type: 'update', path: ref.path, data }) }
  create(ref, data) { return this._push({ type: 'create', path: ref.path, data }) }
  delete(ref) { return this._push({ type: 'delete', path: ref.path }) }
  async commit() { this._db._apply(this._ops) }
}

class FakeTransaction extends FakeWriteBatch {
  async get(refOrQuery) {
    if (this._ops.length) throw new Error('Firestore transactions require all reads to be executed before all writes.')
    return refOrQuery.get()
  }
}

// ── Firestore ───────────────────────────────────────────────

export class FakeFirestore {
  /** @param {{ indexes?: { indexes?: object[], fieldOverrides?: object[] } }} [options] the shape of firestore.indexes.json */
  constructor({ indexes } = {}) {
    this._docs = new Map() // document path → data
    this._indexes = indexes?.indexes ?? []
    this._overrides = indexes?.fieldOverrides ?? []
  }

  collection(path) {
    if (segments(path).length % 2 !== 1) throw new Error(`"${path}" is not a collection path.`)
    return new FakeCollectionRef(this, segments(path).join('/'))
  }

  doc(path) {
    if (segments(path).length % 2 !== 0) throw new Error(`"${path}" is not a document path.`)
    return new FakeDocRef(this, segments(path).join('/'))
  }

  collectionGroup(id) { return new FakeQuery(this, { groupId: id }) }

  async getAll(...args) {
    let mask
    if (args.length && !(args.at(-1) instanceof FakeDocRef)) mask = args.pop()?.fieldMask
    return args.map(ref => this._snapshot(ref.path, mask))
  }

  batch() { return new FakeWriteBatch(this) }

  async runTransaction(fn) {
    const tx = new FakeTransaction(this)
    const result = await fn(tx)
    this._apply(tx._ops)
    return result
  }

  /** Deletes a document or collection and everything under it, like Firestore.recursiveDelete. */
  async recursiveDelete(ref) {
    const prefix = `${ref.path}/`
    for (const p of [...this._docs.keys()]) {
      if (p === ref.path || p.startsWith(prefix)) this._docs.delete(p)
    }
  }

  // ── for tests ──
  /** Every stored document path, sorted. */
  paths() { return [...this._docs.keys()].sort() }
  /** Raw data at a path, or undefined. */
  peek(path) { return clone(this._docs.get(path)) }

  // ── internals ──
  _snapshot(path, mask) { return new FakeDocSnapshot(this.doc(path), this._docs.get(path), mask) }

  _docsFor({ collectionPath, groupId }) {
    const out = []
    for (const [path, data] of this._docs) {
      const parent = parentPath(path)
      if (collectionPath ? parent === collectionPath : lastSegment(parent) === groupId) out.push({ path, data })
    }
    return out
  }

  _hasOverride(collectionId, field, scope) {
    return this._overrides.some(o => o.collectionGroup === collectionId && o.fieldPath === field
      && (o.indexes ?? []).some(ix => (ix.queryScope ?? 'COLLECTION') === scope))
  }

  _needsIndex(collectionId, scope, fields) {
    return codeError(9, `FAILED_PRECONDITION: The query requires an index (${scope} ${collectionId}: ${[...fields].join(', ')}).`)
  }

  /** Applies writes all-or-nothing, as a batch or transaction commit does. */
  _apply(ops) {
    const next = new Map(this._docs)
    for (const op of ops) {
      const current = next.get(op.path)
      if (op.type === 'delete') { next.delete(op.path); continue }
      rejectUndefined(op.data)
      if (op.type === 'create' && current !== undefined) throw codeError(6, `ALREADY_EXISTS: Document already exists: ${op.path}`)
      if (op.type === 'update' && current === undefined) throw codeError(5, `NOT_FOUND: No document to update: ${op.path}`)
      let target
      if (op.type === 'update') {
        target = clone(current)
        for (const [key, value] of Object.entries(op.data)) {
          // update() reads dots as field paths, and replaces maps rather than merging them.
          const parts = key.split('.')
          let o = target
          parts.slice(0, -1).forEach(p => { if (!isPlainObject(o[p])) o[p] = {}; o = o[p] })
          writeFields(o, { [parts.at(-1)]: value }, false, true)
        }
      } else if (op.type === 'set' && op.merge) {
        target = clone(current ?? {})
        writeFields(target, op.data, true, true)
      } else {
        target = {}
        writeFields(target, op.data, false, false)
      }
      next.set(op.path, target)
    }
    this._docs = next
  }
}

// ── Auth ────────────────────────────────────────────────────

const authError = (code, message) => Object.assign(new Error(message), { code })

const PROVIDER_IDS = new Set(['google.com', 'apple.com', 'password', 'phone', 'github.com'])

export class FakeAuth {
  constructor() {
    this._users = new Map()
    this._tokens = new Map()
    this._clock = 0 // orders token issue against revocation
  }

  /**
   * Adds an account. `providers: []` makes an anonymous account.
   * Times are Dates, ISO strings or milliseconds.
   */
  addUser({ uid, email = null, displayName = null, photoURL = null, phoneNumber = null, providers = ['google.com'],
    disabled = false, createdAt = Date.now(), lastSignInAt = createdAt, lastActiveAt = lastSignInAt, claims, emailVerified = true }) {
    providers.forEach(p => { if (!PROVIDER_IDS.has(p)) throw new Error(`unknown provider ${p}`) })
    const utc = t => (t == null ? null : new Date(t).toUTCString())
    this._users.set(uid, {
      uid,
      email: email ? email.toLowerCase() : undefined, // Firebase Auth keeps emails lowercase
      emailVerified: email ? emailVerified : false,
      displayName: displayName ?? undefined,
      photoURL: photoURL ?? undefined,
      phoneNumber: phoneNumber ?? undefined,
      disabled,
      metadata: { creationTime: utc(createdAt), lastSignInTime: utc(lastSignInAt), lastRefreshTime: utc(lastActiveAt) },
      providerData: providers.map(providerId => ({ providerId, uid: `${providerId}:${uid}`, email: email ?? undefined, displayName: displayName ?? undefined })),
      customClaims: claims && Object.keys(claims).length ? { ...claims } : undefined,
      tokensValidAfterTime: utc(createdAt),
      _revokedAt: 0,
    })
    return this
  }

  /** Issues an ID token for an account, carrying its claims as they are now. */
  tokenFor(uid, token = `fake-id-token.${uid}.${this._clock + 1}`) {
    const user = this._users.get(uid)
    if (!user) throw new Error(`no user ${uid}`)
    this._tokens.set(token, {
      uid,
      issuedAt: ++this._clock,
      claims: { ...(user.customClaims ?? {}) },
      provider: user.providerData[0]?.providerId ?? 'anonymous',
      email: user.email,
    })
    return token
  }

  _record(user) {
    const { _revokedAt, ...record } = user
    return structuredClone(record)
  }

  _get(uid) {
    const user = this._users.get(uid)
    if (!user) throw authError('auth/user-not-found', 'There is no user record corresponding to the provided identifier.')
    return user
  }

  async verifyIdToken(token, checkRevoked = false) {
    const t = this._tokens.get(token)
    if (!t) throw authError('auth/argument-error', 'Decoding Firebase ID token failed.')
    if (checkRevoked) {
      const user = this._get(t.uid)
      if (user.disabled) throw authError('auth/user-disabled', 'The user record is disabled.')
      if (t.issuedAt <= user._revokedAt) throw authError('auth/id-token-revoked', 'The Firebase ID token has been revoked.')
    }
    return {
      ...t.claims,
      uid: t.uid,
      sub: t.uid,
      email: t.email,
      auth_time: t.issuedAt,
      firebase: { sign_in_provider: t.provider, identities: {} },
    }
  }

  async getUser(uid) { return this._record(this._get(uid)) }

  async getUserByEmail(email) {
    const user = [...this._users.values()].find(u => u.email && u.email === String(email).toLowerCase())
    if (!user) throw authError('auth/user-not-found', 'There is no user record corresponding to the provided identifier.')
    return this._record(user)
  }

  async getUsers(identifiers) {
    if (identifiers.length > 100) throw authError('auth/maximum-user-count-exceeded', 'At most 100 identifiers.')
    const users = []
    const notFound = []
    for (const id of identifiers) {
      const user = id.uid ? this._users.get(id.uid)
        : id.email ? [...this._users.values()].find(u => u.email === String(id.email).toLowerCase())
          : undefined
      if (user) users.push(this._record(user)); else notFound.push(id)
    }
    return { users, notFound }
  }

  async listUsers(maxResults = 1000, pageToken) {
    if (maxResults > 1000) throw authError('auth/argument-error', 'maxResults must be at most 1000.')
    const all = [...this._users.values()].sort((a, b) => (a.uid < b.uid ? -1 : 1))
    const start = pageToken ? all.findIndex(u => u.uid > pageToken) : 0
    const page = start < 0 ? [] : all.slice(start, start + maxResults)
    const more = start >= 0 && start + maxResults < all.length
    return { users: page.map(u => this._record(u)), pageToken: more ? page.at(-1).uid : undefined }
  }

  async updateUser(uid, properties) {
    const user = this._get(uid)
    for (const [k, v] of Object.entries(properties)) {
      if (!['disabled', 'displayName', 'photoURL', 'email'].includes(k)) throw new Error(`fake updateUser: ${k} not supported`)
      user[k] = v
    }
    return this._record(user)
  }

  async setCustomUserClaims(uid, claims) {
    const user = this._get(uid)
    if (claims && JSON.stringify(claims).length > 1000) throw authError('auth/claims-too-large', 'Claims too large.')
    user.customClaims = claims && Object.keys(claims).length ? { ...claims } : undefined
  }

  async revokeRefreshTokens(uid) {
    const user = this._get(uid)
    user._revokedAt = ++this._clock
    user.tokensValidAfterTime = new Date().toUTCString()
  }

  async deleteUser(uid) {
    this._get(uid)
    this._users.delete(uid)
  }

  // ── for tests ──
  has(uid) { return this._users.has(uid) }
}
