import express from "express";
import cors from "cors";
import Database from "better-sqlite3";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUB_DIR = path.join(__dirname, "published");
if (!fs.existsSync(PUB_DIR)) fs.mkdirSync(PUB_DIR, { recursive: true });

const db = new Database(path.join(__dirname, "baukasten.db"));
db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    tokens TEXT NOT NULL DEFAULT '{}',
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS pages (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    is_home INTEGER NOT NULL DEFAULT 0,
    seo TEXT NOT NULL DEFAULT '{}',
    nodes TEXT NOT NULL DEFAULT '[]',
    position INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS pages_project_idx ON pages(project_id);
  CREATE TABLE IF NOT EXISTS versions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    page_id TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS publications (
    slug TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    html TEXT NOT NULL,
    published_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS assets (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    mime TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
`);

// Queries
const getProject = db.prepare("SELECT * FROM projects WHERE id = ?");
const upsertProject = db.prepare(`
  INSERT INTO projects (id, name, tokens, updated_at)
  VALUES (@id, @name, @tokens, @updated_at)
  ON CONFLICT(id) DO UPDATE SET
    name = excluded.name, tokens = excluded.tokens, updated_at = excluded.updated_at
`);

const listPages = db.prepare(
  "SELECT id, name, slug, is_home, position FROM pages WHERE project_id = ? ORDER BY position, name",
);
const getPage = db.prepare("SELECT * FROM pages WHERE id = ?");
const insertPage = db.prepare(`
  INSERT INTO pages (id, project_id, name, slug, is_home, seo, nodes, position, updated_at)
  VALUES (@id, @project_id, @name, @slug, @is_home, @seo, @nodes, @position, @updated_at)
`);
const updatePage = db.prepare(`
  UPDATE pages SET name=@name, slug=@slug, is_home=@is_home, seo=@seo, nodes=@nodes, updated_at=@updated_at
  WHERE id=@id
`);
const deletePage = db.prepare("DELETE FROM pages WHERE id = ?");
const insertVersion = db.prepare(
  "INSERT INTO versions (page_id, payload, created_at) VALUES (?, ?, ?)",
);
const listVersions = db.prepare(
  "SELECT id, created_at FROM versions WHERE page_id = ? ORDER BY id DESC LIMIT 12",
);
const getVersion = db.prepare("SELECT * FROM versions WHERE id = ?");
const trimVersions = db.prepare(
  `DELETE FROM versions WHERE page_id = ? AND id NOT IN (
     SELECT id FROM versions WHERE page_id = ? ORDER BY id DESC LIMIT 12
   )`,
);
const upsertPub = db.prepare(`
  INSERT INTO publications (slug, project_id, html, published_at)
  VALUES (@slug, @project_id, @html, @published_at)
  ON CONFLICT(slug) DO UPDATE SET
    html = excluded.html, published_at = excluded.published_at
`);
const insertAsset = db.prepare(
  "INSERT INTO assets (id, project_id, name, mime, data, created_at) VALUES (?,?,?,?,?,?)",
);
const listAssets = db.prepare(
  "SELECT id, name, mime, created_at FROM assets WHERE project_id = ? ORDER BY created_at DESC",
);
const getAsset = db.prepare("SELECT * FROM assets WHERE id = ?");
const deleteAsset = db.prepare("DELETE FROM assets WHERE id = ?");

const app = express();
app.use(cors());
app.use(express.json({ limit: "12mb" }));

// Project
app.get("/api/project/:id", (req, res) => {
  const row = getProject.get(req.params.id);
  if (!row) return res.json(null);
  res.json({
    id: row.id,
    name: row.name,
    tokens: JSON.parse(row.tokens || "{}"),
    updatedAt: row.updated_at,
    pages: listPages.all(row.id),
  });
});

app.post("/api/project/:id", (req, res) => {
  const { name, tokens } = req.body;
  upsertProject.run({
    id: req.params.id,
    name: name || "Unbenannt",
    tokens: JSON.stringify(tokens || {}),
    updated_at: Date.now(),
  });
  res.json({ ok: true });
});

// Pages
app.get("/api/project/:id/pages", (req, res) => {
  res.json(listPages.all(req.params.id));
});

app.get("/api/page/:pid", (req, res) => {
  const row = getPage.get(req.params.pid);
  if (!row) return res.json(null);
  res.json({
    id: row.id,
    project_id: row.project_id,
    name: row.name,
    slug: row.slug,
    is_home: !!row.is_home,
    seo: JSON.parse(row.seo || "{}"),
    nodes: JSON.parse(row.nodes || "[]"),
    updatedAt: row.updated_at,
  });
});

app.post("/api/project/:id/pages", (req, res) => {
  const { name, slug, isHome } = req.body;
  const id = `p${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const pos = listPages.all(req.params.id).length;
  insertPage.run({
    id,
    project_id: req.params.id,
    name: name || "Neue Seite",
    slug: (slug || "neue-seite").replace(/^\/+/, ""),
    is_home: isHome ? 1 : 0,
    seo: "{}",
    nodes: "[]",
    position: pos,
    updated_at: Date.now(),
  });
  res.json({ ok: true, id });
});

app.put("/api/page/:pid", (req, res) => {
  const prev = getPage.get(req.params.pid);
  if (!prev) return res.status(404).json({ error: "not found" });
  const { name, slug, isHome, seo, nodes } = req.body;
  const now = Date.now();
  updatePage.run({
    id: req.params.pid,
    name: name ?? prev.name,
    slug: (slug ?? prev.slug).replace(/^\/+/, ""),
    is_home: (isHome ?? !!prev.is_home) ? 1 : 0,
    seo: JSON.stringify(seo ?? JSON.parse(prev.seo || "{}")),
    nodes: JSON.stringify(nodes ?? JSON.parse(prev.nodes || "[]")),
    updated_at: now,
  });
  // Version snapshot (only when nodes changed)
  if (nodes !== undefined) {
    insertVersion.run(
      req.params.pid,
      JSON.stringify({
        nodes,
        seo: seo ?? JSON.parse(prev.seo || "{}"),
      }),
      now,
    );
    trimVersions.run(req.params.pid, req.params.pid);
  }
  res.json({ ok: true, savedAt: now });
});

app.delete("/api/page/:pid", (req, res) => {
  deletePage.run(req.params.pid);
  res.json({ ok: true });
});

// Versions
app.get("/api/page/:pid/versions", (req, res) => {
  const rows = listVersions.all(req.params.pid);
  res.json(rows.map((r) => ({ id: r.id, createdAt: r.created_at })));
});
app.get("/api/version/:vid", (req, res) => {
  const row = getVersion.get(req.params.vid);
  if (!row) return res.status(404).json({ error: "not found" });
  res.json({
    id: row.id,
    createdAt: row.created_at,
    state: JSON.parse(row.payload),
  });
});

// Publish
app.post("/api/publish/:id", (req, res) => {
  const { pages } = req.body; // [{ slug, html }]
  if (!Array.isArray(pages))
    return res.status(400).json({ error: "pages[] required" });
  const out = [];
  for (const p of pages) {
    const cleanSlug =
      String(p.slug || "index")
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "index";
    const file = path.join(PUB_DIR, `${cleanSlug}.html`);
    fs.writeFileSync(file, p.html, "utf8");
    upsertPub.run({
      slug: cleanSlug,
      project_id: req.params.id,
      html: p.html,
      published_at: Date.now(),
    });
    out.push({
      slug: cleanSlug,
      url: `/published/${cleanSlug}.html`,
    });
  }
  res.json({ ok: true, pages: out });
});

// Assets (base64 data-URL store; keeps it simple & durable for demo)
app.get("/api/project/:id/assets", (req, res) => {
  res.json(
    listAssets.all(req.params.id).map((a) => ({
      id: a.id,
      name: a.name,
      mime: a.mime,
      url: `/api/asset/${a.id}`,
      createdAt: a.created_at,
    })),
  );
});
app.post("/api/project/:id/assets", (req, res) => {
  const { name, mime, data } = req.body;
  if (!name || !data) return res.status(400).json({ error: "name and data required" });
  const id = `a${Date.now()}${Math.floor(Math.random() * 1000)}`;
  insertAsset.run(id, req.params.id, name, mime || "image/png", data, Date.now());
  res.json({ ok: true, id, url: `/api/asset/${id}` });
});
app.get("/api/asset/:aid", (req, res) => {
  const a = getAsset.get(req.params.aid);
  if (!a) return res.status(404).end();
  const m = /^data:([^;]+);base64,(.+)$/.exec(a.data);
  if (!m) return res.status(500).end();
  res.setHeader("Content-Type", m[1]);
  res.setHeader("Cache-Control", "max-age=60");
  res.send(Buffer.from(m[2], "base64"));
});
app.delete("/api/asset/:aid", (req, res) => {
  deleteAsset.run(req.params.aid);
  res.json({ ok: true });
});

app.use(
  "/published",
  express.static(PUB_DIR, { extensions: ["html"], maxAge: 0 }),
);

app.get("/api/health", (_, res) => res.json({ ok: true, time: Date.now() }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Baukasten-API läuft auf http://localhost:${PORT}`);
});
