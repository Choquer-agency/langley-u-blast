import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ChevronDown,
  Archive,
  ArchiveRestore,
  Download,
  ChevronLeft,
  ChevronRight,
  Plus,
  ArrowUpDown,
  Users,
  Globe,
  Settings,
  LogOut,
  ExternalLink,
  Mail,
  Phone,
  X,
  CalendarDays,
  MessageSquare,
  ArrowUpRight,
  PanelLeftClose,
  Check,
  LoaderCircle,
  Inbox,
} from "lucide-react";
import futurLogo from "../assets/futur-labs.svg";
import clientLogo from "../assets/client-logo.png";
import LeadAvatar from "./LeadAvatar.jsx";
import AvatarPicker from "./AvatarPicker.jsx";
import { copyText } from "./clipboard.js";
import { leadsCSV } from "../shared/csv.mjs";
import LeadFilters from "./components/ui/filters.tsx";
import { StatusPicker } from "./components/ui/status-picker.tsx";
import { ActionSearchBar } from "./components/ui/action-search-bar.tsx";
import { requestId } from "../shared/ids.mjs";
import { buildSearchIndex, searchLeads } from "../shared/search.mjs";
import { matchesFilters } from "../shared/filters.mjs";
import { salesPersonFor } from "../shared/sales-people.mjs";
import "./style.css";
const labels = { new: "New", contacted: "Contacted", closed: "Closed" };
const date = (v) =>
  new Intl.DateTimeFormat("en-CA", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(v));
