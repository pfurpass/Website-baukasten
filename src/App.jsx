import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  Monitor, Tablet, Smartphone, Undo2, Redo2, Eye, Rocket, Moon, Sun, Search,
  LayoutGrid, Layers, Sparkles, Palette, Settings2, ChevronRight, ChevronDown,
  Keyboard, ChevronLeft, Trash2, Copy, Plus, Image as ImageIcon, Save, History,
  RotateCcw, X, Upload, FlaskConical, Code2, Search as SearchIcon,
  PanelLeftClose, PanelRightClose, PanelLeftOpen, PanelRightOpen,
  LayoutTemplate, Settings, Star, GripVertical, Pencil, FileText, Home,
  Globe, Check, CheckCircle2, ArrowRight, Menu as MenuIcon,
} from "lucide-react";

import {
  COMPONENT_LIBRARY, DEFAULT_STYLES, TEMPLATES, SHORTCUTS, FONT_FAMILIES,
  makeNode, nextId,
} from "./data";

const PROJECT_ID = "default";
const API = (p) => `/api${p}`;

// ---------- Tree helpers ----------
function cloneTree(nodes) {
  return nodes.map((n) => ({
    ...n,
    content: deepClone(n.content),
    styles: {
      base: { ...(n.styles?.base || {}) },
      tablet: { ...(n.styles?.tablet || {}) },
      mobile: { ...(n.styles?.mobile || {}) },
    },
    effects: { ...(n.effects || {}) },
    children: cloneTree(n.children || []),
  }));
}
function deepClone(v) {
  if (v == null || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map(deepClone);
  const o = {};
  for (const k in v) o[k] = deepClone(v[k]);
  return o;
}
function findAndUpdate(nodes, id, updater) {
  return nodes.map((n) => {
    if (n.id === id) return updater(n);
    if (n.children?.length)
      return { ...n, children: findAndUpdate(n.children, id, updater) };
    return n;
  });
}
function findNode(nodes, id) {
  for (const n of nodes) {
    if (n.id === id) return n;
    const c = findNode(n.children || [], id);
    if (c) return c;
  }
  return null;
}
function findParent(nodes, id, parentId = "ROOT") {
  for (const n of nodes) {
    if (n.id === id) return parentId;
    const p = findParent(n.children || [], id, n.id);
    if (p) return p;
  }
  return null;
}
function removeNode(nodes, id) {
  const out = [];
  for (const n of nodes) {
    if (n.id === id) continue;
    out.push({ ...n, children: removeNode(n.children || [], id) });
  }
  return out;
}
function insertInto(nodes, parentId, node, index = null) {
  if (parentId === "ROOT") {
    const copy = [...nodes];
    if (index == null) copy.push(node);
    else copy.splice(index, 0, node);
    return copy;
  }
  return nodes.map((n) => {
    if (n.id === parentId) {
      const kids = [...(n.children || [])];
      if (index == null) kids.push(node);
      else kids.splice(index, 0, node);
      return { ...n, children: kids };
    }
    return { ...n, children: insertInto(n.children || [], parentId, node, index) };
  });
}
function deepDuplicate(node) {
  return {
    ...node,
    id: nextId(),
    content: deepClone(node.content),
    styles: {
      base: { ...(node.styles?.base || {}) },
      tablet: { ...(node.styles?.tablet || {}) },
      mobile: { ...(node.styles?.mobile || {}) },
    },
    effects: { ...(node.effects || {}) },
    children: (node.children || []).map(deepDuplicate),
  };
}
function insertAfter(nodes, afterId, newNode) {
  let inserted = false;
  const walk = (list) => {
    const out = [];
    for (const n of list) {
      if (n.id === afterId) {
        out.push({ ...n, children: walk(n.children || []) });
        out.push(newNode);
        inserted = true;
      } else out.push({ ...n, children: walk(n.children || []) });
    }
    return out;
  };
  const r = walk(nodes);
  return inserted ? r : [...nodes, newNode];
}
function containsId(node, id) {
  if (node.id === id) return true;
  for (const c of node.children || []) if (containsId(c, id)) return true;
  return false;
}

// ---------- Reducer ----------
const initialState = {
  past: [],
  present: {
    nodes: [],
    selectedId: null,
    tokens: {
      primary: "#6366f1",
      text: "#0f172a",
      muted: "#64748b",
      bg: "#ffffff",
      fontHeading: "Inter, sans-serif",
      fontBody: "Inter, sans-serif",
      spacingUnit: 8,
    },
  },
  future: [],
};
function reducer(state, action) {
  const { present } = state;
  const push = (next) => ({
    past: [...state.past, present].slice(-50),
    present: next,
    future: [],
  });
  switch (action.type) {
    case "HYDRATE":
      return { past: [], present: action.state, future: [] };
    case "SET_NODES":
      return push({ ...present, nodes: action.nodes });
    case "SELECT":
      return { ...state, present: { ...present, selectedId: action.id } };
    case "ADD_NODE": {
      const { node, parentId, index } = action;
      return push({
        ...present,
        nodes: insertInto(present.nodes, parentId || "ROOT", node, index),
        selectedId: node.id,
      });
    }
    case "UPDATE_NODE":
      return push({
        ...present,
        nodes: findAndUpdate(present.nodes, action.id, action.updater),
      });
    case "REMOVE_NODE":
      return push({
        ...present,
        nodes: removeNode(present.nodes, action.id),
        selectedId:
          present.selectedId === action.id ? null : present.selectedId,
      });
    case "DUPLICATE_NODE": {
      const src = findNode(present.nodes, action.id);
      if (!src) return state;
      const dup = deepDuplicate(src);
      return push({
        ...present,
        nodes: insertAfter(present.nodes, action.id, dup),
        selectedId: dup.id,
      });
    }
    case "SET_TOKENS":
      return push({
        ...present,
        tokens: { ...present.tokens, ...action.tokens },
      });
    case "LOAD_TEMPLATE":
      return push({ ...present, nodes: action.nodes, selectedId: null });
    case "UNDO": {
      if (!state.past.length) return state;
      const previous = state.past[state.past.length - 1];
      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [present, ...state.future],
      };
    }
    case "REDO": {
      if (!state.future.length) return state;
      const next = state.future[0];
      return {
        past: [...state.past, present],
        present: next,
        future: state.future.slice(1),
      };
    }
    default:
      return state;
  }
}

// ---------- Persisted prefs ----------
const PREFS_KEY = "baukasten.prefs";
function loadPrefs() {
  try { return JSON.parse(localStorage.getItem(PREFS_KEY) || "{}"); } catch { return {}; }
}
function savePrefs(p) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch {}
}

// ---------- Root App ----------
export default function App() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { nodes, selectedId, tokens } = state.present;

  const prefs = loadPrefs();
  const [dark, setDark] = useState(prefs.dark ?? false);
  const [viewport, setViewport] = useState(prefs.viewport ?? "desktop");
  const [leftOpen, setLeftOpen] = useState(prefs.leftOpen ?? true);
  const [rightOpen, setRightOpen] = useState(prefs.rightOpen ?? true);

  const [leftTab, setLeftTab] = useState("components");
  const [rightTab, setRightTab] = useState("style");
  const [bpTab, setBpTab] = useState("base");
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);
  const [seoOpen, setSeoOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [pagesOpen, setPagesOpen] = useState(false);
  const [abMode, setAbMode] = useState(false);
  const [projectName, setProjectName] = useState("Mein erstes Projekt");
  const [saveStatus, setSaveStatus] = useState("idle");
  const [savedAt, setSavedAt] = useState(null);
  const [versions, setVersions] = useState([]);
  const [librarySearch, setLibrarySearch] = useState("");
  const [snap, setSnap] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);
  const [dropIndicator, setDropIndicator] = useState(null); // { parentId, index }
  const [loaded, setLoaded] = useState(false);

  // Pages
  const [pages, setPages] = useState([]);
  const [currentPageId, setCurrentPageId] = useState(null);
  const [seo, setSeo] = useState({ title: "", description: "", slug: "/" });

  useEffect(() => savePrefs({ dark, viewport, leftOpen, rightOpen }), [dark, viewport, leftOpen, rightOpen]);
  useEffect(() => { document.documentElement.classList.toggle("dark", dark); }, [dark]);

  const initRef = useRef(false);
  // Init: load project + pages, create one if empty
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    (async () => {
      try {
        let r = await fetch(API(`/project/${PROJECT_ID}`));
        let data = await r.json();
        if (!data) {
          await fetch(API(`/project/${PROJECT_ID}`), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: projectName, tokens }),
          });
          r = await fetch(API(`/project/${PROJECT_ID}`));
          data = await r.json();
        }
        if (data.name) setProjectName(data.name);
        if (data.tokens && Object.keys(data.tokens).length) {
          dispatch({ type: "SET_TOKENS", tokens: data.tokens });
        }
        let list = data.pages || [];
        if (list.length === 0) {
          const resp = await fetch(API(`/project/${PROJECT_ID}/pages`), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "Start", slug: "index", isHome: true }),
          });
          const { id: newId } = await resp.json();
          list = await (await fetch(API(`/project/${PROJECT_ID}/pages`))).json();
          setCurrentPageId(newId);
        } else {
          const home = list.find((p) => p.is_home) || list[0];
          setCurrentPageId(home.id);
        }
        setPages(list);
      } catch (e) {
        console.warn("Init failed", e);
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  // Load current page content whenever currentPageId changes
  useEffect(() => {
    if (!currentPageId) return;
    (async () => {
      const r = await fetch(API(`/page/${currentPageId}`));
      const data = await r.json();
      if (!data) return;
      dispatch({
        type: "HYDRATE",
        state: {
          nodes: data.nodes || [],
          selectedId: null,
          tokens: state.present.tokens,
        },
      });
      setSeo(data.seo || { title: data.name, description: "", slug: data.slug });
      setSavedAt(new Date(data.updatedAt));
      const vr = await fetch(API(`/page/${currentPageId}/versions`));
      const vl = await vr.json();
      setVersions(vl.map((v) => ({ id: v.id, at: new Date(v.createdAt) })));
    })();
  }, [currentPageId]);

  // Save project meta (name + tokens) — debounced
  useEffect(() => {
    if (!loaded) return;
    const id = setTimeout(() => {
      fetch(API(`/project/${PROJECT_ID}`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: projectName, tokens }),
      });
    }, 800);
    return () => clearTimeout(id);
  }, [projectName, tokens, loaded]);

  // Save current page — debounced
  useEffect(() => {
    if (!loaded || !currentPageId) return;
    setSaveStatus("dirty");
    const id = setTimeout(async () => {
      try {
        setSaveStatus("saving");
        const r = await fetch(API(`/page/${currentPageId}`), {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nodes, seo }),
        });
        const data = await r.json();
        if (data.ok) {
          setSavedAt(new Date(data.savedAt));
          setSaveStatus("saved");
          const vr = await fetch(API(`/page/${currentPageId}/versions`));
          const vl = await vr.json();
          setVersions(vl.map((v) => ({ id: v.id, at: new Date(v.createdAt) })));
        } else setSaveStatus("error");
      } catch {
        setSaveStatus("error");
      }
    }, 1000);
    return () => clearTimeout(id);
  }, [state.present.nodes, seo, currentPageId, loaded]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault(); dispatch({ type: "UNDO" });
      } else if ((mod && e.key.toLowerCase() === "z" && e.shiftKey) || (mod && e.key.toLowerCase() === "y")) {
        e.preventDefault(); dispatch({ type: "REDO" });
      } else if (mod && e.key.toLowerCase() === "d" && selectedId) {
        e.preventDefault(); dispatch({ type: "DUPLICATE_NODE", id: selectedId });
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedId && !isTextEditingActive()) {
        e.preventDefault(); dispatch({ type: "REMOVE_NODE", id: selectedId });
      } else if (mod && e.key === "/") { e.preventDefault(); setShortcutsOpen((s) => !s); }
      else if (mod && e.key === "[") { e.preventDefault(); setLeftOpen((s) => !s); }
      else if (mod && e.key === "]") { e.preventDefault(); setRightOpen((s) => !s); }
      else if (mod && e.key.toLowerCase() === "p") { e.preventDefault(); setPreviewOpen(true); }
      else if (e.key === "Escape") { dispatch({ type: "SELECT", id: null }); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId]);

  const selectedNode = useMemo(
    () => (selectedId ? findNode(nodes, selectedId) : null),
    [nodes, selectedId],
  );

  const canvasWidths = { desktop: 1180, tablet: 820, mobile: 390 };
  const deviceLabel = {
    desktop: "Desktop · 1180px",
    tablet: "Tablet · 820px",
    mobile: "Mobile · 390px",
  };

  // ---------- DnD ----------
  const onLibraryDragStart = (e, type) => {
    e.dataTransfer.setData("text/baukasten-new", type);
    e.dataTransfer.effectAllowed = "copy";
  };
  const performDrop = useCallback(
    (e, parentId = "ROOT", index = null) => {
      e.preventDefault();
      e.stopPropagation();
      setDragOverId(null);
      setSnap(null);
      setDropIndicator(null);

      const newType = e.dataTransfer.getData("text/baukasten-new");
      const moveId = e.dataTransfer.getData("text/baukasten-move");
      if (newType) {
        let node;
        if (newType === "columns") {
          node = makeNode("columns", null, [
            makeNode("container", { padding: 16 }, []),
            makeNode("container", { padding: 16 }, []),
            makeNode("container", { padding: 16 }, []),
          ]);
        } else if (["section", "container", "form", "card"].includes(newType)) {
          node = makeNode(newType, null, []);
        } else {
          node = makeNode(newType);
        }
        dispatch({ type: "ADD_NODE", node, parentId, index });
      } else if (moveId) {
        const src = findNode(nodes, moveId);
        if (!src) return;
        if (containsId(src, parentId)) return;
        // If moving within the same parent and the new index is after the
        // current position, subtract 1 because removal shifts siblings left.
        let idx = index;
        const prevParent = findParent(nodes, moveId);
        if (prevParent === parentId && idx != null) {
          const parentKids =
            parentId === "ROOT" ? nodes : findNode(nodes, parentId)?.children || [];
          const curIdx = parentKids.findIndex((n) => n.id === moveId);
          if (curIdx !== -1 && idx > curIdx) idx -= 1;
        }
        const next = removeNode(nodes, moveId);
        const inserted = insertInto(next, parentId, src, idx);
        dispatch({ type: "SET_NODES", nodes: inserted });
        dispatch({ type: "SELECT", id: src.id });
      }
    },
    [nodes],
  );

  return (
    <div
      className="h-screen w-full flex flex-col bg-slate-50 dark:bg-[#0b0d12] text-slate-900 dark:text-slate-100 overflow-hidden"
      style={{ "--primary": tokens.primary }}
    >
      <Toolbar
        projectName={projectName}
        setProjectName={setProjectName}
        viewport={viewport} setViewport={setViewport}
        canUndo={state.past.length > 0}
        canRedo={state.future.length > 0}
        onUndo={() => dispatch({ type: "UNDO" })}
        onRedo={() => dispatch({ type: "REDO" })}
        onPreview={() => setPreviewOpen(true)}
        onPublish={() => setPublishOpen(true)}
        onShortcuts={() => setShortcutsOpen(true)}
        onHistory={() => setHistoryOpen(true)}
        onSeo={() => setSeoOpen(true)}
        onCode={() => setCodeOpen(true)}
        onMedia={() => setMediaOpen(true)}
        onPages={() => setPagesOpen(true)}
        dark={dark} setDark={setDark}
        leftOpen={leftOpen} rightOpen={rightOpen}
        setLeftOpen={setLeftOpen} setRightOpen={setRightOpen}
        savedAt={savedAt} saveStatus={saveStatus}
        abMode={abMode} setAbMode={setAbMode}
        pages={pages} currentPageId={currentPageId}
        setCurrentPageId={setCurrentPageId}
      />

      <div className="flex-1 flex min-h-0 relative">
        {leftOpen && (
          <LeftPanel
            leftTab={leftTab} setLeftTab={setLeftTab}
            onLibraryDragStart={onLibraryDragStart}
            nodes={nodes} selectedId={selectedId}
            dispatch={dispatch} tokens={tokens}
            setTokens={(t) => dispatch({ type: "SET_TOKENS", tokens: t })}
            loadTemplate={(tpl) => dispatch({ type: "LOAD_TEMPLATE", nodes: tpl.build() })}
            librarySearch={librarySearch} setLibrarySearch={setLibrarySearch}
            onClose={() => setLeftOpen(false)}
          />
        )}

        <CanvasArea
          nodes={nodes} selectedId={selectedId}
          dispatch={dispatch} viewport={viewport}
          canvasWidth={canvasWidths[viewport]}
          deviceLabel={deviceLabel[viewport]}
          performDrop={performDrop}
          dragOverId={dragOverId} setDragOverId={setDragOverId}
          snap={snap} setSnap={setSnap}
          dropIndicator={dropIndicator} setDropIndicator={setDropIndicator}
          abMode={abMode} tokens={tokens}
          bpKey={viewport === "desktop" ? bpTab : viewport}
          onSelectNode={(id) => dispatch({ type: "SELECT", id })}
        />

        {rightOpen && (
          <RightPanel
            selectedNode={selectedNode}
            rightTab={rightTab} setRightTab={setRightTab}
            bpTab={bpTab} setBpTab={setBpTab}
            dispatch={dispatch} onClose={() => setRightOpen(false)}
            onOpenMedia={() => setMediaOpen(true)}
          />
        )}

        {!leftOpen && (
          <button onClick={() => setLeftOpen(true)}
            className="absolute left-3 top-4 z-20 p-2 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-soft hover:bg-slate-50 dark:hover:bg-slate-700"
            title="Linkes Panel öffnen">
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        )}
        {!rightOpen && (
          <button onClick={() => setRightOpen(true)}
            className="absolute right-3 top-4 z-20 p-2 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-soft hover:bg-slate-50 dark:hover:bg-slate-700"
            title="Rechtes Panel öffnen">
            <PanelRightOpen className="w-4 h-4" />
          </button>
        )}
      </div>

      {shortcutsOpen && <ShortcutsOverlay onClose={() => setShortcutsOpen(false)} />}
      {mediaOpen && (
        <MediaLibraryDialog
          selectedNode={selectedNode}
          dispatch={dispatch}
          onClose={() => setMediaOpen(false)}
        />
      )}
      {previewOpen && (
        <PreviewOverlay
          nodes={nodes} onClose={() => setPreviewOpen(false)}
          viewport={viewport} canvasWidth={canvasWidths[viewport]}
          tokens={tokens} bpKey={viewport === "desktop" ? bpTab : viewport}
        />
      )}
      {publishOpen && (
        <PublishOverlay
          onClose={() => setPublishOpen(false)}
          projectName={projectName}
          pages={pages} tokens={tokens}
        />
      )}
      {codeOpen && (
        <CodeExportOverlay nodes={nodes} tokens={tokens} onClose={() => setCodeOpen(false)} />
      )}
      {seoOpen && (
        <SeoOverlay seo={seo} setSeo={setSeo} onClose={() => setSeoOpen(false)} />
      )}
      {historyOpen && (
        <HistoryOverlay
          versions={versions}
          onRestore={async (v) => {
            const r = await fetch(API(`/version/${v.id}`));
            const data = await r.json();
            if (data?.state?.nodes) {
              dispatch({
                type: "HYDRATE",
                state: { nodes: data.state.nodes, selectedId: null, tokens },
              });
              setHistoryOpen(false);
            }
          }}
          onClose={() => setHistoryOpen(false)}
        />
      )}
      {pagesOpen && (
        <PagesDialog
          pages={pages} setPages={setPages}
          currentPageId={currentPageId} setCurrentPageId={setCurrentPageId}
          projectId={PROJECT_ID} onClose={() => setPagesOpen(false)}
        />
      )}
    </div>
  );
}

