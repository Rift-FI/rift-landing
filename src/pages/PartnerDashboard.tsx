import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { PARTNER_API } from "../lib/links";

/**
 * /partners/dashboard — the partner's portfolio.
 *
 * Auth is device-link (WhatsApp-Web style): the desktop asks the backend for
 * a pairing (QR + 9-digit code), the partner approves in their Rift app, and
 * the backend hands back a scoped partner token we keep in localStorage.
 *
 * Then we show earnings, referred users, their transactions by type, and a
 * withdraw-to-your-Rift-address action. Every number comes from the backend;
 * `?preview=1` renders representative sample data so the design can be
 * reviewed before the partner API is live.
 *
 * Backend contract (all under `${PARTNER_API}/v1/partners`):
 *   POST /link/start                 → { linkId, code, qrPayload, expiresAt }
 *   GET  /link/status?linkId=        → { status: pending|approved|expired, token? }
 *   GET  /overview        (Bearer)   → Overview
 *   GET  /referrals       (Bearer)   → { referrals: Referral[] }
 *   GET  /transactions    (Bearer)   → { transactions: Txn[] }
 *   POST /withdrawals     (Bearer)   → { status }
 */

const TOKEN_KEY = "rift_partner_token";

type FlowKey = "offramp" | "onramp" | "w2w" | "bridge";
interface Overview {
  referralCode: string;
  riftAddress: string;
  displayName: string;
  totalEarnedUsdc: number;
  withdrawableUsdc: number;
  pendingUsdc: number;
  referredCount: number;
  volumeByType: Record<FlowKey, number>;
  earningsSeries: { date: string; usdc: number }[];
}
interface Referral { handle: string; joinedAt: string; txns: number; volumeUsd: number; earnedUsdc: number; }
interface Txn { id: string; type: string; user: string; amountUsd: number; earnedUsdc: number; at: string; }

const FLOW_LABEL: Record<FlowKey, string> = {
  offramp: "Cash outs", onramp: "Top ups", w2w: "Sends", bridge: "Bridges",
};