const initials = (name) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();
async function api(action, options = {}) {
  const r = await fetch("/api/crm?action=" + action, {
    credentials: "same-origin",
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const d = await r.json();
  if (!r.ok) {
    const error = new Error(d.error || "Something went wrong.");
    error.status = r.status;
    throw error;
  }
  return d;
}
function Button({ children, icon: Icon, ...props }) {
  return (
    <button {...props}>
      {Icon && <Icon size={16} />}
      <span>{children}</span>
    </button>
  );
}
function App() {
  const [session, setSession] = useState(null),
    [loading, setLoading] = useState(true),
    [leads, setLeads] = useState([]),
    [error, setError] = useState("");
  const [query, setQuery] = useState(""),
    [filters, setFilters] = useState([]),
    [sort, setSort] = useState("newest"),
    [perPage, setPerPage] = useState(10),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState(new Set()),
    [active, setActive] = useState(null),
    [adding, setAdding] = useState(false),
    [settings, setSettings] = useState(false),
    [profile, setProfile] = useState(false),
    [nav, setNav] = useState(false),
    [busy, setBusy] = useState(false);
  const [callLead, setCallLead] = useState(null);
  const [copyNotice, setCopyNotice] = useState("");
  useEffect(() => {
    if (!copyNotice) return;
    const timer = setTimeout(() => setCopyNotice(""), 3000);
    return () => clearTimeout(timer);
  }, [copyNotice]);
  async function copyEmail(email) {
    try {
      await copyText(email);
      setCopyNotice("Email copied to clipboard.");
    } catch {
      setCopyNotice("Could not copy the email. Please try again.");
    }
  }
  const [statusSaving, setStatusSaving] = useState(new Set());
  async function changeLeadStatus(lead, status) {
    setError("");
    setStatusSaving(old => new Set(old).add(lead.id));
    try {
      const data = await api("lead", {
        method: "PATCH",
        body: JSON.stringify({ id: lead.id, revision: lead.revision, status, notes: lead.notes }),
      });
      setLeads(old => old.map(item => item.id === lead.id ? data.lead : item));
    } catch (error) {
      setError(error.message);
    } finally {
      setStatusSaving(old => { const next = new Set(old); next.delete(lead.id); return next; });
    }
  }
  const [showArchived, setShowArchived] = useState(false);
  const viewLeads = useMemo(() => leads.filter(lead => Boolean(lead.archivedAt) === showArchived), [leads, showArchived]);
  const statusLayer = filters.find((filter) => filter.type === "status");
  const status = showArchived ? "archived" :
    statusLayer?.operator === "is" && statusLayer.value.length === 1
      ? statusLayer.value[0]
      : "all";
  function setStatus(value) {
    setShowArchived(value === "archived");
    if (value === "archived") value = "all";
    setFilters((previous) => [
      ...previous.filter((filter) => filter.type !== "status"),
      ...(value === "all"
        ? []
        : [
            {
              id: requestId(),
              type: "status",
              operator: "is",
              value: [value],
            },
          ]),
    ]);
  }
  const searchRef = useRef();
  const syncInFlight = useRef(false);
  const syncQueued = useRef(false);
  const [syncState, setSyncState] = useState("connecting");
  async function load({ background = false } = {}) {
    if (syncInFlight.current) {
      syncQueued.current = true;
      return;
    }
    syncInFlight.current = true;
    if (!background) setError("");
    try {
      const data = await api("leads");
      setLeads((old) =>
        JSON.stringify(old) === JSON.stringify(data.leads) ? old : data.leads,
      );
      // Keep the open detail form's snapshot intact while someone is typing.
      // Revision checks still catch edits made in another session when saving.
      setSyncState("live");
    } catch (e) {
      setSyncState("offline");
      if (e.status === 401) {
        setSession(null);
        history.replaceState(null, "", "/admin/");
      } else if (!background) setError(e.message);
    } finally {
      syncInFlight.current = false;
      if (syncQueued.current) {
        syncQueued.current = false;
        queueMicrotask(() => load({ background: true }));
      }
    }
  }
  useEffect(() => {
    api("session")
      .then((s) => {
        setSession(s);
        load();
      })
      .catch((e) => {
        if (e.status !== 401) setError(e.message);
      })
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    if (!session) return;
    let stream,
      streamConnected = false;
    const sync = () => {
      if (!document.hidden) load({ background: true });
    };
    if (session.updates === "events") {
      stream = new EventSource("/api/crm?action=events");
      stream.onopen = () => {
        streamConnected = true;
        sync();
      };
      stream.addEventListener("leads", sync);
      stream.onerror = () => {
        streamConnected = false;
        setSyncState("connecting");
      };
    }
    const timer = setInterval(() => {
      if (!streamConnected) sync();
    }, 1000);
    window.addEventListener("focus", sync);
    window.addEventListener("online", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      stream?.close();
      window.removeEventListener("focus", sync);
      window.removeEventListener("online", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [session]);
  const searchIndex = useMemo(() => buildSearchIndex(viewLeads), [viewLeads]);
  const searchResults = useMemo(
    () => searchLeads(searchIndex, query),
    [searchIndex, query],
  );
  const filtered = useMemo(
    () =>
      searchResults
        .filter((l) => matchesFilters(l, filters))
        .sort((a, b) =>
          sort === "name"
            ? a.name.localeCompare(b.name)
            : sort === "oldest"
              ? a.createdAt.localeCompare(b.createdAt)
              : b.createdAt.localeCompare(a.createdAt),
        ),
    [searchResults, filters, sort],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / perPage)),
    currentPage = Math.min(page, pages),
    rows = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);
  useEffect(() => {
    setPage(1);
    setSelected(new Set());
  }, [query, filters, perPage, sort, showArchived]);
  function exportCSV() {
    const url = URL.createObjectURL(new Blob([leadsCSV(filtered)], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `leads-${showArchived ? "archived" : "active"}-${new Date().toISOString().slice(0,10)}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function logout() {
    try {
      await api("logout", { method: "POST" });
      location.assign("/admin/");
    } catch (e) {
      setError(e.message);
    }
  }
  function select(id) {
    setSelected((old) => {
      const next = new Set(old);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }
  async function bulk(nextStatus) {
    setBusy(true);
    setError("");
    try {
      for (const lead of leads.filter((l) => selected.has(l.id)))
        await api("lead", {
          method: "PATCH",
          body: JSON.stringify({
            id: lead.id,
            revision: lead.revision,
            status: nextStatus,
            notes: lead.notes,
          }),
        });
      setSelected(new Set());
      await load();
    } catch (e) {
      setError(e.message);
      await load();
    } finally {
      setBusy(false);
    }
  }
  if (loading)
    return (
      <div className="loading-screen">
        <LoaderCircle className="spin" size={26} />
        <p>Opening your workspace…</p>
      </div>
    );
  if (!session) return <Login initialError={error} />;
  return (
    <div className="app-shell">
      <header className="topbar">
        <button
          className="mobile-toggle icon-btn"
          aria-label="Open navigation"
          onClick={() => setNav(!nav)}
        >
          <PanelLeftClose size={20} />
        </button>
        <a
          className="brand client-brand"
          href="/admin/crm/"
          aria-label={session.client.name + " workspace"}
        >
          <img
            src={session.client.logo || clientLogo}
            alt={session.client.name}
            onError={(e) => {
              if (!e.currentTarget.dataset.fallback) {
                e.currentTarget.dataset.fallback = "true";
                e.currentTarget.src = clientLogo;
              }
            }}
          />
        </a>
        <ActionSearchBar
          inputRef={searchRef}
          query={query}
          onQueryChange={setQuery}
          actions={searchResults.slice(0, 3).map((lead) => ({
            id: lead.id,
            label: lead.name,
            description: lead.email,
            icon: <LeadAvatar lead={lead} />,
          }))}
          onSelect={(action) => {
            const lead = leads.find((item) => item.id === action.id);
            if (lead) setActive(lead);
          }}
        />
        <div className="account-area">
          <span
            className={"secure-indicator sync-" + syncState}
            role="status"
            title={
              syncState === "live"
                ? "Live updates connected"
                : "Reconnecting to live updates"
            }
          >
            <span />
            Private workspace
          </span>
          <button
            className="account-button"
            aria-expanded={profile}
            onClick={() => setProfile(!profile)}
          >
            <span className="avatar small">
              {initials(
                session.user.role === "owner"
                  ? "Futur Labs"
                  : session.user.label,
              )}
            </span>
            <span>
              {session.user.role === "owner"
                ? "Futur Labs"
                : session.user.label}
            </span>
            <ChevronDown size={14} />
          </button>
          {profile && (
            <div className="account-menu">
              <small>
                Signed in as{" "}
                {session.user.role === "owner" ? "Futur Labs" : "client"}
              </small>
              <Button icon={LogOut} onClick={logout}>
                Sign out
              </Button>
            </div>
          )}
        </div>
      </header>
      <aside
        className={"sidebar " + (nav ? "is-open" : "")}
        aria-label="Workspace navigation"
      >
        <nav className="sidebar-content" aria-label="Main navigation">
          <div className="icon-menu">
            <button
              className={"nav-item " + (!settings ? "active" : "")}
              aria-label="Leads"
              aria-current={!settings ? "page" : undefined}
              onClick={() => {
                setSettings(false);
                setNav(false);
              }}
            >
              <Users size={20} />
              <span className="nav-tooltip" aria-hidden="true">
                Leads
              </span>
            </button>
            <button
              className={"nav-item " + (settings ? "active" : "")}
              aria-label="Settings"
              onClick={() => {
                setSettings(true);
                setNav(false);
              }}
            >
              <Settings size={20} />
              <span className="nav-tooltip" aria-hidden="true">
                Settings
              </span>
            </button>
          </div>
        </nav>
      </aside>
      {nav && (
        <button
          className="nav-backdrop"
          aria-label="Close navigation"
          onClick={() => setNav(false)}
        />
      )}
      <main className="workspace-main">
        <section className="workspace-heading">
          <div>
            <p className="breadcrumb">
              Workspace <ChevronRight size={12} /> Leads
            </p>
            <h1>Leads</h1>
          </div>
          <div className="heading-actions">
            <Button
              className="primary"
              icon={Plus}
              onClick={() => setAdding(true)}
            >
              Add lead
            </Button>
          </div>
        </section>
        <div className="leads-area">
          <div className="lead-controls-row">
            <div className="tabs" role="tablist" aria-label="Lead status">
              {[["all", "All leads"], ...Object.entries(labels), ["archived", "Archived"]].map(
                ([v, l]) => (
                  <button
                    role="tab"
                    aria-selected={status === v}
                    className={status === v ? "active" : ""}
                    key={v}
                    onClick={() => setStatus(v)}
                  >
                    {l}
                    <span>
                      {v === "archived" ? leads.filter(x => x.archivedAt).length : v === "all"
                        ? leads.filter(x => !x.archivedAt).length
                        : leads.filter((x) => !x.archivedAt && x.status === v).length}
                    </span>
                  </button>
                ),
              )}
            </div>
            <div className="list-tools">
            <LeadFilters
              filters={filters}
              setFilters={setFilters}
              salesPeople={session.client.salesPeople || ["Website"]}
              eventNames={[...new Set(["MJBizCon", ...leads.map(lead => lead.eventName).filter(Boolean)])]}
              sort={sort}
              setSort={setSort}
            />
              <Button className="csv-export outline" icon={Download} onClick={exportCSV} disabled={!filtered.length}
                title="Export all matching leads across every page">CSV</Button>
            </div>
          </div>
          {error && (
            <div className="error-banner" role="alert">
              {error}
              <button
                className="icon-btn"
                aria-label="Dismiss error"
                onClick={() => setError("")}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {selected.size > 0 && (
            <div className="selection-bar">
              <span>{selected.size} selected</span>
              <Button disabled={busy} onClick={() => bulk("contacted")}>
                Mark contacted
              </Button>
              <Button disabled={busy} onClick={() => bulk("closed")}>
                Close leads
              </Button>
              <button
                className="icon-btn"
                aria-label="Clear selection"
                onClick={() => setSelected(new Set())}
              >
                <X size={16} />
              </button>
            </div>
          )}
          <div className="table-scroll">
            <table className="lead-table">
              <thead>
                <tr>
                  <th className="checkbox-cell">
                    <label className="selection-control"><input
                      type="checkbox"
                      aria-label="Select visible leads"
                      checked={
                        rows.length > 0 && rows.every((l) => selected.has(l.id))
                      }
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? new Set(rows.map((l) => l.id))
                            : new Set(),
                        )
                      }
                    /></label>
                  </th>
                  <th>
                    <button
                      className="column-sort"
                      onClick={() =>
                        setSort(sort === "name" ? "newest" : "name")
                      }
                    >
                      Name <ArrowUpDown size={12} />
                    </button>
                  </th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th>Sales Person</th>
                  <th>Received</th>
                  <th className="action-col">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr
                    key={l.id}
                    className={selected.has(l.id) ? "row-selected" : ""}
                    tabIndex={0}
                    aria-label={"Open lead card for " + l.name}
                    onClick={(e) => {
                      if (!e.target.closest("button, a, input, label, select")) setActive(l);
                    }}
                    onKeyDown={(e) => {
                      if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        setActive(l);
                      }
                    }}
                  >
                    <td className="checkbox-cell">
                      <label className="selection-control"><input
                        type="checkbox"
                        aria-label={"Select " + l.name}
                        checked={selected.has(l.id)}
                        onChange={() => select(l.id)}
                      /></label>
                    </td>
                    <td>
                      <button
                        className="lead-name"
                        onClick={() => setActive(l)}
                      >
                        <LeadAvatar lead={l} />
                        <span>{l.name}</span>
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="email-link"
                        title="Copy email address"
                        aria-label={"Copy email address " + l.email}
                        onClick={() => copyEmail(l.email)}
                      >
                        <Mail size={14} />
                        {l.email}
                      </button>
                    </td>
                    <td>
                      {l.phone ? (
                        <button
                          type="button"
                          className="phone-link muted inline"
                          title="Call this number"
                          aria-label={"Call " + l.name + " at " + l.phone}
                          onClick={() => setCallLead(l)}
                        >
                          <Phone size={14} />
                          {l.phone}
                        </button>
                      ) : <span className="muted">—</span>}
                    </td>
                    <td>
                      <StatusPicker value={l.status} name={l.name} disabled={statusSaving.has(l.id)} onChange={status => changeLeadStatus(l, status)} />
                    </td>
                    <td>
                      <button
                        className="sales-person"
                        onClick={() => setActive(l)}
                        aria-label={`Assign sales person for ${l.name}`}
                      >
                        {salesPersonFor(l) === "Website" ? (
                          <Globe size={13} />
                        ) : (
                          <Users size={13} />
                        )}
                        {salesPersonFor(l) || "Unassigned"}
                      </button>
                    </td>
                    <td>
                      <span className="muted">{date(l.createdAt)}</span>
                    </td>
                    <td>
                      <Button
                        className="row-button"
                        icon={ArrowUpRight}
                        onClick={() => setActive(l)}
                      >
                        Open
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!filtered.length && (
            <div className="empty-state">
              <div className="empty-icon">
                <Inbox size={28} />
              </div>
              <h2>
                {leads.length
                  ? "No matching leads"
                  : "A fresh start for good conversations."}
              </h2>
              <p>
                {leads.length
                  ? "Try another search or status filter."
                  : "Website enquiries will appear here automatically. You can also add a lead yourself."}
              </p>
              <Button
                className="outline"
                icon={leads.length ? X : Plus}
                onClick={() =>
                  leads.length
                    ? (setQuery(""), setFilters([]))
                    : setAdding(true)
                }
              >
                {leads.length ? "Clear filters" : "Add your first lead"}
              </Button>
            </div>
          )}
          <footer className="table-footer">
            <label>
              Show{" "}
              <select
                aria-label="Rows per page"
                value={perPage}
                onChange={(e) => setPerPage(Number(e.target.value))}
              >
                {[10, 25, 50].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>{" "}
              rows
            </label>
            <span className="range">
              {filtered.length
                ? `${(currentPage - 1) * perPage + 1}–${Math.min(currentPage * perPage, filtered.length)} of ${filtered.length}`
                : "0 leads"}
            </span>
            <nav className="pagination" aria-label="Lead pages">
              <button
                disabled={currentPage === 1}
                onClick={() => setPage(currentPage - 1)}
                aria-label="Previous page"
              >
                <ChevronLeft size={17} />
              </button>
              <span>{currentPage}</span>
              <span className="page-total">of {pages}</span>
              <button
                disabled={currentPage === pages}
                onClick={() => setPage(currentPage + 1)}
                aria-label="Next page"
              >
                <ChevronRight size={17} />
              </button>
            </nav>
          </footer>
        </div>
      </main>
      <footer className="workspace-footer">
        <a
          className="product-brand footer-brand"
          href="https://buildfutur.com/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Futur Labs website"
        >
          <img src={futurLogo} alt="Futur Labs" />
          <span>CRM</span>
        </a>
        <span className="footer-tagline">Built for better follow-ups.</span>

      </footer>
      {active && (
        <LeadDetails
          salesPeople={session.client.salesPeople || ["Website"]}
          lead={active}
          onClose={() => setActive(null)}
          onSaved={(l) => {
            setLeads((old) => old.map((x) => (x.id === l.id ? l : x)));
            setActive(l);
          }}
        />
      )}
      {adding && (
        <AddLead
          salesPeople={session.client.salesPeople || ["Website"]}
          onClose={() => setAdding(false)}
          onSaved={(l) => {
            setLeads((old) => [l, ...old.filter((x) => x.id !== l.id)]);
            setAdding(false);
            setShowArchived(false);
            setFilters([]);
            setQuery("");
            setPage(1);
            setActive(l);
          }}
        />
      )}
      <div className={"copy-notice" + (copyNotice ? " visible" : "")} role="status" aria-live="polite">
        {copyNotice}
      </div>
      {callLead && (
        <Modal title={"Call " + callLead.name + "?"} onClose={() => setCallLead(null)}>
          <div className="call-confirm">
            <p>Start a call to <strong>{callLead.phone}</strong>?</p>
            <div className="call-actions">
              <Button className="outline" onClick={() => setCallLead(null)}>Cancel</Button>
              <a className="call-confirm-link" href={"tel:" + callLead.phone.replace(/[^0-9+]/g, "")} onClick={() => setCallLead(null)}>
                <Phone size={16} /> Call now
              </a>
            </div>
          </div>
        </Modal>
      )}
      {settings && (
        <Modal title="Workspace settings" onClose={() => setSettings(false)}>
          <div className="settings-body">
            <div className="settings-mark">
              <img src={futurLogo} alt="Futur Labs" />
              <span>CRM</span>
            </div>
            <h2>{session.client.name}</h2>
            <p>A private workspace for your website enquiries.</p>
            <dl>
              <div>
                <dt>Signed in as</dt>
                <dd>
                  {session.user.role === "owner"
                    ? "Futur Labs"
                    : session.user.label}
                </dd>
              </div>
              <div>
                <dt>Access</dt>
                <dd>
                  {session.user.role === "owner"
                    ? "Futur Labs account"
                    : "Client account"}
                </dd>
              </div>
              <div>
                <dt>Connected website</dt>
                <dd>
                  <a
                    href={session.client.website}
                    target="_blank"
                    rel="noopener"
                  >
                    {session.client.website}
                    <ExternalLink size={13} />
                  </a>
                </dd>
              </div>
            </dl>
            <p className="settings-help">
              Branding and account settings are managed by Futur Labs.
            </p>
            <Button className="outline" icon={LogOut} onClick={logout}>
              Sign out
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
function Login({ initialError }) {
  const [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(initialError || "");
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("login", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      location.assign("/admin/crm/");
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <div className="login-layout">
      <aside className="login-story">
        <div className="login-story-content">
          <img className="login-client-logo" src={clientLogo} alt="Hygrozyme" />
          <p className="eyebrow">YOUR PEOPLE. YOUR NEXT CHAPTER.</p>
          <h1>
            Good connections.
            <br />
            Great possibilities.
          </h1>
          <p>
            A little clarity for every conversation.
            <br />
            Your leads, notes, and next steps—in one place.
          </p>
        </div>
        <a className="login-brand" href="https://buildfutur.com/" target="_blank" rel="noopener noreferrer">
          <img src={futurLogo} alt="Futur Labs" />
          <span>CRM</span>
        </a>
      </aside>
      <main className="login-main">
        <form className="login-card" onSubmit={submit}>
          <span className="login-label">PRIVATE WORKSPACE</span>
          <h2>Welcome back.</h2>
          <p>Sign in to keep the conversation going.</p>
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={128}
            required
            placeholder="Enter your password"
          />
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="primary sign-in" disabled={busy}>
            {busy ? <LoaderCircle size={17} className="spin" /> : null}
            {busy ? "Signing in…" : "Sign in"}
            <ArrowUpRight size={18} />
          </button>
          <p className="login-help">
            Need access? Contact your Futur Labs team.
          </p>
        </form>

      </main>
    </div>
  );
}
function Modal({ title, onClose, children, wide = false }) {
  const dialog = useRef();
  useEffect(() => {
    const el = dialog.current;
    const before = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      before?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="crm-dialog-title"
      className={"modal " + (wide ? "modal-wide" : "")}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <header className="modal-header">
        <h2 id="crm-dialog-title">{title}</h2>
        <button
          className="icon-btn"
          onClick={onClose}
          aria-label="Close dialog"
        >
          <X size={19} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
function LeadDetails({ lead, onClose, onSaved, salesPeople }) {
  const [status, setStatus] = useState(lead.status),
    [salesPerson, setSalesPerson] = useState(salesPersonFor(lead)),
    [noteDraft, setNoteDraft] = useState(""),
    [noteBusy, setNoteBusy] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false),
    noteRef = useRef();
  const pendingNote = useRef(null);
  const [copyNotice, setCopyNotice] = useState("");
  useEffect(() => {
    if (!copyNotice) return;
    const timeout = setTimeout(() => setCopyNotice(""), 3000);
    return () => clearTimeout(timeout);
  }, [copyNotice]);
  async function copyContact(value, label) {
    try { await copyText(value); setCopyNotice(label + " copied to clipboard."); }
    catch { setCopyNotice("Could not copy. Please try again."); }
  }
  async function toggleArchive() {
    setBusy(true);
    setError("");
    try {
      const data = await api("lead", { method: "PATCH",
        body: JSON.stringify({ id: lead.id, revision: lead.revision, status: lead.status, notes: lead.notes, archived: !lead.archivedAt }) });
      onSaved(data.lead);
      onClose();
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  async function changeAvatar(avatarId) {
    setBusy(true);
    setError("");
    try {
      const data = await api("lead", { method: "PATCH",
        body: JSON.stringify({ id: lead.id, revision: lead.revision, status: lead.status, notes: lead.notes, avatarId }) });
      onSaved(data.lead);
    } finally { setBusy(false); }
  }
  useEffect(() => {
    setStatus(lead.status);
    setSalesPerson(salesPersonFor(lead));
    setNoteDraft("");
  }, [lead.id]);
  async function changeStatus(next) {
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const data = await api("lead", {
        method: "PATCH",
        body: JSON.stringify({ id: lead.id, revision: lead.revision, status: next, notes: lead.notes }),
      });
      setStatus(data.lead.status);
      onSaved(data.lead);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  async function sendNote() {
    const text = noteDraft.trim();
    if (!text || noteBusy) return;
    const request = pendingNote.current?.text === text
      ? pendingNote.current : { noteId: requestId(), text };
    pendingNote.current = request;
    setNoteBusy(true);
    setError("");
    try {
      const data = await api("note", {
        method: "POST",
        body: JSON.stringify({ id: lead.id, ...request }),
      });
      onSaved(data.lead);
      setNoteDraft("");
      pendingNote.current = null;
    } catch (error) {
      setError(error.message);
    } finally {
      setNoteBusy(false);
    }
  }
  async function changeSalesPerson(next) {
    setBusy(true);
    setError("");
    try {
      const d = await api("lead", {
        method: "PATCH",
        body: JSON.stringify({
          id: lead.id,
          revision: lead.revision,
          status,
          salesPerson: next,
          notes: lead.notes,
        }),
      });
      setSalesPerson(d.lead.salesPerson);
      onSaved(d.lead);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Lead details" onClose={onClose} wide>
      <div className="detail-grid">
        <aside className="contact-profile">
          <AvatarPicker lead={lead} disabled={busy || noteBusy} onChange={changeAvatar} />
          <h3>{lead.name}</h3>
          <StatusPicker value={status} name={lead.name} disabled={busy || noteBusy} onChange={changeStatus} />
          <div className="contact-actions">
            {lead.phone ? (
              <a href={"tel:" + lead.phone.replace(/[^0-9+]/g, "")}>
                <span>
                  <Phone size={18} />
                </span>
                Call
              </a>
            ) : null}
            <a href={"mailto:" + lead.email}>
              <span>
                <Mail size={18} />
              </span>
              Email
            </a>
            <button
              type="button"
              onClick={() => {
                noteRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                noteRef.current?.focus({ preventScroll: true });
              }}
            >
              <span>
                <MessageSquare size={18} />
              </span>
              Add note
            </button>
          </div>

        </aside>
        <div className="contact-info">
          <h3>Contact information</h3>
          <div className="info-row">
            <Mail size={16} />
            <button type="button" className="contact-copy" onClick={() => copyContact(lead.email, "Email address")} title="Copy email address">{lead.email}</button>
          </div>
          <div className="info-row">
            <Phone size={16} />
            {lead.phone ? <button type="button" className="contact-copy" title="Copy phone number" onClick={() => copyContact(lead.phone, "Phone number")}>{lead.phone}</button> : <span>No phone number provided</span>}
          </div>
          <div className="info-row">
            <CalendarDays size={16} />
            <span>Received {date(lead.createdAt)}</span>
          </div>
          {lead.eventName && <dl className="event-lead-details">
            {[["Event", lead.eventName], ["Country", lead.country], ["State / Province", lead.stateProvince], ["Business type", lead.businessType], ["Other details", lead.businessDetails]].filter(([,value]) => value).map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            {lead.message && <div><dt>Inquiry</dt><dd>{lead.message}</dd></div>}
          </dl>}
          <div className={"copy-notice" + (copyNotice ? " visible" : "")} role="status" aria-live="polite">{copyNotice}</div>
          <label htmlFor="lead-status">Status</label>
          <div className="status-field">
            <StatusPicker id="lead-status" value={status} name={lead.name} disabled={busy || noteBusy} onChange={changeStatus} />
          </div>
          <label htmlFor="lead-sales-person">Sales Person</label>
          <select
            id="lead-sales-person"
            value={salesPerson}
            disabled={busy || noteBusy}
            onChange={(e) => {
              setSaved(false);
              void changeSalesPerson(e.target.value);
            }}
          >
            <option value="">Unassigned</option>
            {salesPeople.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <section className="note-thread" aria-label="Internal notes">
            <h3>Internal notes</h3>
            <ol className="note-history" aria-live="polite" aria-relevant="additions">
              {lead.notes?.trim() && (
                <li className="note-bubble legacy-note">
                  <div className="note-meta"><strong>Earlier notes</strong></div>
                  <p>{lead.notes}</p>
                </li>
              )}
              {(lead.noteHistory ?? []).map(note => (
                <li key={note.id} className="note-bubble">
                  <div className="note-meta">
                    <strong>{note.author}</strong>
                    <time dateTime={note.createdAt}>{new Date(note.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</time>
                  </div>
                  <p>{note.text}</p>
                </li>
              ))}
            </ol>
            {!lead.notes?.trim() && !lead.noteHistory?.length && <p className="notes-empty">No notes yet. Add the first follow-up below.</p>}
            <label htmlFor="lead-notes">Add a note</label>
            <textarea id="lead-notes" ref={noteRef} value={noteDraft}
              onChange={event => setNoteDraft(event.target.value)}
              maxLength={10000} rows={3} placeholder="Write a follow-up or update…"
              disabled={noteBusy}
            />
            <div className="note-compose-footer">
              <span className="field-hint">Only visible to your team.</span>
              <Button type="button" className="primary" disabled={busy || noteBusy || !noteDraft.trim()}
                onClick={sendNote} icon={noteBusy ? LoaderCircle : ArrowUpRight}>
                {noteBusy ? "Sending…" : "Send note"}
              </Button>
            </div>
          </section>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="detail-footer">
            <span className="saved-label" role="status">
              {busy ? "Saving…" : saved ? (
                <>
                  <Check size={15} />
                  Changes saved
                </>
              ) : lead.updatedBy ? (
                "Last updated by " + lead.updatedBy
              ) : (
                ""
              )}
            </span>

            <Button type="button" className="archive-lead outline" icon={lead.archivedAt ? ArchiveRestore : Archive}
              disabled={busy || noteBusy} onClick={toggleArchive}>
              {lead.archivedAt ? "Restore lead" : "Archive lead"}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
function AddLead({ onClose, onSaved, salesPeople }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget));
      const r = await api("leads", {
        method: "POST",
        body: JSON.stringify(data),
      });
      onSaved(r.lead);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <Modal title="Add a lead" onClose={onClose}>
      <form className="add-form" onSubmit={submit}>
        <p>
          Start a new conversation. The details stay private to your workspace.
        </p>
        <label htmlFor="add-name">Full name</label>
        <input
          id="add-name"
          name="name"
          autoComplete="name"
          required
          maxLength={400}
          placeholder="Alex Morgan"
        />
        <label htmlFor="add-email">Email address</label>
        <input
          id="add-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          placeholder="alex@example.com"
        />
        <label htmlFor="add-phone">
          Phone <span className="muted">(optional)</span>
        </label>
        <input
          id="add-phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={80}
          placeholder="Phone number"
        />
        <label htmlFor="add-sales-person">Sales Person</label>
        <select id="add-sales-person" name="salesPerson" defaultValue="">
          <option value="">Unassigned</option>
          {salesPeople.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <label htmlFor="add-message">
          Message <span className="muted">(optional)</span>
        </label>
        <textarea
          id="add-message"
          name="message"
          rows={3}
          maxLength={2000}
          placeholder="What would they like to talk about?"
        />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="add-footer">
          <Button type="button" className="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            className="primary"
            disabled={busy}
            icon={busy ? LoaderCircle : Plus}
          >
            {busy ? "Adding…" : "Add lead"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
createRoot(document.getElementById("root")).render(<App />);