function isTextEditingActive() {
  const a = document.activeElement;
  return a && (a.getAttribute("contenteditable") === "true" || a.tagName === "INPUT" || a.tagName === "TEXTAREA");
}

// ---------- Toolbar ----------
function Toolbar(p) {
  return (
    <div className="h-14 flex items-center justify-between px-3 gap-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 relative z-10">
      <div className="flex items-center gap-2 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-fuchsia-500 flex items-center justify-center text-white font-bold shadow-soft">B</div>
        <div className="hidden md:flex flex-col min-w-0">
          <div className="flex items-center gap-1">
            <input value={p.projectName}
              onChange={(e) => p.setProjectName(e.target.value)}
              className="font-semibold text-sm bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500/40 rounded px-1 -mx-1 max-w-[200px] truncate" />
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
            <SaveIndicator status={p.saveStatus} savedAt={p.savedAt} />
          </div>
        </div>

        <div className="mx-2 h-6 w-px bg-slate-200 dark:bg-slate-700" />

        <PageSwitcher
          pages={p.pages} currentPageId={p.currentPageId}
          setCurrentPageId={p.setCurrentPageId} onOpenPages={p.onPages}
        />

        <div className="mx-2 h-6 w-px bg-slate-200 dark:bg-slate-700" />

        <button onClick={() => p.setLeftOpen(!p.leftOpen)}
          title="Linkes Panel (⌘[)"
          className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300">
          {p.leftOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
        </button>
        <button onClick={() => p.setRightOpen(!p.rightOpen)}
          title="Rechtes Panel (⌘])"
          className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300">
          {p.rightOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
        </button>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
        <DeviceButton active={p.viewport === "desktop"} onClick={() => p.setViewport("desktop")} title="Desktop"><Monitor className="w-4 h-4" /></DeviceButton>
        <DeviceButton active={p.viewport === "tablet"} onClick={() => p.setViewport("tablet")} title="Tablet"><Tablet className="w-4 h-4" /></DeviceButton>
        <DeviceButton active={p.viewport === "mobile"} onClick={() => p.setViewport("mobile")} title="Mobile"><Smartphone className="w-4 h-4" /></DeviceButton>
      </div>

      <div className="flex items-center gap-1">
        <IconBtn title="Rückgängig (⌘Z)" onClick={p.onUndo} disabled={!p.canUndo}><Undo2 className="w-4 h-4" /></IconBtn>
        <IconBtn title="Wiederholen (⇧⌘Z)" onClick={p.onRedo} disabled={!p.canRedo}><Redo2 className="w-4 h-4" /></IconBtn>
        <IconBtn title="Versions-Historie" onClick={p.onHistory}><History className="w-4 h-4" /></IconBtn>
        <IconBtn title="Medien-Bibliothek" onClick={p.onMedia}><ImageIcon className="w-4 h-4" /></IconBtn>
        <IconBtn title="SEO" onClick={p.onSeo}><SearchIcon className="w-4 h-4" /></IconBtn>
        <IconBtn title="Code exportieren" onClick={p.onCode}><Code2 className="w-4 h-4" /></IconBtn>
        <button onClick={() => p.setAbMode(!p.abMode)} title="A/B-Test-Modus"
          className={`h-8 px-2 rounded-md flex items-center gap-1.5 text-xs font-medium transition-colors ${p.abMode ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300" : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"}`}>
          <FlaskConical className="w-4 h-4" />A/B
        </button>
        <IconBtn title="Shortcuts (⌘/)" onClick={p.onShortcuts}><Keyboard className="w-4 h-4" /></IconBtn>
        <IconBtn title={p.dark ? "Heller Modus" : "Dunkler Modus"} onClick={() => p.setDark(!p.dark)}>
          {p.dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </IconBtn>
      </div>

      <div className="flex items-center gap-2">
        <button onClick={p.onPreview}
          className="h-8 px-3 rounded-md text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5">
          <Eye className="w-4 h-4" />Vorschau
        </button>
        <button onClick={p.onPublish}
          className="h-8 px-3 rounded-md text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-600 hover:to-violet-600 shadow-soft flex items-center gap-1.5 transition-all active:scale-[.98]">
          <Rocket className="w-4 h-4" />Veröffentlichen
        </button>
        <div className="ml-1 w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 text-white text-xs font-semibold flex items-center justify-center">PS</div>
      </div>
    </div>
  );
}

function PageSwitcher({ pages, currentPageId, setCurrentPageId, onOpenPages }) {
  const [open, setOpen] = useState(false);
  const current = pages.find((p) => p.id === currentPageId);
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)}
        className="h-8 px-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
        <FileText className="w-3.5 h-3.5 text-slate-400" />
        <span className="max-w-[120px] truncate">{current?.name || "Seite"}</span>
        <ChevronDown className="w-3 h-3 text-slate-400" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <div className="absolute top-full left-0 mt-1 w-56 rounded-lg bg-white dark:bg-slate-800 shadow-popover border border-slate-200 dark:border-slate-700 z-30 p-1 animate-popin">
            {pages.map((pg) => (
              <button key={pg.id}
                onClick={() => { setCurrentPageId(pg.id); setOpen(false); }}
                className={`w-full text-left flex items-center gap-2 px-2 py-1.5 rounded text-xs ${pg.id === currentPageId ? "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300" : "hover:bg-slate-50 dark:hover:bg-slate-700/50"}`}>
                {pg.is_home ? <Home className="w-3 h-3" /> : <FileText className="w-3 h-3" />}
                <span className="flex-1 truncate">{pg.name}</span>
                <span className="text-[10px] text-slate-400 font-mono">/{pg.slug}</span>
              </button>
            ))}
            <div className="border-t border-slate-200 dark:border-slate-700 my-1" />
            <button onClick={() => { setOpen(false); onOpenPages(); }}
              className="w-full text-left flex items-center gap-2 px-2 py-1.5 rounded text-xs text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700/50">
              <Settings className="w-3 h-3" />Seiten verwalten…
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function DeviceButton({ active, children, ...r }) {
  return <button {...r} className={`h-7 w-8 flex items-center justify-center rounded-md text-xs transition-all ${active ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-soft" : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"}`}>{children}</button>;
}
function IconBtn({ children, disabled, ...r }) {
  return <button {...r} disabled={disabled} className={`h-8 w-8 flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 transition-colors ${disabled ? "opacity-40 cursor-not-allowed" : "hover:bg-slate-100 dark:hover:bg-slate-800"}`}>{children}</button>;
}

// ---------- Left Panel ----------
function LeftPanel(p) {
  const tabs = [
    { id: "components", label: "Elemente", icon: LayoutGrid },
    { id: "layers", label: "Ebenen", icon: Layers },
    { id: "templates", label: "Vorlagen", icon: LayoutTemplate },
    { id: "tokens", label: "Tokens", icon: Palette },
  ];
  return (
    <aside className="w-[280px] flex-shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col">
      <div className="flex items-center border-b border-slate-200 dark:border-slate-800">
        <div className="flex-1 flex">
          {tabs.map((t) => {
            const Ic = t.icon; const a = p.leftTab === t.id;
            return (
              <button key={t.id} onClick={() => p.setLeftTab(t.id)} title={t.label}
                className={`flex-1 h-11 flex items-center justify-center gap-1.5 text-xs font-medium relative transition-colors ${a ? "text-indigo-600 dark:text-indigo-300" : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"}`}>
                <Ic className="w-4 h-4" />
                {a && <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-indigo-500 rounded-t-full" />}
              </button>
            );
          })}
        </div>
        <button onClick={p.onClose} className="h-11 w-10 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200" title="Panel schließen">
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto scroll-thin">
        {p.leftTab === "components" && (
          <ComponentLibrary onDragStart={p.onLibraryDragStart} search={p.librarySearch} setSearch={p.setLibrarySearch} />
        )}
        {p.leftTab === "layers" && <LayersPanel nodes={p.nodes} selectedId={p.selectedId} dispatch={p.dispatch} />}
        {p.leftTab === "templates" && <TemplatesPanel onApply={p.loadTemplate} />}
        {p.leftTab === "tokens" && <TokensPanel tokens={p.tokens} setTokens={p.setTokens} />}
      </div>
    </aside>
  );
}

function ComponentLibrary({ onDragStart, search, setSearch }) {
  const term = search.trim().toLowerCase();
  const filtered = COMPONENT_LIBRARY.map((c) => ({ ...c, items: c.items.filter((it) => !term || it.label.toLowerCase().includes(term) || it.type.includes(term)) })).filter((c) => c.items.length > 0);
  return (
    <div className="p-3">
      <div className="relative mb-3">
        <Search className="w-4 h-4 absolute left-2.5 top-2.5 text-slate-400" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Element suchen…"
          className="w-full h-9 pl-8 pr-3 text-sm rounded-md bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-400 focus:bg-white dark:focus:bg-slate-800 focus:outline-none" />
      </div>
      {filtered.map((cat) => (
        <div key={cat.category} className="mb-4">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 dark:text-slate-500 mb-2 px-1">{cat.category}</div>
          <div className="grid grid-cols-2 gap-2">
            {cat.items.map((it) => {
              const Ic = it.icon;
              return (
                <div key={it.type} draggable onDragStart={(e) => onDragStart(e, it.type)}
                  className="group select-none cursor-grab active:cursor-grabbing rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 hover:border-indigo-400 hover:shadow-soft transition-all p-3 flex flex-col items-center gap-2 text-xs text-slate-600 dark:text-slate-300 hover:-translate-y-0.5">
                  <Ic className="w-5 h-5 text-slate-500 group-hover:text-indigo-500 transition-colors" />
                  <span className="font-medium">{it.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function LayersPanel({ nodes, selectedId, dispatch }) {
  if (!nodes.length)
    return <div className="p-6 text-sm text-slate-400 dark:text-slate-500 text-center">Noch keine Ebenen.<br />Ziehe ein Element auf die Leinwand.</div>;
  return <div className="p-2">{nodes.map((n) => <LayerRow key={n.id} node={n} depth={0} selectedId={selectedId} dispatch={dispatch} />)}</div>;
}
function LayerRow({ node, depth, selectedId, dispatch }) {
  const [open, setOpen] = useState(true);
  const hasKids = (node.children || []).length > 0;
  const sel = selectedId === node.id;
  const label = node.name || node.content?.text?.slice?.(0, 24) || node.content?.title || typeLabel(node.type);
  return (
    <>
      <div onClick={() => dispatch({ type: "SELECT", id: node.id })}
        className={`flex items-center gap-1 h-7 px-1 rounded-md cursor-pointer group text-xs ${sel ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200" : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"}`}
        style={{ paddingLeft: 6 + depth * 12 }}>
        {hasKids ? (
          <button onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }} className="w-4 h-4 flex items-center justify-center text-slate-400">
            {open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          </button>
        ) : <span className="w-4" />}
        <span className="flex-1 truncate">{label}</span>
        <button onClick={(e) => { e.stopPropagation(); dispatch({ type: "DUPLICATE_NODE", id: node.id }); }}
          className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700" title="Duplizieren">
          <Copy className="w-3 h-3" />
        </button>
        <button onClick={(e) => { e.stopPropagation(); dispatch({ type: "REMOVE_NODE", id: node.id }); }}
          className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-500/20" title="Löschen">
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
      {open && hasKids && node.children.map((c) => <LayerRow key={c.id} node={c} depth={depth + 1} selectedId={selectedId} dispatch={dispatch} />)}
    </>
  );
}

function TemplatesPanel({ onApply }) {
  return (
    <div className="p-3 space-y-3">
      <div className="text-xs text-slate-500 dark:text-slate-400 mb-1 px-1">Starte mit einer Vorlage</div>
      {TEMPLATES.map((t) => (
        <button key={t.id} onClick={() => onApply(t)}
          className="w-full text-left group block rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 hover:border-indigo-400 hover:shadow-soft transition-all">
          <div className={`h-20 bg-gradient-to-br ${t.gradient} flex items-center justify-center`}>
            <LayoutTemplate className="w-6 h-6 text-white/90" />
          </div>
          <div className="p-2.5">
            <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{t.name}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.description}</div>
          </div>
        </button>
      ))}
    </div>
  );
}

function TokensPanel({ tokens, setTokens }) {
  return (
    <div className="p-3 space-y-4">
      <div>
        <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mb-2">Farben</div>
        <TokenColor label="Primärfarbe" value={tokens.primary} onChange={(v) => setTokens({ primary: v })} />
        <TokenColor label="Text" value={tokens.text} onChange={(v) => setTokens({ text: v })} />
        <TokenColor label="Text schwach" value={tokens.muted} onChange={(v) => setTokens({ muted: v })} />
        <TokenColor label="Canvas-BG" value={tokens.bg} onChange={(v) => setTokens({ bg: v })} />
      </div>
      <div>
        <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mb-2">Typografie</div>
        <Labeled label="Überschrift"><SelectInput value={tokens.fontHeading} options={FONT_FAMILIES} onChange={(v) => setTokens({ fontHeading: v })} /></Labeled>
        <Labeled label="Fließtext"><SelectInput value={tokens.fontBody} options={FONT_FAMILIES} onChange={(v) => setTokens({ fontBody: v })} /></Labeled>
      </div>
      <div>
        <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mb-2">Abstände</div>
        <Labeled label="Basis-Einheit"><NumberInput value={tokens.spacingUnit} onChange={(v) => setTokens({ spacingUnit: v })} suffix="px" /></Labeled>
      </div>
    </div>
  );
}
function TokenColor({ label, value, onChange }) {
  return (
    <div className="flex items-center justify-between mb-2">
      <span className="text-xs text-slate-600 dark:text-slate-300">{label}</span>
      <div className="flex items-center gap-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)}
          className="w-6 h-6 rounded border border-slate-200 dark:border-slate-600 cursor-pointer" />
        <input value={value} onChange={(e) => onChange(e.target.value)}
          className="w-20 text-[11px] font-mono px-1.5 py-1 rounded bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-400 focus:outline-none" />
      </div>
    </div>
  );
}

// ---------- Canvas ----------
function CanvasArea(p) {
  const canvasRef = useRef(null);
  const onCanvasDragOver = (e) => {
    if (Array.from(e.dataTransfer.types).some((t) => t.startsWith("text/baukasten-"))) {
      e.preventDefault();
    }
    if (canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const x = Math.round((e.clientX - rect.left) / 8) * 8;
      const y = Math.round((e.clientY - rect.top) / 8) * 8;
      if (x > 0 && y > 0 && x < rect.width && y < rect.height) p.setSnap({ x, y });
    }
  };

  // root drop zone: insert at proper index based on y
  const onRootDrop = (e) => {
    if (!canvasRef.current) return p.performDrop(e, "ROOT");
    const rect = canvasRef.current.getBoundingClientRect();
    const y = e.clientY;
    const children = canvasRef.current.querySelector("[data-root-list]");
    if (!children) return p.performDrop(e, "ROOT");
    const kids = Array.from(children.children).filter((el) => el.dataset.nodeWrap === "1");
    let idx = kids.length;
    for (let i = 0; i < kids.length; i++) {
      const r = kids[i].getBoundingClientRect();
      if (y < r.top + r.height / 2) { idx = i; break; }
    }
    p.performDrop(e, "ROOT", idx);
  };

  return (
    <main className="flex-1 min-w-0 flex flex-col bg-slate-100 dark:bg-[#0b0d12]">
      <div className="h-9 flex items-center justify-center text-[11px] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50">
        <span className="px-2">{p.deviceLabel}</span>
        <span className="mx-2">·</span>
        <span>Raster: 8px · Snap aktiv</span>
        {p.abMode && <><span className="mx-2">·</span><span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 font-medium">A/B · Variante A</span></>}
      </div>
      <div className="flex-1 min-h-0 overflow-auto scroll-thin grid-bg p-6">
        <div ref={canvasRef}
          onClick={(e) => { if (e.target === e.currentTarget) p.onSelectNode(null); }}
          onDragOver={onCanvasDragOver}
          onDragLeave={() => p.setSnap(null)}
          onDrop={onRootDrop}
          className="relative mx-auto shadow-soft rounded-lg border border-slate-200 dark:border-slate-800 min-h-[600px] overflow-hidden transition-all duration-300"
          style={{ width: p.canvasWidth, maxWidth: "100%", fontFamily: p.tokens.fontBody, background: p.tokens.bg }}>
          {p.snap?.x != null && <div className="snap-guide v" style={{ left: p.snap.x }} />}
          {p.snap?.y != null && <div className="snap-guide h" style={{ top: p.snap.y }} />}
          {p.nodes.length === 0 ? <EmptyCanvas /> : (
            <div data-root-list className="flex flex-col min-h-[600px]">
              {p.nodes.map((n, i) => (
                <NodeRenderer key={n.id}
                  node={n} parentId="ROOT" index={i}
                  selectedId={p.selectedId} dispatch={p.dispatch}
                  tokens={p.tokens} bpKey={p.bpKey}
                  performDrop={p.performDrop}
                  dragOverId={p.dragOverId} setDragOverId={p.setDragOverId}
                  dropIndicator={p.dropIndicator} setDropIndicator={p.setDropIndicator}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

function EmptyCanvas() {
  return (
    <div className="min-h-[560px] flex flex-col items-center justify-center text-center px-6 py-16">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500/10 to-fuchsia-500/10 border border-indigo-200 dark:border-indigo-500/20 flex items-center justify-center mb-4">
        <Plus className="w-7 h-7 text-indigo-500" />
      </div>
      <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 mb-1.5">Deine Leinwand ist leer</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mb-5">Ziehe ein Element aus der Bibliothek hierher oder wähle eine Vorlage.</p>
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">⌘</kbd>
        <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">/</kbd>
        <span>für Tastenkürzel</span>
      </div>
    </div>
  );
}

// ---------- Node rendering ----------
function mergedStyles(node, bpKey) {
  const base = node.styles.base || {};
  let merged = base;
  if (bpKey === "tablet") merged = { ...base, ...(node.styles.tablet || {}) };
  if (bpKey === "mobile") merged = { ...base, ...(node.styles.mobile || {}) };
  const hasExplicit = (k) =>
    (bpKey === "tablet" && node.styles.tablet?.[k] != null) ||
    (bpKey === "mobile" && node.styles.mobile?.[k] != null);
  if (bpKey === "mobile") {
    if (!hasExplicit("padding") && merged.padding > 24) merged = { ...merged, padding: 24 };
    if (!hasExplicit("paddingX") && merged.paddingX > 20) merged = { ...merged, paddingX: 20 };
    if (!hasExplicit("fontSize") && node.type === "heading" && merged.fontSize > 36) {
      merged = { ...merged, fontSize: Math.max(24, Math.round(merged.fontSize * 0.7)) };
    }
  } else if (bpKey === "tablet") {
    if (!hasExplicit("padding") && merged.padding > 56) merged = { ...merged, padding: 56 };
  }
  return merged;
}

function hoverClass(effect) {
  return { lift: "bk-hover-lift", zoom: "bk-hover-zoom", pulse: "bk-hover-pulse" }[effect] || "";
}
function enterClass(effect) {
  return { fade: "bk-enter-fade", "slide-up": "bk-enter-up", "slide-right": "bk-enter-right", pop: "bk-enter-pop" }[effect] || "";
}

function NodeRenderer(props) {
  const { node, selectedId, dispatch, tokens, bpKey, performDrop, dragOverId, setDragOverId, dropIndicator, setDropIndicator, parentId, index } = props;
  const selected = selectedId === node.id;
  const styles = mergedStyles(node, bpKey);
  const isContainerLike = ["container", "section", "card", "form", "columns", "hero", "footer", "faq", "pricing", "testimonial"].includes(node.type);

  const wrapRef = useRef(null);

  const onSelect = (e) => { e.stopPropagation(); dispatch({ type: "SELECT", id: node.id }); };
  const onMoveDragStart = (e) => {
    e.stopPropagation();
    e.dataTransfer.setData("text/baukasten-move", node.id);
    e.dataTransfer.effectAllowed = "move";
  };
  const onNodeDragOver = (e) => {
    const isDragPayload = Array.from(e.dataTransfer.types).some((t) => t.startsWith("text/baukasten-"));
    if (!isDragPayload) return;
    e.preventDefault();
    e.stopPropagation();
    if (!wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const topThird = e.clientY < rect.top + rect.height * 0.25;
    const bottomThird = e.clientY > rect.top + rect.height * 0.75;
    if (isContainerLike && !topThird && !bottomThird) {
      setDragOverId(node.id);
      setDropIndicator(null);
    } else {
      setDragOverId(null);
      setDropIndicator({ parentId, siblingId: node.id, before: topThird });
    }
  };
  const onNodeDrop = (e) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    const indicator = dropIndicator;
    if (rect && indicator && indicator.siblingId === node.id) {
      e.preventDefault();
      e.stopPropagation();
      performDrop(e, parentId, indicator.before ? index : index + 1);
      return;
    }
    if (isContainerLike) {
      performDrop(e, node.id);
    }
  };

  const wrapperClass = `relative group ${selected ? "outline outline-2 outline-indigo-500" : "outline outline-1 outline-transparent hover:outline-indigo-300 dark:hover:outline-indigo-500/50"} transition-[outline-color] ${dragOverId === node.id && isContainerLike ? "drop-active outline-dashed outline-2 outline-indigo-400" : ""} ${hoverClass(node.effects?.hover)} ${enterClass(node.effects?.enter)}`;

  const showBefore = dropIndicator?.siblingId === node.id && dropIndicator.before;
  const showAfter = dropIndicator?.siblingId === node.id && !dropIndicator.before;

  return (
    <div ref={wrapRef} data-node-wrap="1" className={wrapperClass}
      onClick={onSelect} draggable onDragStart={onMoveDragStart}
      onDragOver={onNodeDragOver} onDragLeave={() => { setDragOverId(null); setDropIndicator(null); }}
      onDrop={onNodeDrop}>
      {showBefore && <div className="absolute -top-0.5 left-0 right-0 h-1 bg-indigo-500 rounded-full z-20 pointer-events-none" />}
      {selected && <SelectionChrome node={node} dispatch={dispatch} />}
      <NodeContent {...props} styles={styles} />
      {showAfter && <div className="absolute -bottom-0.5 left-0 right-0 h-1 bg-indigo-500 rounded-full z-20 pointer-events-none" />}
    </div>
  );
}

function SelectionChrome({ node, dispatch }) {
  return (
    <div className="absolute -top-[22px] right-0 z-20 flex items-center h-6 pl-1 pr-0.5 gap-0.5 bg-indigo-500 text-white text-[11px] rounded-t-md font-medium">
      <GripVertical className="w-3 h-3 opacity-80" />
      <span className="px-1">{typeLabel(node.type)}</span>
      <button title="Duplizieren" onClick={(e) => { e.stopPropagation(); dispatch({ type: "DUPLICATE_NODE", id: node.id }); }} className="p-0.5 hover:bg-white/20 rounded"><Copy className="w-3 h-3" /></button>
      <button title="Löschen" onClick={(e) => { e.stopPropagation(); dispatch({ type: "REMOVE_NODE", id: node.id }); }} className="p-0.5 hover:bg-white/20 rounded"><Trash2 className="w-3 h-3" /></button>
    </div>
  );
}

// Inject style from customCss textarea
function customCssStyle(node) {
  if (!node.customCss) return {};
  const out = {};
  for (const line of node.customCss.split(/[;\n]/)) {
    const m = /^\s*([a-zA-Z-]+)\s*:\s*(.+?)\s*$/.exec(line);
    if (m) {
      const prop = m[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      out[prop] = m[2];
    }
  }
  return out;
}

function NodeContent(props) {
  const { node, styles, dispatch, tokens, selectedId, bpKey, performDrop, dragOverId, setDragOverId, dropIndicator, setDropIndicator } = props;

  const setContent = (patch) =>
    dispatch({ type: "UPDATE_NODE", id: node.id, updater: (n) => ({ ...n, content: { ...n.content, ...patch } }) });

  const child = { selectedId, dispatch, tokens, bpKey, performDrop, dragOverId, setDragOverId, dropIndicator, setDropIndicator };

  const cssx = customCssStyle(node);

  switch (node.type) {
    case "heading":
      return (
        <EditableText as="h2"
          value={node.content.text} onChange={(v) => setContent({ text: v })}
          style={{
            fontSize: styles.fontSize, fontWeight: styles.fontWeight,
            color: styles.color || tokens.text, textAlign: styles.textAlign,
            margin: 0, marginTop: styles.marginTop ?? 0, marginBottom: styles.marginBottom ?? 0,
            lineHeight: 1.15, fontFamily: tokens.fontHeading,
            whiteSpace: "pre-line", ...cssx,
          }}
        />
      );
    case "text":
      return (
        <EditableText as="p"
          value={node.content.text} onChange={(v) => setContent({ text: v })}
          style={{
            fontSize: styles.fontSize, color: styles.color || tokens.muted,
            lineHeight: styles.lineHeight || 1.6, marginBottom: styles.marginBottom ?? 0,
            textAlign: styles.textAlign || "left", whiteSpace: "pre-line", ...cssx,
          }}
        />
      );
    case "button":
      return (
        <div style={{ display: "flex", justifyContent: styles.textAlign === "center" ? "center" : styles.textAlign === "right" ? "flex-end" : "flex-start", padding: 4 }}>
          <a href={node.content.href || "#"} onClick={(e) => e.preventDefault()}
            style={{
              background: styles.bg || tokens.primary, color: styles.color || "#fff",
              padding: `${styles.paddingY}px ${styles.paddingX}px`, borderRadius: styles.radius,
              fontWeight: styles.fontWeight, border: 0, cursor: "pointer",
              fontFamily: tokens.fontBody, textDecoration: "none", display: "inline-block",
              boxShadow: styles.shadow || "0 1px 2px rgba(0,0,0,.06)",
              transition: "transform .12s ease, box-shadow .12s ease", ...cssx,
            }}>
            <EditableText as="span" value={node.content.text} onChange={(v) => setContent({ text: v })} />
          </a>
        </div>
      );
    case "image":
      return (
        <img src={node.content.src} alt={node.content.alt} draggable={false}
          style={{ width: styles.width || "100%", borderRadius: styles.radius, display: "block", objectFit: "cover", ...cssx }} />
      );
    case "video":
      return <video src={node.content.src} controls style={{ width: styles.width || "100%", borderRadius: styles.radius, ...cssx }} />;
    case "gallery": {
      const cols = bpKey === "mobile" ? 1 : bpKey === "tablet" ? Math.min(2, styles.columns || 3) : (styles.columns || 3);
      return (
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: styles.gap, ...cssx }}>
          {(node.content.images || []).map((src, i) => (
            <img key={i} src={src} alt="" draggable={false}
              style={{ width: "100%", borderRadius: 8, objectFit: "cover", aspectRatio: "1/1" }} />
          ))}
        </div>
      );
    }
    case "divider":
      return <div style={{ height: styles.height || 1, background: styles.bg || "#e2e8f0", margin: `${styles.marginY || 16}px 0`, ...cssx }} />;
    case "spacer":
      return <div style={{ height: node.content.size || 48 }} />;
    case "input":
      return (
        <div style={{ padding: 4 }}>
          <label style={{ display: "block", fontSize: 12, color: tokens.muted, marginBottom: 4 }}>{node.content.label}</label>
          <input placeholder={node.content.placeholder}
            style={{ width: "100%", padding: styles.padding, borderRadius: styles.radius, border: `${styles.border}px solid #e2e8f0`, fontSize: 14, fontFamily: tokens.fontBody, outline: "none" }} />
        </div>
      );
    case "rating":
      return (
        <div style={{ padding: 4, display: "flex", gap: 4 }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Star key={i} className="w-5 h-5"
              style={{ color: i <= (node.content.value || 4) ? tokens.primary : "#cbd5e1", fill: i <= (node.content.value || 4) ? tokens.primary : "transparent" }} />
          ))}
        </div>
      );
    case "iconlist":
      return (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: styles.gap || 10, ...cssx }}>
          {(node.content.items || []).map((it, i) => (
            <li key={i} style={{ display: "flex", alignItems: "flex-start", gap: 10, color: tokens.text }}>
              <CheckCircle2 className="w-5 h-5 flex-shrink-0" style={{ color: tokens.primary }} />
              <span>{it.label}</span>
            </li>
          ))}
        </ul>
      );
    case "card":
      return (
        <div style={{ padding: styles.padding, background: styles.bg, borderRadius: styles.radius, boxShadow: styles.shadow, border: `${styles.border || 0}px solid #e2e8f0`, ...cssx }}>
          {(node.children || []).length > 0 ? (
            <ContainerChildren node={node} {...child} />
          ) : (
            <>
              <EditableText as="h3" value={node.content.title} onChange={(v) => setContent({ title: v })}
                style={{ fontSize: 18, fontWeight: 600, marginBottom: 6, color: tokens.text, fontFamily: tokens.fontHeading }} />
              <EditableText as="p" value={node.content.body} onChange={(v) => setContent({ body: v })}
                style={{ fontSize: 14, color: tokens.muted, lineHeight: 1.5, whiteSpace: "pre-line" }} />
            </>
          )}
        </div>
      );
    case "columns": {
      const count = node.content.count || 3;
      const kids = node.children || [];
      const slots = []; for (let i = 0; i < count; i++) slots.push(kids[i] || null);
      const visualCount = bpKey === "mobile" ? 1 : bpKey === "tablet" && count > 2 ? 2 : count;
      return (
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${visualCount}, minmax(0,1fr))`, gap: styles.gap, padding: styles.padding, ...cssx }}>
          {slots.map((c, i) => {
            if (!c) return (
              <div key={`e-${i}`}
                onDragOver={(e) => { if (Array.from(e.dataTransfer.types).some((t) => t.startsWith("text/baukasten-"))) { e.preventDefault(); setDragOverId(node.id); } }}
                onDrop={(e) => { e.stopPropagation(); performDrop(e, node.id); }}
                className="min-h-[80px] rounded border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-xs text-slate-400">
                Spalte {i + 1}
              </div>
            );
            return (
              <NodeRenderer key={c.id} node={c} parentId={node.id} index={i} {...child} />
            );
          })}
        </div>
      );
    }
    case "container":
    case "section":
    case "form": {
      const bgImg = node.content.bgImage ? `url(${node.content.bgImage})` : undefined;
      return (
        <div className="bk-section"
          style={{
            padding: styles.padding, background: styles.bg,
            backgroundImage: bgImg, backgroundSize: "cover", backgroundPosition: "center",
            borderRadius: styles.radius,
            border: styles.border ? `${styles.border}px solid #e2e8f0` : undefined,
            display: "flex", flexDirection: styles.direction || "column",
            gap: styles.gap,
            minHeight: (node.children || []).length === 0 ? 80 : undefined, ...cssx,
          }}>
          {(node.children || []).length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-300 dark:border-slate-700 rounded p-4">
              {node.type === "form" ? "Formular" : node.type === "section" ? "Sektion" : "Container"} · Elemente hierher ziehen
            </div>
          ) : <ContainerChildren node={node} {...child} />}
          {node.type === "form" && (
            <button style={{ background: tokens.primary, color: "white", padding: "10px 18px", borderRadius: 8, fontWeight: 600, border: 0, alignSelf: "flex-start", marginTop: 8 }}>
              {node.content.submit}
            </button>
          )}
        </div>
      );
    }
    case "navbar": {
      const s = styles;
      return (
        <nav style={{ padding: `${s.padding}px ${Math.max(16, (s.padding || 16))}px`, background: s.bg, boxShadow: s.shadow, display: "flex", alignItems: "center", gap: 20, ...cssx }}>
          <EditableText as="span" value={node.content.brand} onChange={(v) => setContent({ brand: v })}
            style={{ fontWeight: 700, fontSize: 18, color: tokens.text, fontFamily: tokens.fontHeading }} />
          <div style={{ flex: 1, display: bpKey === "mobile" ? "none" : "flex", gap: 20 }}>
            {(node.content.links || []).map((l, i) => (
              <a key={i} href={l.href} onClick={(e) => e.preventDefault()}
                style={{ color: tokens.muted, fontSize: 14, textDecoration: "none" }}>{l.label}</a>
            ))}
          </div>
          {bpKey === "mobile" && <MenuIcon className="w-5 h-5 ml-auto" style={{ color: tokens.text }} />}
          <a href={node.content.cta?.href || "#"} onClick={(e) => e.preventDefault()}
            style={{ background: tokens.primary, color: "#fff", padding: "8px 14px", borderRadius: 8, fontSize: 14, textDecoration: "none", fontWeight: 600 }}>
            {node.content.cta?.label}
          </a>
        </nav>
      );
    }
    case "hero": {
      const s = styles;
      const align = s.align || "center";
      const pad = bpKey === "mobile" ? 40 : bpKey === "tablet" ? 64 : s.padding;
      const bgImg = node.content.bgImage ? `url(${node.content.bgImage})` : undefined;
      return (
        <section style={{
          padding: `${pad}px 32px`, background: s.bg,
          backgroundImage: bgImg, backgroundSize: "cover", backgroundPosition: "center",
          color: s.color, textAlign: align, ...cssx,
        }}>
          {node.content.eyebrow && (
            <EditableText as="div" value={node.content.eyebrow} onChange={(v) => setContent({ eyebrow: v })}
              style={{ fontSize: 13, fontWeight: 600, color: tokens.primary, marginBottom: 12, letterSpacing: 0.5, textTransform: "uppercase" }} />
          )}
          <EditableText as="h1" value={node.content.title} onChange={(v) => setContent({ title: v })}
            style={{ fontSize: bpKey === "mobile" ? 34 : bpKey === "tablet" ? 48 : 60, fontWeight: 800, lineHeight: 1.1, color: s.color || tokens.text, margin: 0, marginBottom: 16, fontFamily: tokens.fontHeading, whiteSpace: "pre-line" }} />
          <EditableText as="p" value={node.content.subtitle} onChange={(v) => setContent({ subtitle: v })}
            style={{ fontSize: 18, color: tokens.muted, maxWidth: 640, margin: align === "center" ? "0 auto 28px" : "0 0 28px", lineHeight: 1.55, whiteSpace: "pre-line" }} />
          <div style={{ display: "flex", gap: 12, justifyContent: align === "center" ? "center" : "flex-start", flexWrap: "wrap" }}>
            <a href={node.content.primary?.href || "#"} onClick={(e) => e.preventDefault()}
              style={{ background: tokens.primary, color: "#fff", padding: "12px 22px", borderRadius: 10, fontWeight: 600, textDecoration: "none", fontSize: 15, display: "inline-flex", alignItems: "center", gap: 8 }}>
              {node.content.primary?.label} <ArrowRight className="w-4 h-4" />
            </a>
            <a href={node.content.secondary?.href || "#"} onClick={(e) => e.preventDefault()}
              style={{ background: "transparent", color: tokens.text, padding: "12px 22px", borderRadius: 10, fontWeight: 600, textDecoration: "none", fontSize: 15, border: `1px solid ${tokens.muted}44` }}>
              {node.content.secondary?.label}
            </a>
          </div>
        </section>
      );
    }
    case "footer": {
      const s = styles;
      const pad = bpKey === "mobile" ? 24 : s.padding;
      return (
        <footer style={{ padding: `${pad}px 32px`, background: s.bg, color: s.color, ...cssx }}>
          <div style={{ display: "grid", gridTemplateColumns: bpKey === "mobile" ? "1fr" : `2fr repeat(${(node.content.columns || []).length}, 1fr)`, gap: 32 }}>
            <div>
              <div style={{ fontSize: 20, fontWeight: 700, color: "#fff", fontFamily: tokens.fontHeading, marginBottom: 8 }}>{node.content.brand}</div>
              <EditableText as="div" value={node.content.text} onChange={(v) => setContent({ text: v })}
                style={{ fontSize: 13, opacity: 0.8, whiteSpace: "pre-line" }} />
            </div>
            {(node.content.columns || []).map((c, i) => (
              <div key={i}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#fff", marginBottom: 10 }}>{c.title}</div>
                <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                  {(c.links || []).map((l, j) => (
                    <li key={j}><a href="#" onClick={(e) => e.preventDefault()} style={{ color: "#cbd5e1", fontSize: 13, textDecoration: "none" }}>{l}</a></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </footer>
      );
    }
    case "faq": {
      const s = styles;
      return (
        <section style={{ padding: `${bpKey === "mobile" ? 32 : s.padding}px 32px`, background: s.bg, ...cssx }}>
          <EditableText as="h2" value={node.content.title} onChange={(v) => setContent({ title: v })}
            style={{ fontSize: 32, fontWeight: 700, marginBottom: 24, color: tokens.text, fontFamily: tokens.fontHeading }} />
          <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 720, margin: "0 auto" }}>
            {(node.content.items || []).map((it, i) => (
              <details key={i} style={{ border: "1px solid #e2e8f0", borderRadius: 10, padding: "14px 18px", background: "#fff" }}>
                <summary style={{ fontWeight: 600, color: tokens.text, cursor: "pointer", listStyle: "none" }}>{it.q}</summary>
                <p style={{ margin: "10px 0 0", color: tokens.muted, fontSize: 14, lineHeight: 1.6 }}>{it.a}</p>
              </details>
            ))}
          </div>
        </section>
      );
    }
    case "testimonial": {
      const s = styles;
      return (
        <section style={{ padding: `${bpKey === "mobile" ? 32 : s.padding}px 32px`, background: s.bg, textAlign: s.align, ...cssx }}>
          <div style={{ fontSize: 48, color: tokens.primary, lineHeight: 1, marginBottom: 8 }}>"</div>
          <EditableText as="p" value={node.content.quote} onChange={(v) => setContent({ quote: v })}
            style={{ fontSize: bpKey === "mobile" ? 20 : 26, color: tokens.text, fontWeight: 500, maxWidth: 760, margin: "0 auto 24px", lineHeight: 1.4, whiteSpace: "pre-line" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 12, justifyContent: "center" }}>
            <img src={node.content.avatar} alt="" style={{ width: 40, height: 40, borderRadius: "50%", objectFit: "cover" }} />
            <EditableText as="div" value={node.content.author} onChange={(v) => setContent({ author: v })}
              style={{ fontSize: 14, color: tokens.muted }} />
          </div>
        </section>
      );
    }
    case "pricing": {
      const s = styles;
      const plans = node.content.plans || [];
      const visualCols = bpKey === "mobile" ? 1 : bpKey === "tablet" ? 2 : 3;
      return (
        <section style={{ padding: `${bpKey === "mobile" ? 32 : s.padding}px 32px`, background: s.bg, ...cssx }}>
          <EditableText as="h2" value={node.content.title} onChange={(v) => setContent({ title: v })}
            style={{ fontSize: 32, fontWeight: 700, textAlign: "center", marginBottom: 28, color: tokens.text, fontFamily: tokens.fontHeading }} />
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${visualCols}, 1fr)`, gap: s.gap || 20, maxWidth: 1080, margin: "0 auto" }}>
            {plans.map((p, i) => {
              const isHi = p.highlight;
              return (
                <div key={i} style={{
                  background: isHi ? tokens.primary : "#fff",
                  color: isHi ? "#fff" : tokens.text,
                  padding: 24, borderRadius: 14,
                  boxShadow: isHi ? "0 16px 40px rgba(99,102,241,.28)" : "0 1px 3px rgba(16,24,40,.08)",
                  border: isHi ? "0" : "1px solid #e2e8f0",
                  transform: isHi ? "translateY(-6px)" : "none",
                }}>
                  <div style={{ fontSize: 13, opacity: 0.75, marginBottom: 8 }}>{p.name}</div>
                  <div style={{ fontSize: 36, fontWeight: 800, marginBottom: 4 }}>{p.price}</div>
                  <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 18 }}>{p.period}</div>
                  <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8, marginBottom: 20 }}>
                    {p.features.map((f, j) => (
                      <li key={j} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
                        <Check className="w-4 h-4" style={{ opacity: 0.85 }} />{f}
                      </li>
                    ))}
                  </ul>
                  <button style={{
                    width: "100%", padding: "10px 16px", borderRadius: 8, fontWeight: 600, border: 0, cursor: "pointer",
                    background: isHi ? "#fff" : tokens.primary, color: isHi ? tokens.primary : "#fff",
                  }}>{p.cta}</button>
                </div>
              );
            })}
          </div>
        </section>
      );
    }
    default:
      return <div>Unbekanntes Element: {node.type}</div>;
  }
}

function ContainerChildren({ node, ...rest }) {
  return (<>
    {(node.children || []).map((c, i) => (
      <NodeRenderer key={c.id} node={c} parentId={node.id} index={i} {...rest} />
    ))}
  </>);
}

function EditableText({ as: Tag = "p", value, onChange, style, ...rest }) {
  const ref = useRef(null);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (editing && ref.current) {
      ref.current.focus();
      const r = document.createRange();
      r.selectNodeContents(ref.current);
      const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    }
  }, [editing]);
  return (
    <Tag ref={ref} {...rest} style={style}
      onDoubleClick={(e) => { e.stopPropagation(); setEditing(true); }}
      contentEditable={editing} suppressContentEditableWarning
      onBlur={(e) => {
        setEditing(false);
        const v = e.currentTarget.innerText;
        if (v !== value) onChange(v);
      }}
      onKeyDown={(e) => { if (e.key === "Escape") e.currentTarget.blur(); }}
    >{value}</Tag>
  );
}

function typeLabel(t) {
  return {
    heading: "Überschrift", text: "Text", button: "Button", image: "Bild", video: "Video",
    gallery: "Galerie", container: "Container", section: "Sektion", columns: "Spalten",
    card: "Karte", form: "Formular", input: "Eingabefeld", rating: "Bewertung", divider: "Trenner",
    spacer: "Spacer", navbar: "Navigation", hero: "Hero", footer: "Footer",
    faq: "FAQ", testimonial: "Testimonial", pricing: "Preise", iconlist: "Icon-Liste",
  }[t] || t;
}

// ---------- Right Panel ----------
function RightPanel(p) {
  const tabs = [
    { id: "style", label: "Stil", icon: Palette },
    { id: "content", label: "Inhalt", icon: FileText },
    { id: "layout", label: "Layout", icon: LayoutGrid },
    { id: "effects", label: "Effekte", icon: Sparkles },
    { id: "advanced", label: "Code", icon: Settings2 },
  ];
  return (
    <aside className="w-[320px] flex-shrink-0 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col">
      <div className="flex items-center justify-between px-3 h-11 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <Settings className="w-4 h-4 text-slate-400" />
          <div className="text-sm font-semibold truncate">{p.selectedNode ? typeLabel(p.selectedNode.type) : "Eigenschaften"}</div>
        </div>
        <button onClick={p.onClose} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400" title="Panel schließen"><ChevronRight className="w-4 h-4" /></button>
      </div>
      {!p.selectedNode ? (
        <div className="p-6 text-center text-sm text-slate-400 flex-1 flex flex-col items-center justify-center">
          <Pencil className="w-6 h-6 mb-2 text-slate-300 dark:text-slate-600" />
          Wähle ein Element auf der Leinwand, um seine Eigenschaften zu bearbeiten.
        </div>
      ) : (
        <>
          <BreakpointTabs bpTab={p.bpTab} setBpTab={p.setBpTab} />
          <div className="flex border-b border-slate-200 dark:border-slate-800">
            {tabs.map((t) => {
              const Ic = t.icon; const a = p.rightTab === t.id;
              return (
                <button key={t.id} onClick={() => p.setRightTab(t.id)}
                  className={`flex-1 h-9 text-[11px] font-medium flex items-center justify-center gap-1 relative transition-colors ${a ? "text-indigo-600 dark:text-indigo-300" : "text-slate-500 hover:text-slate-700 dark:text-slate-400"}`}>
                  <Ic className="w-3.5 h-3.5" />{t.label}
                  {a && <span className="absolute bottom-0 left-3 right-3 h-0.5 bg-indigo-500 rounded-t-full" />}
                </button>
              );
            })}
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto scroll-thin p-3">
            <PropertyEditor node={p.selectedNode} tab={p.rightTab} bpKey={p.bpTab} dispatch={p.dispatch} onOpenMedia={p.onOpenMedia} />
          </div>
        </>
      )}
    </aside>
  );
}

function BreakpointTabs({ bpTab, setBpTab }) {
  const bps = [
    { id: "base", label: "Basis", icon: Monitor },
    { id: "tablet", label: "Tablet", icon: Tablet },
    { id: "mobile", label: "Mobile", icon: Smartphone },
  ];
  return (
    <div className="flex items-center gap-1 m-3 mb-0 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
      {bps.map((b) => {
        const Ic = b.icon; const a = bpTab === b.id;
        return (
          <button key={b.id} onClick={() => setBpTab(b.id)}
            className={`flex-1 h-7 rounded-md text-[11px] font-medium flex items-center justify-center gap-1 transition-colors ${a ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-soft" : "text-slate-500 hover:text-slate-700 dark:text-slate-400"}`}>
            <Ic className="w-3 h-3" />{b.label}
          </button>
        );
      })}
    </div>
  );
}

function PropertyEditor({ node, tab, bpKey, dispatch, onOpenMedia }) {
  const updateStyle = (patch) =>
    dispatch({ type: "UPDATE_NODE", id: node.id, updater: (n) => ({ ...n, styles: { ...n.styles, [bpKey]: { ...(n.styles[bpKey] || {}), ...patch } } }) });
  const updateContent = (patch) =>
    dispatch({ type: "UPDATE_NODE", id: node.id, updater: (n) => ({ ...n, content: { ...n.content, ...patch } }) });
  const updateEffects = (patch) =>
    dispatch({ type: "UPDATE_NODE", id: node.id, updater: (n) => ({ ...n, effects: { ...(n.effects || {}), ...patch } }) });

  const s = { ...(DEFAULT_STYLES[node.type] || {}), ...(node.styles.base || {}), ...(bpKey !== "base" ? node.styles[bpKey] || {} : {}) };

  if (tab === "style") return <StyleTab node={node} s={s} updateStyle={updateStyle} updateContent={updateContent} onOpenMedia={onOpenMedia} />;
  if (tab === "content") return <ContentTab node={node} updateContent={updateContent} onOpenMedia={onOpenMedia} />;
  if (tab === "layout") return <LayoutTab node={node} s={s} updateStyle={updateStyle} />;
  if (tab === "effects") return <EffectsTab node={node} s={s} updateStyle={updateStyle} updateEffects={updateEffects} />;
  if (tab === "advanced") return <AdvancedTab node={node} dispatch={dispatch} />;
  return null;
}

function StyleTab({ node, s, updateStyle, updateContent, onOpenMedia }) {
  return (
    <div className="space-y-4">
      {(node.type === "heading" || node.type === "text" || node.type === "button") && (
        <Section title="Typografie">
          <Labeled label="Größe"><NumberInput value={s.fontSize} onChange={(v) => updateStyle({ fontSize: v })} suffix="px" /></Labeled>
          {(node.type === "heading" || node.type === "button") && (
            <Labeled label="Gewicht">
              <SelectInput value={s.fontWeight || 600} onChange={(v) => updateStyle({ fontWeight: Number(v) })}
                options={[{ label: "Regular", value: 400 }, { label: "Medium", value: 500 }, { label: "Semibold", value: 600 }, { label: "Bold", value: 700 }]} />
            </Labeled>
          )}
          <Labeled label="Farbe"><ColorInput value={s.color || "#0f172a"} onChange={(v) => updateStyle({ color: v })} /></Labeled>
          <Labeled label="Ausrichtung">
            <SegmentedButtons value={s.textAlign || "left"} onChange={(v) => updateStyle({ textAlign: v })}
              options={[{ label: "L", value: "left" }, { label: "C", value: "center" }, { label: "R", value: "right" }]} />
          </Labeled>
        </Section>
      )}
      {node.type === "button" && (
        <Section title="Button">
          <Labeled label="Hintergrund"><ColorInput value={s.bg} onChange={(v) => updateStyle({ bg: v })} /></Labeled>
          <Labeled label="Schriftfarbe"><ColorInput value={s.color || "#fff"} onChange={(v) => updateStyle({ color: v })} /></Labeled>
          <Labeled label="Radius"><NumberInput value={s.radius} onChange={(v) => updateStyle({ radius: v })} suffix="px" /></Labeled>
          <Labeled label="Padding X"><NumberInput value={s.paddingX} onChange={(v) => updateStyle({ paddingX: v })} suffix="px" /></Labeled>
          <Labeled label="Padding Y"><NumberInput value={s.paddingY} onChange={(v) => updateStyle({ paddingY: v })} suffix="px" /></Labeled>
          <Labeled label="Link"><TextInput value={node.content.href || "#"} onChange={(v) => updateContent({ href: v })} /></Labeled>
        </Section>
      )}
      {["container", "section", "card", "form", "navbar", "hero", "footer", "faq", "testimonial", "pricing"].includes(node.type) && (
        <Section title="Hintergrund & Rahmen">
          <Labeled label="Hintergrund"><ColorInput value={s.bg || "#ffffff"} onChange={(v) => updateStyle({ bg: v })} /></Labeled>
          {(node.type === "section" || node.type === "hero") && (
            <>
              <Labeled label="BG-Bild">
                <div className="flex gap-1">
                  <TextInput value={node.content.bgImage || ""} onChange={(v) => updateContent({ bgImage: v })} />
                  <button onClick={onOpenMedia} className="h-7 px-2 text-[11px] rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-indigo-500 hover:text-white">Medien</button>
                </div>
              </Labeled>
            </>
          )}
          {["card", "container"].includes(node.type) && (
            <>
              <Labeled label="Radius"><NumberInput value={s.radius || 0} onChange={(v) => updateStyle({ radius: v })} suffix="px" /></Labeled>
              <Labeled label="Rahmen"><NumberInput value={s.border || 0} onChange={(v) => updateStyle({ border: v })} suffix="px" /></Labeled>
            </>
          )}
        </Section>
      )}
      {(node.type === "image" || node.type === "video") && (
        <Section title="Medium">
          <Labeled label="Quelle">
            <div className="flex gap-1">
              <TextInput value={node.content.src} onChange={(v) => updateContent({ src: v })} />
              <button onClick={onOpenMedia} className="h-7 px-2 text-[11px] rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-indigo-500 hover:text-white">Medien</button>
            </div>
          </Labeled>
          {node.type === "image" && <Labeled label="Alt-Text"><TextInput value={node.content.alt} onChange={(v) => updateContent({ alt: v })} /></Labeled>}
          <Labeled label="Radius"><NumberInput value={s.radius || 0} onChange={(v) => updateStyle({ radius: v })} suffix="px" /></Labeled>
        </Section>
      )}
      {node.type === "columns" && (
        <Section title="Spalten">
          <Labeled label="Anzahl">
            <NumberInput value={node.content.count}
              onChange={(v) => updateContent({ count: Math.max(1, Math.min(6, v)) })} />
          </Labeled>
          <Labeled label="Abstand"><NumberInput value={s.gap} onChange={(v) => updateStyle({ gap: v })} suffix="px" /></Labeled>
        </Section>
      )}
      {node.type === "spacer" && (
        <Section title="Höhe"><Labeled label="Höhe"><NumberInput value={node.content.size || 48} onChange={(v) => updateContent({ size: v })} suffix="px" /></Labeled></Section>
      )}
    </div>
  );
}

function ContentTab({ node, updateContent, onOpenMedia }) {
  switch (node.type) {
    case "navbar":
      return (
        <div className="space-y-4">
          <Section title="Marke"><Labeled label="Name"><TextInput value={node.content.brand} onChange={(v) => updateContent({ brand: v })} /></Labeled></Section>
          <Section title="Links">
            <LinkList items={node.content.links || []} onChange={(links) => updateContent({ links })} />
          </Section>
          <Section title="CTA">
            <Labeled label="Label"><TextInput value={node.content.cta?.label} onChange={(v) => updateContent({ cta: { ...node.content.cta, label: v } })} /></Labeled>
            <Labeled label="Link"><TextInput value={node.content.cta?.href} onChange={(v) => updateContent({ cta: { ...node.content.cta, href: v } })} /></Labeled>
          </Section>
        </div>
      );
    case "hero":
      return (
        <div className="space-y-4">
          <Section title="Text">
            <Labeled label="Eyebrow"><TextInput value={node.content.eyebrow} onChange={(v) => updateContent({ eyebrow: v })} /></Labeled>
          </Section>
          <Section title="Buttons">
            <Labeled label="Primär"><TextInput value={node.content.primary?.label} onChange={(v) => updateContent({ primary: { ...node.content.primary, label: v } })} /></Labeled>
            <Labeled label="Link 1"><TextInput value={node.content.primary?.href} onChange={(v) => updateContent({ primary: { ...node.content.primary, href: v } })} /></Labeled>
            <Labeled label="Sekundär"><TextInput value={node.content.secondary?.label} onChange={(v) => updateContent({ secondary: { ...node.content.secondary, label: v } })} /></Labeled>
            <Labeled label="Link 2"><TextInput value={node.content.secondary?.href} onChange={(v) => updateContent({ secondary: { ...node.content.secondary, href: v } })} /></Labeled>
          </Section>
          <Section title="Hintergrund">
            <Labeled label="BG-Bild">
              <div className="flex gap-1">
                <TextInput value={node.content.bgImage || ""} onChange={(v) => updateContent({ bgImage: v })} />
                <button onClick={onOpenMedia} className="h-7 px-2 text-[11px] rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-indigo-500 hover:text-white">Medien</button>
              </div>
            </Labeled>
          </Section>
        </div>
      );
    case "footer":
      return (
        <div className="space-y-4">
          <Section title="Marke"><Labeled label="Name"><TextInput value={node.content.brand} onChange={(v) => updateContent({ brand: v })} /></Labeled></Section>
        </div>
      );
    case "faq":
      return (
        <div className="space-y-4">
          <Section title="Titel"><Labeled label="Titel"><TextInput value={node.content.title} onChange={(v) => updateContent({ title: v })} /></Labeled></Section>
          <Section title="Fragen">
            {(node.content.items || []).map((it, i) => (
              <div key={i} className="space-y-1">
                <TextInput value={it.q} onChange={(v) => {
                  const items = [...node.content.items]; items[i] = { ...items[i], q: v }; updateContent({ items });
                }} />
                <textarea value={it.a} onChange={(e) => {
                  const items = [...node.content.items]; items[i] = { ...items[i], a: e.target.value }; updateContent({ items });
                }} className="w-full text-xs p-1.5 rounded bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-400 focus:outline-none h-16" />
              </div>
            ))}
            <button onClick={() => updateContent({ items: [...(node.content.items || []), { q: "Neue Frage", a: "Antwort…" }] })}
              className="w-full h-7 text-xs rounded-md border border-dashed border-slate-300 hover:border-indigo-400 text-slate-500 hover:text-indigo-600">+ Frage hinzufügen</button>
          </Section>
        </div>
      );
    case "testimonial":
      return (
        <div className="space-y-4">
          <Section title="Zitat">
            <textarea value={node.content.quote} onChange={(e) => updateContent({ quote: e.target.value })}
              className="w-full text-xs p-2 rounded bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-400 focus:outline-none h-20" />
            <Labeled label="Autor"><TextInput value={node.content.author} onChange={(v) => updateContent({ author: v })} /></Labeled>
            <Labeled label="Avatar"><TextInput value={node.content.avatar} onChange={(v) => updateContent({ avatar: v })} /></Labeled>
          </Section>
        </div>
      );
    case "iconlist":
      return (
        <Section title="Punkte">
          {(node.content.items || []).map((it, i) => (
            <div key={i} className="flex gap-1 items-center">
              <TextInput value={it.label} onChange={(v) => {
                const items = [...node.content.items]; items[i] = { label: v }; updateContent({ items });
              }} />
              <button onClick={() => {
                const items = [...node.content.items]; items.splice(i, 1); updateContent({ items });
              }} className="p-1 text-rose-500"><Trash2 className="w-3 h-3" /></button>
            </div>
          ))}
          <button onClick={() => updateContent({ items: [...(node.content.items || []), { label: "Neuer Punkt" }] })}
            className="w-full h-7 text-xs rounded-md border border-dashed border-slate-300 hover:border-indigo-400 text-slate-500 hover:text-indigo-600">+ Punkt</button>
        </Section>
      );
    case "gallery":
      return (
        <Section title="Bilder">
          {(node.content.images || []).map((src, i) => (
            <div key={i} className="flex gap-1 items-center">
              <TextInput value={src} onChange={(v) => {
                const arr = [...node.content.images]; arr[i] = v; updateContent({ images: arr });
              }} />
              <button onClick={() => {
                const arr = [...node.content.images]; arr.splice(i, 1); updateContent({ images: arr });
              }} className="p-1 text-rose-500"><Trash2 className="w-3 h-3" /></button>
            </div>
          ))}
          <button onClick={() => updateContent({ images: [...(node.content.images || []), "https://images.unsplash.com/photo-1519125323398-675f0ddb6308?auto=format&fit=crop&w=600&q=60"] })}
            className="w-full h-7 text-xs rounded-md border border-dashed border-slate-300 hover:border-indigo-400 text-slate-500 hover:text-indigo-600">+ Bild</button>
        </Section>
      );
    case "rating":
      return <Section title="Bewertung"><Labeled label="Sterne"><NumberInput value={node.content.value || 4} onChange={(v) => updateContent({ value: Math.max(0, Math.min(5, v)) })} /></Labeled></Section>;
    case "input":
      return (
        <Section title="Feld">
          <Labeled label="Label"><TextInput value={node.content.label} onChange={(v) => updateContent({ label: v })} /></Labeled>
          <Labeled label="Placeholder"><TextInput value={node.content.placeholder} onChange={(v) => updateContent({ placeholder: v })} /></Labeled>
        </Section>
      );
    case "pricing":
      return (
        <Section title="Titel">
          <Labeled label="Titel"><TextInput value={node.content.title} onChange={(v) => updateContent({ title: v })} /></Labeled>
          <div className="text-[11px] text-slate-500 mt-2">Pläne werden als Content-Objekt bearbeitet (im Code-Tab).</div>
        </Section>
      );
    default:
      return <div className="text-sm text-slate-400 text-center py-8">Keine bearbeitbaren Inhalte für diesen Typ.</div>;
  }
}

function LinkList({ items, onChange }) {
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="flex gap-1 items-center">
          <input value={it.label} onChange={(e) => { const a = [...items]; a[i] = { ...a[i], label: e.target.value }; onChange(a); }}
            className="h-7 px-2 text-xs rounded-md bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-400 focus:outline-none flex-1" />
          <input value={it.href} placeholder="Link" onChange={(e) => { const a = [...items]; a[i] = { ...a[i], href: e.target.value }; onChange(a); }}
            className="h-7 px-2 text-xs rounded-md bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-400 focus:outline-none flex-1" />
          <button onClick={() => { const a = [...items]; a.splice(i, 1); onChange(a); }} className="p-1 text-rose-500"><Trash2 className="w-3 h-3" /></button>
        </div>
      ))}
      <button onClick={() => onChange([...items, { label: "Neu", href: "#" }])}
        className="w-full h-7 text-xs rounded-md border border-dashed border-slate-300 hover:border-indigo-400 text-slate-500 hover:text-indigo-600">+ Link</button>
    </div>
  );
}

function LayoutTab({ node, s, updateStyle }) {
  const isContainer = ["container", "section", "card", "form", "hero", "footer", "faq", "testimonial", "pricing", "navbar"].includes(node.type);
  return (
    <div className="space-y-4">
      <Section title="Abstände">
        <Labeled label="Padding"><NumberInput value={s.padding || 0} onChange={(v) => updateStyle({ padding: v })} suffix="px" /></Labeled>
        {(node.type === "heading" || node.type === "text") && (<>
          <Labeled label="Margin oben"><NumberInput value={s.marginTop || 0} onChange={(v) => updateStyle({ marginTop: v })} suffix="px" /></Labeled>
          <Labeled label="Margin unten"><NumberInput value={s.marginBottom || 0} onChange={(v) => updateStyle({ marginBottom: v })} suffix="px" /></Labeled>
        </>)}
      </Section>
      {isContainer && (
        <Section title="Flexbox">
          <Labeled label="Richtung">
            <SegmentedButtons value={s.direction || "column"} onChange={(v) => updateStyle({ direction: v })}
              options={[{ label: "↕", value: "column" }, { label: "↔", value: "row" }]} />
          </Labeled>
          <Labeled label="Gap"><NumberInput value={s.gap || 0} onChange={(v) => updateStyle({ gap: v })} suffix="px" /></Labeled>
        </Section>
      )}
    </div>
  );
}

function EffectsTab({ node, s, updateStyle, updateEffects }) {
  return (
    <div className="space-y-4">
      <Section title="Schatten">
        <Labeled label="Preset">
          <SelectInput value={s.shadow || "none"} onChange={(v) => updateStyle({ shadow: v === "none" ? "" : v })}
            options={[{ label: "Kein", value: "none" }, { label: "Klein", value: "0 1px 2px rgba(16,24,40,.1)" }, { label: "Mittel", value: "0 4px 10px rgba(16,24,40,.12)" }, { label: "Groß", value: "0 12px 28px rgba(16,24,40,.18)" }, { label: "Dramatisch", value: "0 28px 60px rgba(16,24,40,.22)" }]} />
        </Labeled>
      </Section>
      <Section title="Animation">
        <Labeled label="On Hover">
          <SelectInput value={node.effects?.hover || "none"} onChange={(v) => updateEffects({ hover: v === "none" ? "" : v })}
            options={[{ label: "Kein", value: "none" }, { label: "Heben", value: "lift" }, { label: "Zoom", value: "zoom" }, { label: "Pulsieren", value: "pulse" }]} />
        </Labeled>
        <Labeled label="Eintritt">
          <SelectInput value={node.effects?.enter || "none"} onChange={(v) => updateEffects({ enter: v === "none" ? "" : v })}
            options={[{ label: "Kein", value: "none" }, { label: "Fade", value: "fade" }, { label: "Slide-up", value: "slide-up" }, { label: "Slide-right", value: "slide-right" }, { label: "Pop-in", value: "pop" }]} />
        </Labeled>
      </Section>
    </div>
  );
}

function AdvancedTab({ node, dispatch }) {
  return (
    <div className="space-y-4">
      <Section title="Element">
        <Labeled label="Name"><TextInput value={node.name || ""} onChange={(v) => dispatch({ type: "UPDATE_NODE", id: node.id, updater: (n) => ({ ...n, name: v }) })} /></Labeled>
        <Labeled label="ID"><TextInput value={node.id} onChange={() => {}} disabled /></Labeled>
      </Section>
      <Section title="Custom CSS (wird angewendet)">
        <textarea value={node.customCss || ""}
          onChange={(e) => dispatch({ type: "UPDATE_NODE", id: node.id, updater: (n) => ({ ...n, customCss: e.target.value }) })}
          placeholder={`transform: rotate(-2deg);\nopacity: 0.9;`}
          className="w-full h-28 text-xs font-mono rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2 focus:outline-none focus:border-indigo-400" />
      </Section>
      <Section title="Inhalt als JSON">
        <textarea value={JSON.stringify(node.content, null, 2)}
          onChange={(e) => {
            try {
              const v = JSON.parse(e.target.value);
              dispatch({ type: "UPDATE_NODE", id: node.id, updater: (n) => ({ ...n, content: v }) });
            } catch {}
          }}
          className="w-full h-40 text-xs font-mono rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2 focus:outline-none focus:border-indigo-400" />
      </Section>
      <Section title="Aktionen">
        <div className="flex flex-col gap-2">
          <button onClick={() => dispatch({ type: "DUPLICATE_NODE", id: node.id })} className="h-8 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center gap-1.5"><Copy className="w-3.5 h-3.5" />Duplizieren</button>
          <button onClick={() => dispatch({ type: "REMOVE_NODE", id: node.id })} className="h-8 rounded-md text-xs font-medium bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20 flex items-center justify-center gap-1.5"><Trash2 className="w-3.5 h-3.5" />Löschen</button>
        </div>
      </Section>
    </div>
  );
}

// ---------- Form primitives ----------
function Section({ title, children }) {
  return <div className="animate-slidein"><div className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mb-2 px-0.5">{title}</div><div className="space-y-2">{children}</div></div>;
}
function Labeled({ label, children }) {
  return <div className="flex items-center justify-between gap-2"><span className="text-xs text-slate-600 dark:text-slate-400 flex-shrink-0">{label}</span><div className="flex-1 min-w-0 flex justify-end">{children}</div></div>;
}
function NumberInput({ value, onChange, suffix }) {
  return <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-md border border-transparent focus-within:border-indigo-400 focus-within:bg-white dark:focus-within:bg-slate-800 px-2 h-7 w-24">
    <input type="number" value={value ?? 0} onChange={(e) => onChange(Number(e.target.value))} className="flex-1 min-w-0 bg-transparent text-xs focus:outline-none" />
    {suffix && <span className="text-[10px] text-slate-400">{suffix}</span>}
  </div>;
}
function TextInput({ value, onChange, disabled }) {
  return <input value={value || ""} disabled={disabled} onChange={(e) => onChange(e.target.value)}
    className="h-7 px-2 text-xs rounded-md bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-400 focus:bg-white dark:focus:bg-slate-800 focus:outline-none w-full disabled:opacity-60" />;
}
function ColorInput({ value, onChange }) {
  return <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 rounded-md px-1 h-7">
    <input type="color" value={value || "#000000"} onChange={(e) => onChange(e.target.value)} className="w-5 h-5 rounded cursor-pointer border border-slate-200 dark:border-slate-600" />
    <input value={value || ""} onChange={(e) => onChange(e.target.value)} className="w-16 bg-transparent text-[11px] font-mono focus:outline-none" />
  </div>;
}
function SegmentedButtons({ value, onChange, options }) {
  return <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-md p-0.5 h-7">
    {options.map((o) => (
      <button key={o.value} onClick={() => onChange(o.value)}
        className={`px-2 h-6 text-[11px] font-medium rounded ${value === o.value ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-soft" : "text-slate-500 hover:text-slate-800 dark:text-slate-400"}`}>
        {o.label}
      </button>
    ))}
  </div>;
}
function SelectInput({ value, options, onChange }) {
  return <select value={value} onChange={(e) => onChange(e.target.value)}
    className="h-7 px-1.5 text-xs rounded-md bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-400 focus:outline-none max-w-[180px]">
    {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
  </select>;
}

// ---------- Overlays ----------
function Modal({ title, onClose, children, wide }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-6 animate-popin" onClick={onClose}>
      <div className={`bg-white dark:bg-slate-900 rounded-xl shadow-popover border border-slate-200 dark:border-slate-800 w-full ${wide ? "max-w-4xl" : "max-w-lg"} max-h-[85vh] overflow-hidden flex flex-col`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 h-12 border-b border-slate-200 dark:border-slate-800">
          <div className="font-semibold text-sm">{title}</div>
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"><X className="w-4 h-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto scroll-thin">{children}</div>
      </div>
    </div>
  );
}

function ShortcutsOverlay({ onClose }) {
  return <Modal title="Tastenkürzel" onClose={onClose}><div className="p-5 grid grid-cols-2 gap-3">
    {SHORTCUTS.map((s) => <div key={s.keys} className="flex items-center justify-between gap-2 p-2.5 rounded-md border border-slate-200 dark:border-slate-800"><span className="text-sm">{s.label}</span><kbd className="text-[11px] font-mono bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-1 rounded">{s.keys}</kbd></div>)}
  </div></Modal>;
}

function MediaLibraryDialog({ selectedNode, dispatch, onClose }) {
  const [assets, setAssets] = useState([]);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState(null);
  const fileInput = useRef(null);

  const load = async () => {
    try {
      const r = await fetch(API(`/project/${PROJECT_ID}/assets`));
      setAssets(await r.json());
    } catch (e) { setError(String(e)); }
  };
  useEffect(() => { load(); }, []);

  const upload = async (files) => {
    for (const f of files) {
      const data = await new Promise((res) => {
        const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(f);
      });
      await fetch(API(`/project/${PROJECT_ID}/assets`), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: f.name, mime: f.type, data }),
      });
    }
    load();
  };

  const apply = (asset) => {
    if (!selectedNode) return;
    const url = asset.url;
    const id = selectedNode.id;
    if (selectedNode.type === "image" || selectedNode.type === "video") {
      dispatch({ type: "UPDATE_NODE", id, updater: (n) => ({ ...n, content: { ...n.content, src: url } }) });
    } else if (selectedNode.type === "section" || selectedNode.type === "hero") {
      dispatch({ type: "UPDATE_NODE", id, updater: (n) => ({ ...n, content: { ...n.content, bgImage: url } }) });
    } else if (selectedNode.type === "testimonial") {
      dispatch({ type: "UPDATE_NODE", id, updater: (n) => ({ ...n, content: { ...n.content, avatar: url } }) });
    } else if (selectedNode.type === "gallery") {
      dispatch({ type: "UPDATE_NODE", id, updater: (n) => ({ ...n, content: { ...n.content, images: [...(n.content.images || []), url] } }) });
    } else {
      navigator.clipboard?.writeText(url);
    }
    onClose();
  };

  return (
    <Modal title="Medien-Bibliothek" onClose={onClose} wide>
      <div className="p-5">
        {selectedNode && ["image", "video", "section", "hero", "testimonial", "gallery"].includes(selectedNode.type) && (
          <div className="mb-3 text-xs text-slate-500 dark:text-slate-400">
            Klick auf ein Bild weist es dem ausgewählten <b>{typeLabel(selectedNode.type)}</b> zu.
          </div>
        )}
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); upload(Array.from(e.dataTransfer.files)); }}
          className={`rounded-lg border-2 border-dashed p-8 text-center transition-colors cursor-pointer ${drag ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10" : "border-slate-300 dark:border-slate-700"}`}
          onClick={() => fileInput.current?.click()}>
          <Upload className="w-8 h-8 mx-auto mb-2 text-slate-400" />
          <div className="text-sm font-medium">Dateien hier ablegen oder klicken</div>
          <div className="text-xs text-slate-500 mt-1">Persistent gespeichert via SQLite · PNG, JPG, SVG</div>
          <input ref={fileInput} type="file" multiple accept="image/*,video/*" className="hidden"
            onChange={(e) => upload(Array.from(e.target.files || []))} />
        </div>
        {error && <div className="mt-3 text-xs text-rose-500">{error}</div>}
        <div className="mt-5 grid grid-cols-4 gap-3">
          {assets.length === 0 && (
            <div className="col-span-4 text-center text-xs text-slate-400 py-10">Noch keine Assets — lade Bilder hoch.</div>
          )}
          {assets.map((a) => (
            <button key={a.id} onClick={() => apply(a)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden group hover:border-indigo-400 hover:shadow-soft text-left transition-all">
              <img src={a.url} alt={a.name} className="w-full aspect-square object-cover" />
              <div className="p-2">
                <div className="text-xs font-medium truncate">{a.name}</div>
                <div className="text-[10px] text-slate-500">{new Date(a.createdAt).toLocaleDateString()}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}

function PreviewOverlay({ nodes, onClose, viewport, canvasWidth, tokens, bpKey }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex flex-col animate-popin">
      <div className="h-12 flex items-center justify-between px-4 border-b border-slate-700">
        <div className="flex items-center gap-2 text-white text-sm font-medium"><Eye className="w-4 h-4" />Live-Vorschau · {viewport}</div>
        <button onClick={onClose} className="p-1.5 rounded hover:bg-white/10 text-white"><X className="w-4 h-4" /></button>
      </div>
      <div className="flex-1 overflow-auto p-6 scroll-thin flex items-start justify-center">
        <div className="bg-white rounded-lg shadow-popover overflow-hidden" style={{ width: canvasWidth, maxWidth: "100%", fontFamily: tokens.fontBody, background: tokens.bg }}>
          {nodes.map((n) => (
            <NodeContent key={n.id} node={n} styles={mergedStyles(n, bpKey)}
              dispatch={() => {}} tokens={tokens} selectedId={null} bpKey={bpKey}
              performDrop={() => {}} dragOverId={null} setDragOverId={() => {}}
              dropIndicator={null} setDropIndicator={() => {}} />
          ))}
        </div>
      </div>
    </div>
  );
}

function PublishOverlay({ onClose, projectName, pages, tokens }) {
  const [status, setStatus] = useState("idle");
  const [publishedPages, setPublishedPages] = useState([]);
  const [error, setError] = useState(null);
  const doPublish = async () => {
    try {
      setStatus("building");
      // Fetch each page, generate HTML, POST to publish
      const payload = [];
      for (const p of pages) {
        const r = await fetch(API(`/page/${p.id}`));
        const data = await r.json();
        const html = buildStandaloneHTML({
          projectName,
          page: data,
          tokens,
          allPages: pages,
        });
        payload.push({ slug: p.is_home ? "index" : data.slug, html });
      }
      setStatus("publishing");
      const r = await fetch(API(`/publish/${PROJECT_ID}`), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pages: payload }),
      });
      const data = await r.json();
      if (!data.ok) throw new Error("Publish fehlgeschlagen");
      setPublishedPages(data.pages);
      setStatus("done");
    } catch (e) {
      setError(String(e.message || e)); setStatus("error");
    }
  };

  return (
    <Modal title="Veröffentlichen" onClose={onClose}>
      <div className="p-6">
        <div className="w-14 h-14 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 mx-auto flex items-center justify-center mb-4"><Rocket className="w-6 h-6 text-white" /></div>
        <div className="text-base font-semibold mb-1 text-center">{projectName}</div>
        <div className="text-sm text-slate-500 mb-5 text-center">Erstellt statisches HTML für alle {pages.length} Seite(n).</div>

        {status === "idle" && (
          <button onClick={doPublish} className="w-full h-10 rounded-md bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-600 hover:to-violet-600 text-white font-medium text-sm shadow-soft flex items-center justify-center gap-2">
            <Rocket className="w-4 h-4" />Alle Seiten veröffentlichen
          </button>
        )}
        {(status === "building" || status === "publishing") && (
          <div className="text-sm text-slate-500 text-center py-2">{status === "building" ? "HTML wird generiert…" : "Auf Server wird geschrieben…"}</div>
        )}
        {status === "done" && (
          <div className="space-y-2">
            <div className="rounded-md border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-3">
              <div className="font-semibold text-emerald-800 dark:text-emerald-300 mb-2 text-sm">Live!</div>
              <div className="space-y-1">
                {publishedPages.map((p) => (
                  <a key={p.slug} href={p.url} target="_blank" rel="noreferrer"
                    className="block text-xs font-mono text-emerald-700 dark:text-emerald-300 underline break-all">
                    {window.location.origin}{p.url}
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}
        {status === "error" && (
          <div className="rounded-md border border-rose-200 bg-rose-50 dark:bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-300">
            {error}<button onClick={() => setStatus("idle")} className="ml-2 underline">Erneut versuchen</button>
          </div>
        )}
      </div>
    </Modal>
  );
}

function SaveIndicator({ status, savedAt }) {
  if (status === "saving") return <><span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulseDot" /><span>Wird gespeichert…</span></>;
  if (status === "error") return <><span className="w-1.5 h-1.5 rounded-full bg-rose-500" /><span>Speichern fehlgeschlagen</span></>;
  if (status === "dirty") return <><span className="w-1.5 h-1.5 rounded-full bg-slate-400" /><span>Ungespeicherte Änderungen</span></>;
  if (savedAt) return <><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /><span>Gespeichert · {savedAt.toLocaleTimeString()}</span></>;
  return <><span className="w-1.5 h-1.5 rounded-full bg-slate-400" /><span>Auto-Save aktiv</span></>;
}

function PagesDialog({ pages, setPages, currentPageId, setCurrentPageId, projectId, onClose }) {
  const reload = async () => {
    const r = await fetch(API(`/project/${projectId}/pages`));
    setPages(await r.json());
  };
  const createPage = async () => {
    const name = prompt("Name der neuen Seite?", "Neue Seite");
    if (!name) return;
    const slug = prompt("Slug (URL)?", name.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
    const r = await fetch(API(`/project/${projectId}/pages`), {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, slug, isHome: false }),
    });
    const { id } = await r.json();
    await reload();
    setCurrentPageId(id);
    onClose();
  };
  const removePage = async (id) => {
    if (!confirm("Seite wirklich löschen?")) return;
    await fetch(API(`/page/${id}`), { method: "DELETE" });
    await reload();
  };
  const renamePage = async (pg) => {
    const name = prompt("Name?", pg.name);
    if (!name) return;
    const slug = prompt("Slug?", pg.slug) || pg.slug;
    await fetch(API(`/page/${pg.id}`), {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, slug }),
    });
    await reload();
  };
  return (
    <Modal title="Seiten" onClose={onClose}>
      <div className="p-4 space-y-1">
        {pages.map((pg) => (
          <div key={pg.id} className={`flex items-center gap-2 p-2 rounded-md group ${pg.id === currentPageId ? "bg-indigo-50 dark:bg-indigo-500/15" : "hover:bg-slate-50 dark:hover:bg-slate-800"}`}>
            {pg.is_home ? <Home className="w-4 h-4 text-indigo-500" /> : <FileText className="w-4 h-4 text-slate-400" />}
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">{pg.name}</div>
              <div className="text-[11px] text-slate-500 font-mono truncate">/{pg.slug}</div>
            </div>
            <button onClick={() => { setCurrentPageId(pg.id); onClose(); }} className="h-7 px-2 text-xs rounded hover:bg-slate-200 dark:hover:bg-slate-700">Öffnen</button>
            <button onClick={() => renamePage(pg)} className="h-7 w-7 rounded hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center"><Pencil className="w-3 h-3" /></button>
            {!pg.is_home && (
              <button onClick={() => removePage(pg.id)} className="h-7 w-7 rounded hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-500 flex items-center justify-center"><Trash2 className="w-3 h-3" /></button>
            )}
          </div>
        ))}
        <button onClick={createPage} className="w-full h-9 mt-3 rounded-md border border-dashed border-slate-300 hover:border-indigo-400 text-sm text-slate-500 hover:text-indigo-600 flex items-center justify-center gap-1.5"><Plus className="w-4 h-4" />Neue Seite</button>
      </div>
    </Modal>
  );
}

function CodeExportOverlay({ nodes, tokens, onClose }) {
  const [format, setFormat] = useState("html");
  const code = useMemo(() => {
    if (format === "html") return nodesToStaticHTML(nodes, tokens);
    return nodesToReact(nodes);
  }, [format, nodes, tokens]);
  return (
    <Modal title="Code exportieren" onClose={onClose} wide>
      <div className="p-5">
        <div className="flex items-center gap-2 mb-3">
          <SegmentedButtons value={format} onChange={setFormat} options={[{ label: "HTML", value: "html" }, { label: "React", value: "react" }]} />
          <button onClick={() => navigator.clipboard?.writeText(code)} className="ml-auto h-8 px-3 text-xs font-medium rounded-md bg-indigo-500 text-white hover:bg-indigo-600">Kopieren</button>
        </div>
        <pre className="text-xs font-mono bg-slate-900 text-slate-100 p-4 rounded-lg overflow-auto max-h-[55vh] leading-relaxed">{code || "// Noch keine Elemente."}</pre>
      </div>
    </Modal>
  );
}

function SeoOverlay({ seo, setSeo, onClose }) {
  return <Modal title="SEO-Einstellungen" onClose={onClose}>
    <div className="p-5 space-y-3">
      <Labeled label="Seitentitel"><TextInput value={seo.title} onChange={(v) => setSeo({ ...seo, title: v })} /></Labeled>
      <Labeled label="Beschreibung"><TextInput value={seo.description} onChange={(v) => setSeo({ ...seo, description: v })} /></Labeled>
      <Labeled label="Slug"><TextInput value={seo.slug} onChange={(v) => setSeo({ ...seo, slug: v })} /></Labeled>
      <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 mt-4">
        <div className="text-[11px] text-slate-500 mb-1">Google-Vorschau</div>
        <div className="text-xs text-emerald-700">example.com{seo.slug}</div>
        <div className="text-base text-indigo-600 font-medium">{seo.title}</div>
        <div className="text-xs text-slate-600 dark:text-slate-400">{seo.description}</div>
      </div>
    </div>
  </Modal>;
}

function HistoryOverlay({ versions, onRestore, onClose }) {
  return <Modal title="Versions-Historie" onClose={onClose}>
    <div className="p-4 space-y-1">
      {versions.length === 0 && <div className="text-center text-sm text-slate-500 py-8">Noch keine gespeicherten Versionen.</div>}
      {versions.map((v) => (
        <div key={v.id} className="flex items-center gap-2 p-2 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 group">
          <Save className="w-4 h-4 text-slate-400" />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">Version #{v.id}</div>
            <div className="text-[11px] text-slate-500">{v.at.toLocaleString()}</div>
          </div>
          <button onClick={() => onRestore(v)} className="h-7 px-2 text-xs font-medium rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-indigo-500 hover:text-white flex items-center gap-1.5 transition-colors"><RotateCcw className="w-3 h-3" />Wiederherstellen</button>
        </div>
      ))}
    </div>
  </Modal>;
}

// ---------- Export helpers ----------
function esc(s) { return String(s || "").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

function buildStandaloneHTML({ projectName, page, tokens, allPages }) {
  const body = nodesToStaticHTML(page.nodes || [], tokens);
  const seo = page.seo || {};
  const nav = (allPages || [])
    .map((p) => `<a href="${p.is_home ? "index" : p.slug}.html" style="color:#64748b;text-decoration:none;margin-right:16px">${esc(p.name)}</a>`)
    .join("");
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(seo.title || page.name || projectName)}</title>
<meta name="description" content="${esc(seo.description || "")}" />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
<style>
  :root { --primary: ${tokens.primary}; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; font-family: ${tokens.fontBody}; color: ${tokens.text}; background: ${tokens.bg}; }
  h1,h2,h3,h4 { font-family: ${tokens.fontHeading}; margin: 0; }
  img, video { max-width: 100%; display: block; }
  .bk-cols { display: grid; gap: 20px; }
  @media (max-width: 820px) {
    .bk-cols[data-count="3"], .bk-cols[data-count="4"] { grid-template-columns: repeat(2, 1fr) !important; }
    .bk-section { padding: 40px 24px !important; }
  }
  @media (max-width: 480px) {
    .bk-cols { grid-template-columns: 1fr !important; }
    .bk-section { padding: 28px 16px !important; }
    h1 { font-size: 34px !important; } h2 { font-size: 26px !important; }
  }
  .bk-hover-lift { transition: transform .2s ease, box-shadow .2s ease; }
  .bk-hover-lift:hover { transform: translateY(-4px); box-shadow: 0 14px 28px rgba(16,24,40,.12); }
  .bk-hover-zoom { transition: transform .2s ease; }
  .bk-hover-zoom:hover { transform: scale(1.03); }
  .bk-hover-pulse:hover { animation: bk-pulse 1.2s ease-in-out infinite; }
  @keyframes bk-pulse { 0%,100% { opacity: 1; } 50% { opacity: .7; } }
  .bk-enter-fade { animation: bk-fade .5s ease; }
  .bk-enter-up { animation: bk-up .5s ease; }
  .bk-enter-right { animation: bk-right .5s ease; }
  .bk-enter-pop { animation: bk-pop .4s ease; }
  @keyframes bk-fade { from{opacity:0} to{opacity:1} }
  @keyframes bk-up { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
  @keyframes bk-right { from{opacity:0;transform:translateX(-12px)} to{opacity:1;transform:translateX(0)} }
  @keyframes bk-pop { from{opacity:0;transform:scale(.95)} to{opacity:1;transform:scale(1)} }
</style>
</head>
<body>
${nav ? `<div style="padding:12px 24px;border-bottom:1px solid #e2e8f0;font-size:13px;background:#fff">${nav}</div>` : ""}
${body}
</body>
</html>`;
}

function effectClasses(node) {
  const classes = [];
  if (node.effects?.hover) classes.push(`bk-hover-${node.effects.hover}`);
  if (node.effects?.enter) classes.push(`bk-enter-${node.effects.enter === "slide-up" ? "up" : node.effects.enter === "slide-right" ? "right" : node.effects.enter}`);
  return classes.join(" ");
}

function customCssInline(node) {
  return (node.customCss || "").replace(/\n/g, " ");
}

function nodesToStaticHTML(nodes, tokens, indent = 0) {
  const pad = "  ".repeat(indent);
  return (nodes || [])
    .map((n) => {
      const s = n.styles?.base || {};
      const cls = [
        { section: "bk-section", container: "bk-section", hero: "bk-section", footer: "bk-section", faq: "bk-section", testimonial: "bk-section", pricing: "bk-section", columns: "bk-cols" }[n.type],
        effectClasses(n),
      ].filter(Boolean).join(" ");
      const clsAttr = cls ? ` class="${cls}"` : "";
      const dataAttr = n.type === "columns" ? ` data-count="${n.content.count || 3}"` : "";
      const extra = customCssInline(n);
      switch (n.type) {
        case "heading":
          return `${pad}<h2${clsAttr} style="font-size:${s.fontSize || 32}px;font-weight:${s.fontWeight || 700};color:${s.color || tokens.text};text-align:${s.textAlign || "left"};margin:${s.marginTop || 0}px 0 ${s.marginBottom || 0}px;white-space:pre-line;${extra}">${esc(n.content.text)}</h2>`;
        case "text":
          return `${pad}<p${clsAttr} style="color:${s.color || tokens.muted};font-size:${s.fontSize || 16}px;line-height:${s.lineHeight || 1.6};text-align:${s.textAlign || "left"};margin:0 0 ${s.marginBottom || 0}px;white-space:pre-line;${extra}">${esc(n.content.text)}</p>`;
        case "button":
          return `${pad}<a${clsAttr} href="${esc(n.content.href || "#")}" style="background:${s.bg || tokens.primary};color:${s.color || "#fff"};padding:${s.paddingY || 12}px ${s.paddingX || 20}px;border-radius:${s.radius || 8}px;text-decoration:none;display:inline-block;font-weight:600;${extra}">${esc(n.content.text)}</a>`;
        case "image":
          return `${pad}<img${clsAttr} src="${esc(n.content.src)}" alt="${esc(n.content.alt || "")}" style="width:100%;border-radius:${s.radius || 0}px;${extra}"/>`;
        case "video":
          return `${pad}<video${clsAttr} src="${esc(n.content.src)}" controls style="width:100%;border-radius:${s.radius || 0}px;${extra}"></video>`;
        case "divider":
          return `${pad}<hr${clsAttr} style="border:0;height:${s.height || 1}px;background:${s.bg || "#e2e8f0"};margin:${s.marginY || 16}px 0;${extra}"/>`;
        case "spacer":
          return `${pad}<div style="height:${n.content.size || 48}px"></div>`;
        case "gallery":
          return `${pad}<div class="bk-cols ${effectClasses(n)}" data-count="${s.columns || 3}" style="grid-template-columns:repeat(${s.columns || 3},1fr);gap:${s.gap || 12}px">\n${(n.content.images || []).map((src) => `${pad}  <img src="${esc(src)}" alt="" style="width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:8px"/>`).join("\n")}\n${pad}</div>`;
        case "iconlist":
          return `${pad}<ul${clsAttr} style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px">\n${(n.content.items || []).map((it) => `${pad}  <li style="display:flex;align-items:flex-start;gap:10px"><span style="color:${tokens.primary};font-weight:700">✓</span><span>${esc(it.label)}</span></li>`).join("\n")}\n${pad}</ul>`;
        case "navbar":
          return `${pad}<nav${clsAttr} style="padding:${s.padding}px 24px;background:${s.bg};box-shadow:${s.shadow || "none"};display:flex;align-items:center;gap:20px"><span style="font-weight:700;font-size:18px">${esc(n.content.brand)}</span>${(n.content.links || []).map((l) => `<a href="${esc(l.href)}" style="color:${tokens.muted};text-decoration:none;font-size:14px">${esc(l.label)}</a>`).join("")}<a href="${esc(n.content.cta?.href || "#")}" style="margin-left:auto;background:${tokens.primary};color:#fff;padding:8px 14px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px">${esc(n.content.cta?.label || "")}</a></nav>`;
        case "hero": {
          const bgImg = n.content.bgImage ? `;background-image:url(${esc(n.content.bgImage)});background-size:cover;background-position:center` : "";
          return `${pad}<section${clsAttr} style="padding:${s.padding}px 32px;background:${s.bg}${bgImg};text-align:${s.align || "center"};color:${s.color || tokens.text}">
${pad}  <div style="font-size:13px;font-weight:600;color:${tokens.primary};text-transform:uppercase;letter-spacing:.5px;margin-bottom:12px">${esc(n.content.eyebrow || "")}</div>
${pad}  <h1 style="font-size:60px;font-weight:800;line-height:1.1;margin:0 0 16px;white-space:pre-line">${esc(n.content.title)}</h1>
${pad}  <p style="font-size:18px;color:${tokens.muted};max-width:640px;margin:${s.align === "center" ? "0 auto 28px" : "0 0 28px"};line-height:1.55;white-space:pre-line">${esc(n.content.subtitle)}</p>
${pad}  <div style="display:flex;gap:12px;justify-content:${s.align === "center" ? "center" : "flex-start"};flex-wrap:wrap">
${pad}    <a href="${esc(n.content.primary?.href)}" style="background:${tokens.primary};color:#fff;padding:12px 22px;border-radius:10px;font-weight:600;text-decoration:none">${esc(n.content.primary?.label)}</a>
${pad}    <a href="${esc(n.content.secondary?.href)}" style="padding:12px 22px;border-radius:10px;font-weight:600;text-decoration:none;color:${tokens.text};border:1px solid ${tokens.muted}44">${esc(n.content.secondary?.label)}</a>
${pad}  </div>
${pad}</section>`;
        }
        case "footer":
          return `${pad}<footer${clsAttr} style="padding:${s.padding}px 32px;background:${s.bg};color:${s.color}">
${pad}  <div style="display:grid;grid-template-columns:2fr repeat(${(n.content.columns || []).length},1fr);gap:32px">
${pad}    <div><div style="font-size:20px;font-weight:700;color:#fff;margin-bottom:8px">${esc(n.content.brand)}</div><div style="font-size:13px;opacity:.8;white-space:pre-line">${esc(n.content.text)}</div></div>
${(n.content.columns || []).map((c) => `${pad}    <div><div style="font-size:13px;font-weight:600;color:#fff;margin-bottom:10px">${esc(c.title)}</div><ul style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px">${(c.links || []).map((l) => `<li><a href="#" style="color:#cbd5e1;font-size:13px;text-decoration:none">${esc(l)}</a></li>`).join("")}</ul></div>`).join("\n")}
${pad}  </div>
${pad}</footer>`;
        case "faq":
          return `${pad}<section${clsAttr} style="padding:${s.padding}px 32px;background:${s.bg}">
${pad}  <h2 style="font-size:32px;font-weight:700;margin-bottom:24px">${esc(n.content.title)}</h2>
${pad}  <div style="display:flex;flex-direction:column;gap:12px;max-width:720px;margin:0 auto">
${(n.content.items || []).map((it) => `${pad}    <details style="border:1px solid #e2e8f0;border-radius:10px;padding:14px 18px;background:#fff"><summary style="font-weight:600;cursor:pointer;list-style:none">${esc(it.q)}</summary><p style="margin:10px 0 0;color:${tokens.muted};font-size:14px;line-height:1.6">${esc(it.a)}</p></details>`).join("\n")}
${pad}  </div>
${pad}</section>`;
        case "testimonial":
          return `${pad}<section${clsAttr} style="padding:${s.padding}px 32px;background:${s.bg};text-align:${s.align || "center"}">
${pad}  <div style="font-size:48px;color:${tokens.primary};line-height:1;margin-bottom:8px">"</div>
${pad}  <p style="font-size:26px;color:${tokens.text};font-weight:500;max-width:760px;margin:0 auto 24px;line-height:1.4;white-space:pre-line">${esc(n.content.quote)}</p>
${pad}  <div style="display:flex;align-items:center;gap:12px;justify-content:center"><img src="${esc(n.content.avatar)}" alt="" style="width:40px;height:40px;border-radius:50%;object-fit:cover"/><div style="font-size:14px;color:${tokens.muted}">${esc(n.content.author)}</div></div>
${pad}</section>`;
        case "pricing":
          return `${pad}<section${clsAttr} style="padding:${s.padding}px 32px;background:${s.bg}">
${pad}  <h2 style="font-size:32px;font-weight:700;text-align:center;margin-bottom:28px">${esc(n.content.title)}</h2>
${pad}  <div class="bk-cols" data-count="${(n.content.plans || []).length}" style="grid-template-columns:repeat(${(n.content.plans || []).length},1fr);gap:${s.gap || 20}px;max-width:1080px;margin:0 auto">
${(n.content.plans || []).map((p) => `${pad}    <div style="background:${p.highlight ? tokens.primary : "#fff"};color:${p.highlight ? "#fff" : tokens.text};padding:24px;border-radius:14px;box-shadow:${p.highlight ? "0 16px 40px rgba(99,102,241,.28)" : "0 1px 3px rgba(16,24,40,.08)"};border:${p.highlight ? 0 : "1px solid #e2e8f0"};transform:${p.highlight ? "translateY(-6px)" : "none"}"><div style="font-size:13px;opacity:.75;margin-bottom:8px">${esc(p.name)}</div><div style="font-size:36px;font-weight:800;margin-bottom:4px">${esc(p.price)}</div><div style="font-size:12px;opacity:.75;margin-bottom:18px">${esc(p.period)}</div><ul style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px;margin-bottom:20px">${(p.features || []).map((f) => `<li style="font-size:14px">✓ ${esc(f)}</li>`).join("")}</ul><button style="width:100%;padding:10px 16px;border-radius:8px;font-weight:600;border:0;background:${p.highlight ? "#fff" : tokens.primary};color:${p.highlight ? tokens.primary : "#fff"}">${esc(p.cta)}</button></div>`).join("\n")}
${pad}  </div>
${pad}</section>`;
        case "section":
        case "container":
        case "card":
        case "form": {
          const bgImg = n.content.bgImage ? `;background-image:url(${esc(n.content.bgImage)});background-size:cover;background-position:center` : "";
          return `${pad}<div${clsAttr} style="padding:${s.padding || 16}px;background:${s.bg || "transparent"}${bgImg};border-radius:${s.radius || 0}px;display:flex;flex-direction:${s.direction || "column"};gap:${s.gap || 0}px${s.shadow ? `;box-shadow:${s.shadow}` : ""}${s.border ? `;border:${s.border}px solid #e2e8f0` : ""};${extra}">\n${nodesToStaticHTML(n.children || [], tokens, indent + 1)}\n${pad}</div>`;
        }
        case "columns":
          return `${pad}<div${clsAttr}${dataAttr} style="grid-template-columns:repeat(${n.content.count || 3},1fr);gap:${s.gap || 16}px;${extra}">\n${nodesToStaticHTML(n.children || [], tokens, indent + 1)}\n${pad}</div>`;
        default:
          return `${pad}<!-- ${n.type} -->`;
      }
    })
    .join("\n");
}

function nodesToReact(nodes, indent = 0) {
  const pad = "  ".repeat(indent);
  return (nodes || [])
    .map((n) => {
      const children = n.children?.length ? `\n${nodesToReact(n.children, indent + 1)}\n${pad}` : "";
      switch (n.type) {
        case "heading": return `${pad}<h2>${esc(n.content.text)}</h2>`;
        case "text": return `${pad}<p>${esc(n.content.text)}</p>`;
        case "button": return `${pad}<a className="btn" href="${esc(n.content.href || "#")}">${esc(n.content.text)}</a>`;
        case "image": return `${pad}<img src="${esc(n.content.src)}" alt="${esc(n.content.alt || "")}" />`;
        case "container": case "section": case "card": case "form": return `${pad}<div className="${n.type}">${children}</div>`;
        case "columns": return `${pad}<div className="columns cols-${n.content.count || 3}">${children}</div>`;
        default: return `${pad}{/* ${n.type} */}`;
      }
    })
    .join("\n");
}