const usd = (n: number) =>
  "$" + (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const shortAddr = (a: string) => (a && a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a || "");
const ago = (iso: string) => {
  const d = (Date.now() - new Date(iso).getTime()) / 86400000;
  if (d < 1) return "today";
  if (d < 2) return "yesterday";
  return `${Math.floor(d)}d ago`;
};

// ── Sortable tables ────────────────────────────────────────────────────
type SortDir = "asc" | "desc";
interface Sort {
  key: string;
  dir: SortDir;
  toggle: (k: string) => void;
}

function useSort(initialKey: string, initialDir: SortDir = "desc"): Sort {
  const [key, setKey] = useState(initialKey);
  const [dir, setDir] = useState<SortDir>(initialDir);
  return {
    key,
    dir,
    // Same column flips direction; a new column starts on descending.
    toggle: (k: string) => {
      if (k === key) setDir((d) => (d === "asc" ? "desc" : "asc"));
      else {
        setKey(k);
        setDir("desc");
      }
    },
  };
}

function sortRows<T>(rows: T[], key: string, dir: SortDir): T[] {
  const copy = [...rows];
  copy.sort((a, b) => {
    const av = (a as any)[key];
    const bv = (b as any)[key];
    const cmp =
      typeof av === "number" && typeof bv === "number"
        ? av - bv
        : String(av ?? "").localeCompare(String(bv ?? ""), undefined, { numeric: true });
    return dir === "asc" ? cmp : -cmp;
  });
  return copy;
}

function SortTh({ label, k, sort, numeric }: { label: string; k: string; sort: Sort; numeric?: boolean }) {
  const active = sort.key === k;
  return (
    <th>
      <button
        type="button"
        onClick={() => sort.toggle(k)}
        className={`pd-sort${numeric ? " pd-num" : ""}${active ? " is-active" : ""}`}
        aria-label={`Sort by ${label}${active ? (sort.dir === "asc" ? ", ascending" : ", descending") : ""}`}
      >
        {label}
        <span className="pd-caret" aria-hidden="true">
          {active && sort.dir === "asc" ? "▲" : "▼"}
        </span>
      </button>
    </th>
  );
}

// ── Sample data for ?preview=1 ─────────────────────────────────────────
const SAMPLE: { overview: Overview; referrals: Referral[]; transactions: Txn[] } = {
  overview: {
    referralCode: "RKM447ST",
    riftAddress: "0x9a4bA4dea75F43a617E9753c0e38521391021b8",
    displayName: "Amina K.",
    totalEarnedUsdc: 428.71,
    withdrawableUsdc: 391.20,
    pendingUsdc: 37.51,
    referredCount: 63,
    volumeByType: { offramp: 98340, onramp: 21100, w2w: 15420, bridge: 7260 },
    earningsSeries: [
      { date: "W1", usdc: 22 }, { date: "W2", usdc: 41 }, { date: "W3", usdc: 38 },
      { date: "W4", usdc: 55 }, { date: "W5", usdc: 69 }, { date: "W6", usdc: 84 },
      { date: "W7", usdc: 61 }, { date: "W8", usdc: 92 },
    ],
  },
  referrals: [
    { handle: "@sharonw", joinedAt: new Date(Date.now() - 1 * 86400000).toISOString(), txns: 14, volumeUsd: 4120, earnedUsdc: 12.36 },
    { handle: "@brian.m", joinedAt: new Date(Date.now() - 6 * 86400000).toISOString(), txns: 9, volumeUsd: 2680, earnedUsdc: 8.04 },
    { handle: "@joyce", joinedAt: new Date(Date.now() - 12 * 86400000).toISOString(), txns: 31, volumeUsd: 9950, earnedUsdc: 29.85 },
    { handle: "@kwame", joinedAt: new Date(Date.now() - 20 * 86400000).toISOString(), txns: 5, volumeUsd: 1340, earnedUsdc: 4.02 },
  ],
  transactions: [
    { id: "1", type: "offramp", user: "@sharonw", amountUsd: 320, earnedUsdc: 0.96, at: new Date(Date.now() - 2 * 3600000).toISOString() },
    { id: "2", type: "w2w", user: "@joyce", amountUsd: 150, earnedUsdc: 0.45, at: new Date(Date.now() - 5 * 3600000).toISOString() },
    { id: "3", type: "onramp", user: "@brian.m", amountUsd: 500, earnedUsdc: 1.5, at: new Date(Date.now() - 26 * 3600000).toISOString() },
    { id: "4", type: "bridge", user: "@kwame", amountUsd: 240, earnedUsdc: 0.72, at: new Date(Date.now() - 50 * 3600000).toISOString() },
  ],
};

async function api<T>(path: string, token: string | null, init?: RequestInit): Promise<T> {
  const res = await fetch(`${PARTNER_API}/v1/partners${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json() as Promise<T>;
}

export const PartnerDashboard = () => {
  const [params] = useSearchParams();
  const preview = params.get("preview") === "1";
  const [token, setToken] = useState<string | null>(() =>
    preview ? "preview" : localStorage.getItem(TOKEN_KEY)
  );

  return (
    <div className="pd">
      <Helmet>
        <title>Partners · Rift</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <div className="pd-wrap">
        {token ? (
          <Dashboard preview={preview} token={token} onLogout={() => { localStorage.removeItem(TOKEN_KEY); setToken(null); }} />
        ) : (
          <Pair onLinked={(t) => { localStorage.setItem(TOKEN_KEY, t); setToken(t); }} />
        )}
      </div>
    </div>
  );
};

// ── Pairing (device-link) ──────────────────────────────────────────────
const CopyIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="9" width="13" height="13" rx="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);
const CheckIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function Pair({ onLinked }: { onLinked: (token: string) => void }) {
  const [code, setCode] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [state, setState] = useState<"starting" | "waiting" | "error">("starting");
  const [remaining, setRemaining] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const poll = useRef<ReturnType<typeof setInterval> | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const attempt = useRef(0);
  // start() refreshes the code and recurses on expiry, so it lives in a ref
  // to stay callable from the timers it sets up without a stale closure.
  const startRef = useRef<() => void>(() => {});

  const stop = () => {
    if (poll.current) { clearInterval(poll.current); poll.current = null; }
    if (tick.current) { clearInterval(tick.current); tick.current = null; }
  };

  startRef.current = () => {
    stop();
    const mine = ++attempt.current; // ignore any in-flight response from a prior attempt
    setState("starting");
    setCode(null); setQr(null); setRemaining(null); setCopied(false);
    (async () => {
      try {
        const r = await api<{ linkId: string; code: string; qrPayload: string; expiresAt?: string }>(
          "/link/start", null, { method: "POST", body: "{}" }
        );
        if (mine !== attempt.current) return;
        setCode(r.code);
        setQr(r.qrPayload);
        setState("waiting");

        // Live expiry: silently pull a fresh code the moment this one lapses,
        // so the partner never stares at a dead code. The status poll below is
        // the backstop if the server expires it before our clock does.
        const exp = r.expiresAt ? new Date(r.expiresAt).getTime() : 0;
        if (exp > Date.now()) {
          setRemaining(Math.round((exp - Date.now()) / 1000));
          tick.current = setInterval(() => {
            const left = Math.round((exp - Date.now()) / 1000);
            setRemaining(Math.max(0, left));
            if (left <= 0) startRef.current();
          }, 1000);
        }

        poll.current = setInterval(async () => {
          try {
            const s = await api<{ status: string; token?: string }>(
              `/link/status?linkId=${encodeURIComponent(r.linkId)}`, null
            );
            if (mine !== attempt.current) return;
            if (s.status === "approved" && s.token) { stop(); onLinked(s.token); }
            else if (s.status === "expired") startRef.current();
          } catch { /* keep polling */ }
        }, 2500);
      } catch {
        if (mine !== attempt.current) return;
        stop();
        setState("error");
      }
    })();
  };

  useEffect(() => {
    startRef.current();
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copyCode = () => {
    if (!code) return;
    navigator.clipboard?.writeText(code.replace(/\s/g, ""))
      .then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); })
      .catch(() => {});
  };

  const digits = (code || "·········").replace(/\s/g, "").split("");

  return (
    <div className="pd-pair">
      <img className="pd-mark" src="/assets/rift-logo.png" alt="Rift" />
      <h1>Link your Rift app</h1>
      <p>Open Rift on your phone, go to <strong>Settings → Partners</strong>, then scan this QR — or type the code in by hand.</p>

      <div className="pd-qr">
        {qr ? (
          <QRCodeSVG value={qr} size={168} level="M" marginSize={0} bgColor="#ffffff" fgColor="#0b0f14" />
        ) : (
          <div className="pd-qr-skel">Getting your<br />QR code…</div>
        )}
      </div>

      <div className="pd-or"><span>or enter this code</span></div>

      <button
        type="button"
        className={"pd-codebox" + (copied ? " is-copied" : "")}
        onClick={copyCode}
        disabled={!code}
        title="Tap to copy"
        aria-label={code ? `Copy code ${digits.join(" ")}` : "Waiting for your code"}
      >
        {digits.map((d, i) => (
          <Fragment key={i}>
            {i === 3 || i === 6 ? <span className="sep" /> : null}
            <span>{d}</span>
          </Fragment>
        ))}
      </button>

      <button
        type="button"
        className={"pd-copycode" + (copied ? " is-ok" : "")}
        onClick={copyCode}
        disabled={!code}
      >
        {copied ? <><CheckIcon /> Copied</> : <><CopyIcon /> Copy code</>}
      </button>

      {state === "waiting" && remaining != null && (
        <div className="pd-hint">Code refreshes in {mmss(remaining)}</div>
      )}

      {state === "error" ? (
        <div className="pd-retry">
          <div className="pd-status err"><span className="dot" />Couldn't reach the partner service.</div>
          <button type="button" className="pd-btn pd-btn--dark" onClick={() => startRef.current()}>Try again</button>
        </div>
      ) : (
        <div className="pd-status">
          <span className="dot" />
          {state === "starting" ? "Getting your code…" : "Waiting for you to approve in the Rift app…"}
        </div>
      )}

      <div className="pd-note">
        Your Rift wallet is the login, so there's no separate password. Only your
        device can approve this link.
      </div>
    </div>
  );
}

// ── Dashboard ──────────────────────────────────────────────────────────
function Dashboard({ preview, token, onLogout }: { preview: boolean; token: string; onLogout: () => void }) {
  const [ov, setOv] = useState<Overview | null>(preview ? SAMPLE.overview : null);
  const [refs, setRefs] = useState<Referral[] | null>(preview ? SAMPLE.referrals : null);
  const [txns, setTxns] = useState<Txn[] | null>(preview ? SAMPLE.transactions : null);
  const [err, setErr] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [copied, setCopied] = useState(false);
  const refSort = useSort("earnedUsdc");
  const txnSort = useSort("at");
  const sortedRefs = useMemo(() => sortRows(refs ?? [], refSort.key, refSort.dir), [refs, refSort.key, refSort.dir]);
  const sortedTxns = useMemo(() => sortRows(txns ?? [], txnSort.key, txnSort.dir), [txns, txnSort.key, txnSort.dir]);

  useEffect(() => {
    if (preview) return;
    let cancel = false;
    (async () => {
      try {
        const [o, r, t] = await Promise.all([
          api<Overview>("/overview", token),
          api<{ referrals: Referral[] }>("/referrals", token),
          api<{ transactions: Txn[] }>("/transactions", token),
        ]);
        if (cancel) return;
        setOv(o); setRefs(r.referrals || []); setTxns(t.transactions || []);
      } catch {
        if (!cancel) setErr(true);
      }
    })();
    return () => { cancel = true; };
  }, [preview, token]);

  if (err) {
    return (
      <div className="pd-pair">
        <img className="pd-mark" src="/assets/rift-logo.png" alt="Rift" />
        <h1>Couldn't load your dashboard</h1>
        <p>Your session may have expired. Link your Rift app again.</p>
        <button className="pd-btn pd-btn--dark" onClick={onLogout}>Re-link app</button>
      </div>
    );
  }
  if (!ov) {
    return (
      <div className="pd-pair">
        <img className="pd-mark" src="/assets/rift-logo.png" alt="Rift" />
        <h1>Loading your dashboard…</h1>
        <div className="pd-status"><span className="dot" /> Fetching your earnings</div>
      </div>
    );
  }

  const copy = () => {
    navigator.clipboard?.writeText(ov.referralCode).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {});
  };

  return (
    <Fragment>
      {preview && (
        <div className="pd-note" style={{ marginBottom: 18, textAlign: "center" }}>
          Preview mode. Representative sample data. Link your Rift app for live numbers.
        </div>
      )}

      <div className="pd-top">
        <div className="pd-id">
          <div className="pd-avatar">{(ov.displayName || "R").slice(0, 1).toUpperCase()}</div>
          <div>
            <div className="pd-hello">Partners</div>
            <div className="pd-name">{ov.displayName || "Your network"}</div>
            <div className="pd-code">
              Code <code>{ov.referralCode}</code>
              <button className="pd-copy" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="pd-btn pd-btn--primary" onClick={() => setShowWithdraw(true)}>Withdraw</button>
          <button className="pd-btn pd-btn--ghost" onClick={onLogout}>Log out</button>
        </div>
      </div>

      <div className="pd-stats">
        <div className="pd-tile pd-tile--hero">
          <div className="pd-tile-label">Total earned</div>
          <div className="pd-tile-value">{usd(ov.totalEarnedUsdc)} <small>USDC</small></div>
          <div className="pd-tile-sub">Paid out of Rift's fee on everything your referrals move.</div>
        </div>
        <div className="pd-tile">
          <div className="pd-tile-label">Withdrawable now</div>
          <div className="pd-tile-value">{usd(ov.withdrawableUsdc)}</div>
          <div className="pd-tile-sub">{usd(ov.pendingUsdc)} still settling</div>
        </div>
        <div className="pd-tile">
          <div className="pd-tile-label">People referred</div>
          <div className="pd-tile-value">{ov.referredCount}</div>
          <div className="pd-tile-sub">On your code</div>
        </div>
      </div>

      <Corridors />

      <div className="pd-grid">
        <div className="pd-panel">
          <div className="pd-panel-head"><h3>Volume you've driven</h3><span>by type · all-time</span></div>
          <div className="pd-flows">
            {(Object.keys(FLOW_LABEL) as FlowKey[]).map((k) => (
              <div className="pd-flow" key={k}>
                <div className="k">{FLOW_LABEL[k]}</div>
                <div className="v">{usd(ov.volumeByType?.[k] ?? 0)}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="pd-panel">
          <div className="pd-panel-head"><h3>People you referred</h3><span>{refs?.length ?? 0}</span></div>
          {refs && refs.length ? (
            <table className="pd-table">
              <thead>
                <tr>
                  <SortTh label="Who" k="joinedAt" sort={refSort} />
                  <SortTh label="Txns" k="txns" sort={refSort} numeric />
                  <SortTh label="Volume" k="volumeUsd" sort={refSort} numeric />
                  <SortTh label="Earned" k="earnedUsdc" sort={refSort} numeric />
                </tr>
              </thead>
              <tbody>
                {sortedRefs.map((r) => (
                  <tr key={r.handle}>
                    <td>{r.handle}<div style={{ color: "var(--pd-muted)", fontSize: 11.5 }}>joined {ago(r.joinedAt)}</div></td>
                    <td className="pd-num">{r.txns}</td>
                    <td className="pd-num">{usd(r.volumeUsd)}</td>
                    <td className="pd-num pd-earn">{usd(r.earnedUsdc)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <div className="pd-empty">No referrals yet. Share your code to start earning.</div>}
        </div>
      </div>

      <div className="pd-panel" style={{ marginTop: 16 }}>
        <div className="pd-panel-head"><h3>Recent activity</h3><span>what your referrals moved</span></div>
        {txns && txns.length ? (
          <table className="pd-table">
            <thead>
              <tr>
                <SortTh label="Type" k="type" sort={txnSort} />
                <SortTh label="Who" k="user" sort={txnSort} />
                <SortTh label="Amount" k="amountUsd" sort={txnSort} numeric />
                <SortTh label="You earned" k="earnedUsdc" sort={txnSort} numeric />
                <SortTh label="When" k="at" sort={txnSort} numeric />
              </tr>
            </thead>
            <tbody>
              {sortedTxns.map((t) => (
                <tr key={t.id}>
                  <td><span className="pd-pill">{FLOW_LABEL[t.type as FlowKey] || t.type}</span></td>
                  <td>{t.user}</td>
                  <td className="pd-num">{usd(t.amountUsd)}</td>
                  <td className="pd-num pd-earn">{usd(t.earnedUsdc)}</td>
                  <td className="pd-num" style={{ color: "var(--pd-muted)", fontWeight: 500 }}>{ago(t.at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div className="pd-empty">No activity yet.</div>}
      </div>

      {showWithdraw && (
        <Withdraw
          preview={preview}
          token={token}
          max={ov.withdrawableUsdc}
          address={ov.riftAddress}
          onClose={() => setShowWithdraw(false)}
        />
      )}
    </Fragment>
  );
}

// ── Live corridors (public backend: /v1/payouts/countries + /v1/rates) ──────
// Public, CORS-open endpoints — we send NO api key and NO bearer, because
// either one flips CORS to known-origins / auth. Rates + availability are
// live (the backend shrinks caps and pauses directions as float moves), so
// this always reflects what a partner's people can actually do right now.
interface Rail { mobile: string[]; bank: boolean; till: boolean; paybill: boolean; }
interface CorridorCountry {
  country: string; currency: string; rails: Rail;
  offrampActive: boolean; onrampActive: boolean;
  offrampStatus?: "available" | "paused" | "unsupported";
  onrampStatus?: "available" | "paused" | "unsupported";
  limits?: { min: number; max: number };
  onrampLimits?: { min: number; max: number };
}
interface CorridorRate {
  currency: string; decimals: number;
  onramp: number | null; offramp: number | null;
  onrampMax: number; offrampMax: number;
}

// Currency → ISO-3166 alpha-2 for the local flag SVG (public/flags/*.svg).
// Real flag art renders the same on every OS; emoji flags fall back to bare
// letters on Windows, so we never use them.
const FLAG_CC: Record<string, string> = {
  KES: "ke", UGX: "ug", NGN: "ng", GHS: "gh", TZS: "tz", MWK: "mw",
  CDF: "cd", ETB: "et", ZAR: "za", RWF: "rw", ZMW: "zm", MAD: "ma",
};

const fullRails = (r: Rail): string => {
  const p = [...(r?.mobile || [])];
  if (r?.bank) p.push("Bank");
  if (r?.till) p.push("Till");
  if (r?.paybill) p.push("Paybill");
  return p.join(", ");
};
const mobileRails = (r: Rail): string => (r?.mobile || []).join(", ") || "Bank";
const grp = (n: number) => (Number(n) || 0).toLocaleString("en-US", { maximumFractionDigits: 0 });
const rate2 = (n: number | null | undefined) =>
  n == null ? "" : Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Flag({ cur }: { cur: string }) {
  const [ok, setOk] = useState(true);
  const cc = FLAG_CC[cur];
  if (ok && cc) {
    return (
      <span className="pd-flag">
        <img src={`/flags/${cc}.svg`} alt="" loading="lazy" onError={() => setOk(false)} />
      </span>
    );
  }
  return <span className="pd-flag pd-flag--fb">{cur.slice(0, 2)}</span>;
}

function CorridorStatus({ live }: { live: boolean }) {
  return <span className={"pd-cpill " + (live ? "is-live" : "is-paused")}>{live ? "Live" : "Paused"}</span>;
}

function CorRow({ country, cur, rails, rate, max, live }: {
  country: string; cur: string; rails: string; rate: string; max: string; live: boolean;
}) {
  return (
    <div className={"pd-crow" + (live ? "" : " is-off")}>
      <div className="pd-crow-country">
        <Flag cur={cur} />
        <div className="pd-crow-id"><b>{country}</b><span>{cur}</span></div>
      </div>
      <div className="pd-crow-rails" data-l="Via">{rails}</div>
      <div className="pd-crow-rate" data-l="Per 1 USDC">
        {rate ? <><strong>{rate}</strong> <em>{cur}</em></> : ""}
      </div>
      <div className="pd-crow-max" data-l="Up to">{max}</div>
      <div className="pd-crow-status"><CorridorStatus live={live} /></div>
    </div>
  );
}

function Corridors() {
  const [countries, setCountries] = useState<CorridorCountry[] | null>(null);
  const [rates, setRates] = useState<Record<string, CorridorRate>>({});
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        const [c, r] = await Promise.all([
          fetch(`${PARTNER_API}/v1/payouts/countries`).then((x) => (x.ok ? x.json() : Promise.reject())),
          fetch(`${PARTNER_API}/v1/rates`).then((x) => (x.ok ? x.json() : Promise.reject())),
        ]);
        if (cancel) return;
        const rmap: Record<string, CorridorRate> = {};
        for (const row of (r?.currencies || [])) rmap[row.currency] = row;
        setRates(rmap);
        setCountries(Array.isArray(c) ? c : []);
      } catch {
        if (!cancel) setFailed(true);
      }
    })();
    return () => { cancel = true; };
  }, []);

  if (failed) return null; // non-blocking: omit the section if the public API is unreachable
  if (!countries) {
    return (
      <div className="pd-panel" style={{ marginTop: 16 }}>
        <div className="pd-panel-head"><h3>Live corridors</h3><span>loading</span></div>
        <div className="pd-empty">Loading live corridors…</div>
      </div>
    );
  }

  const payouts = countries
    .filter((c) => c.offrampStatus !== "unsupported")
    .sort((a, b) => Number(b.offrampActive) - Number(a.offrampActive) || a.country.localeCompare(b.country));
  const collections = countries
    .filter((c) => c.onrampStatus !== "unsupported")
    .sort((a, b) => Number(b.onrampActive) - Number(a.onrampActive) || a.country.localeCompare(b.country));

  return (
    <div className="pd-panel pd-cor" style={{ marginTop: 16 }}>
      <div className="pd-cor-top">
        <h3>Live corridors</h3>
        <p>Refer anyone in these countries. Rates are all in, every fee included, and updated live.</p>
      </div>

      <div className="pd-cor-group">
        <div className="pd-cor-gtitle">Cash out <span>send money to local accounts</span></div>
        <div className="pd-crows">
          <div className="pd-crow pd-crow--head">
            <div className="pd-crow-country">Country</div>
            <div className="pd-crow-rails">Pays to</div>
            <div className="pd-crow-rate">Per 1 USDC</div>
            <div className="pd-crow-max">Up to</div>
            <div className="pd-crow-status">Status</div>
          </div>
          {payouts.map((c) => {
            const rt = rates[c.currency];
            const max = c.limits?.max ?? rt?.offrampMax;
            return (
              <CorRow
                key={c.currency}
                country={c.country}
                cur={c.currency}
                rails={fullRails(c.rails) || "Bank"}
                rate={rt ? rate2(rt.offramp) : ""}
                max={c.offrampActive && max != null ? grp(max) : ""}
                live={c.offrampActive}
              />
            );
          })}
        </div>
      </div>

      <div className="pd-cor-group">
        <div className="pd-cor-gtitle">Cash in <span>collect local money</span></div>
        <div className="pd-crows">
          <div className="pd-crow pd-crow--head">
            <div className="pd-crow-country">Country</div>
            <div className="pd-crow-rails">Collect via</div>
            <div className="pd-crow-rate">Per 1 USDC</div>
            <div className="pd-crow-max">Up to</div>
            <div className="pd-crow-status">Status</div>
          </div>
          {collections.map((c) => {
            const rt = rates[c.currency];
            const max = c.onrampLimits?.max ?? rt?.onrampMax;
            return (
              <CorRow
                key={c.currency}
                country={c.country}
                cur={c.currency}
                rails={mobileRails(c.rails)}
                rate={c.onrampActive && rt ? rate2(rt.onramp) : ""}
                max={c.onrampActive && max != null ? grp(max) : ""}
                live={c.onrampActive}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Withdraw({ preview, token, max, address, onClose }: { preview: boolean; token: string; max: number; address: string; onClose: () => void; }) {
  const [amount, setAmount] = useState(String(max.toFixed(2)));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const submit = async () => {
    const n = Number(amount);
    if (!(n > 0) || n > max) { setMsg("Enter an amount up to your withdrawable balance."); return; }
    if (preview) { setMsg("Preview mode: withdrawals are disabled here."); return; }
    setBusy(true); setMsg(null);
    try {
      await api("/withdrawals", token, { method: "POST", body: JSON.stringify({ amountUsdc: n }) });
      setMsg("Requested. It'll arrive in your Rift wallet shortly.");
    } catch (e: any) {
      setMsg(e?.message === "501" ? "Withdrawals open soon. Your balance keeps accruing." : "Couldn't submit. Try again.");
    } finally { setBusy(false); }
  };

  return (
    <div className="pd-modal-bg" onClick={onClose}>
      <div className="pd-modal" onClick={(e) => e.stopPropagation()}>
        <h3>Withdraw to your Rift wallet</h3>
        <p>Goes to your Rift address <strong>{shortAddr(address)}</strong> as USDC. Available: {usd(max)}.</p>
        <label>Amount (USDC)</label>
        <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
        {msg && <div className="pd-note" style={{ marginBottom: 14 }}>{msg}</div>}
        <div style={{ display: "flex", gap: 10 }}>
          <button className="pd-btn pd-btn--primary pd-btn--block" disabled={busy} onClick={submit}>
            {busy ? "Requesting…" : "Request withdrawal"}
          </button>
          <button className="pd-btn pd-btn--ghost" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
