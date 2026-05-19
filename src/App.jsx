import { useState, useEffect } from "react";

const INITIAL_INCOME = 2250;

const INITIAL_FIXED = [
  { id: "mortgage", label: "Mortgage",         icon: "🏠", color: "#e05a4e", raw: 2000, freq: "monthly",     isMortgage: true },
  { id: "bodycorp", label: "Body Corp",         icon: "🏢", color: "#e07a4e", raw: 850,  freq: "quarterly" },
  { id: "carpark",  label: "Carpark",           icon: "🚗", color: "#e09a4e", raw: 200,  freq: "monthly" },
  { id: "health",   label: "Health Insurance",  icon: "💊", color: "#e0b44e", raw: 65,   freq: "fortnightly" },
  { id: "phone",    label: "Phone",             icon: "📱", color: "#c8b84e", raw: 99,   freq: "monthly" },
  { id: "council",  label: "Council Rates",     icon: "🏛️", color: "#a8b84e", raw: 830,  freq: "annual" },
  { id: "spotify",  label: "Spotify",           icon: "🎵", color: "#88b84e", raw: 23,   freq: "monthly" },
  { id: "donation", label: "Donation",          icon: "💚", color: "#4eb88e", raw: 40,   freq: "monthly" },
];

const FREQ_LABELS      = { fortnightly: "/fn", monthly: "/mo", quarterly: "/qtr", annual: "/yr" };
const FREQ_MULTIPLIER  = { fortnightly: 1, monthly: 12 / 26, quarterly: 4 / 26, annual: 1 / 26 };
const FREQ_OPTIONS     = ["fortnightly", "monthly", "quarterly", "annual"];
const DEFAULT_SPLITS   = { groceries: 55, savings: 25, investing: 20 };
const DEFAULT_SPENT    = { groceries: 0, savings: 0, investing: 0 };

const toFn = (raw, freq) => raw * FREQ_MULTIPLIER[freq];

// ── localStorage helpers ──────────────────────────────────────────────────────
const LS = {
  get: (key, fallback) => {
    try { const v = localStorage.getItem(key); return v !== null ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  },
  set: (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  },
};

// ── Donut chart ───────────────────────────────────────────────────────────────
function donut(cx, cy, r, start, end, color, stroke) {
  const toRad = (d) => ((d - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(toRad(start)), y1 = cy + r * Math.sin(toRad(start));
  const x2 = cx + r * Math.cos(toRad(end)),   y2 = cy + r * Math.sin(toRad(end));
  return <path d={`M ${x1} ${y1} A ${r} ${r} 0 ${end - start > 180 ? 1 : 0} 1 ${x2} ${y2}`}
    fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" />;
}

function DonutChart({ segments, size = 160, stroke = 24 }) {
  const cx = size / 2, cy = size / 2, r = (size - stroke) / 2;
  let angle = 0;
  return (
    <svg width={size} height={size} style={{ filter: "drop-shadow(0 4px 24px rgba(0,0,0,0.2))" }}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#1a1a2e" strokeWidth={stroke} />
      {segments.map((seg, i) => {
        const deg = (seg.value / 100) * 360;
        const arc = donut(cx, cy, r, angle, angle + Math.max(deg - 1.5, 0), seg.color, stroke);
        angle += deg;
        return <g key={i}>{arc}</g>;
      })}
    </svg>
  );
}

// ── Inline editable number ────────────────────────────────────────────────────
function EditableField({ value, onChange, prefix = "$", style = {} }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const start = () => { setDraft(String(value)); setEditing(true); };
  const commit = () => { const n = parseFloat(draft); if (!isNaN(n) && n >= 0) onChange(n); setEditing(false); };
  if (editing) return (
    <input autoFocus type="number" value={draft}
      onChange={e => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={e => { if (e.key === "Enter") commit(); if (e.key === "Escape") setEditing(false); }}
      style={{ background: "#080812", border: "1px solid #4e9ee0", borderRadius: 6, color: "#fff", fontFamily: "inherit", fontSize: "inherit", padding: "2px 6px", width: 90, outline: "none", ...style }}
    />
  );
  return (
    <span onClick={start} title="Click to edit"
      style={{ cursor: "pointer", borderBottom: "1px dashed #333", paddingBottom: 1, ...style }}>
      {prefix}{typeof value === "number" ? value.toLocaleString() : value}
    </span>
  );
}

// ── Main app ──────────────────────────────────────────────────────────────────
export default function BudgetTracker() {
  // All persisted state initialised from localStorage, falling back to defaults
  const [income,      setIncomeRaw]      = useState(() => LS.get("mb_income",      INITIAL_INCOME));
  const [fixedItems,  setFixedItemsRaw]  = useState(() => LS.get("mb_fixed",       INITIAL_FIXED));
  const [splits,      setSplitsRaw]      = useState(() => LS.get("mb_splits",      DEFAULT_SPLITS));
  const [spent,       setSpentRaw]       = useState(() => LS.get("mb_spent",       DEFAULT_SPENT));
  const [entries,     setEntriesRaw]     = useState(() => LS.get("mb_entries",     []));
  const [partnerBack, setPartnerBackRaw] = useState(() => LS.get("mb_partner",     false));

  // Non-persisted UI state
  const [activeTab,  setActiveTab]  = useState("overview");
  const [entryVal,   setEntryVal]   = useState("");
  const [entryType,  setEntryType]  = useState("groceries");

  // Wrapped setters that also persist to localStorage
  const setIncome      = v => { setIncomeRaw(v);      LS.set("mb_income",  v); };
  const setFixedItems  = v => { setFixedItemsRaw(v);  LS.set("mb_fixed",   v); };
  const setSplits      = v => { setSplitsRaw(v);      LS.set("mb_splits",  v); };
  const setSpent       = fn => setSpentRaw(prev => { const next = fn(prev); LS.set("mb_spent",   next); return next; });
  const setEntries     = fn => setEntriesRaw(prev => { const next = typeof fn === "function" ? fn(prev) : fn; LS.set("mb_entries", next); return next; });
  const setPartnerBack = v => { setPartnerBackRaw(v); LS.set("mb_partner", v); };

  const updateItem = (id, patch) =>
    setFixedItems(fixedItems.map(it => it.id === id ? { ...it, ...patch } : it));

  // ── Derived values ──────────────────────────────────────────────────────────
  const mortgageItem            = fixedItems.find(e => e.isMortgage);
  const mortgageMonthly         = mortgageItem.freq === "monthly" ? mortgageItem.raw : toFn(mortgageItem.raw, mortgageItem.freq) * 26 / 12;
  const effectiveMortgageMonthly = partnerBack ? mortgageMonthly / 2 : mortgageMonthly;
  const mortgageFn              = (effectiveMortgageMonthly * 12) / 26;
  const soloMortgageFn          = (mortgageMonthly * 12) / 26;
  const freedUpByPartner        = soloMortgageFn - mortgageFn;

  const totalFixed = fixedItems.reduce((s, e) => s + (e.isMortgage ? mortgageFn : toFn(e.raw, e.freq)), 0);
  const remaining  = income - totalFixed;

  const budgets = {
    groceries: remaining * (splits.groceries / 100),
    savings:   remaining * (splits.savings   / 100),
    investing: remaining * (splits.investing  / 100),
  };

  const pctIncome = {
    fixed:     (totalFixed        / income) * 100,
    groceries: (budgets.groceries / income) * 100,
    savings:   (budgets.savings   / income) * 100,
    investing: (budgets.investing / income) * 100,
  };

  const addEntry = () => {
    const v = parseFloat(entryVal);
    if (!v || v <= 0) return;
    setSpent(p => ({ ...p, [entryType]: p[entryType] + v }));
    setEntries(p => [{ type: entryType, amount: v, date: new Date().toLocaleDateString() }, ...p]);
    setEntryVal("");
  };

  const handleSplit = (key, val) => {
    const num    = Math.max(0, Math.min(90, parseInt(val) || 0));
    const others = Object.keys(splits).filter(k => k !== key);
    const rem    = 100 - num;
    const each   = Math.floor(rem / 2);
    setSplits({ ...splits, [key]: num, [others[0]]: each, [others[1]]: rem - each });
  };

  const resetFortnight = () => {
    setSpent(() => DEFAULT_SPENT);
    setEntries(() => []);
  };

  const resetAll = () => {
    if (!window.confirm("Reset everything to defaults?")) return;
    ["mb_income","mb_fixed","mb_splits","mb_spent","mb_entries","mb_partner"].forEach(k => localStorage.removeItem(k));
    setIncomeRaw(INITIAL_INCOME);
    setFixedItemsRaw(INITIAL_FIXED);
    setSplitsRaw(DEFAULT_SPLITS);
    setSpentRaw(DEFAULT_SPENT);
    setEntriesRaw([]);
    setPartnerBackRaw(false);
  };

  const donutSegments = [
    { value: Math.max(pctIncome.fixed,     0), color: "#e05a4e" },
    { value: Math.max(pctIncome.groceries, 0), color: "#4e9ee0" },
    { value: Math.max(pctIncome.savings,   0), color: "#4ee09a" },
    { value: Math.max(pctIncome.investing, 0), color: "#a04ee0" },
  ];

  const categoryMeta = {
    groceries: { label: "Food & Lifestyle", color: "#4e9ee0", icon: "🛒" },
    savings:   { label: "Savings",          color: "#4ee09a", icon: "🏦" },
    investing: { label: "Investing",        color: "#a04ee0", icon: "📈" },
  };

  const inputStyle = {
    background: "#080812", border: "1px solid #1e1e38", borderRadius: 7,
    color: "#fff", fontFamily: "inherit", fontSize: 13, padding: "8px 10px", outline: "none", width: "100%",
  };

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0d0d1a 0%, #111128 60%, #0d1a1a 100%)", fontFamily: "'DM Mono','Fira Mono',monospace", color: "#e8e8f0" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Syne:wght@700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: #0d0d1a; } ::-webkit-scrollbar-thumb { background: #333360; border-radius: 2px; }
        .tab-btn { background: none; border: none; cursor: pointer; padding: 10px 14px; font-family: 'DM Mono',monospace; font-size: 11px; letter-spacing: 0.08em; border-bottom: 2px solid transparent; transition: all 0.2s; }
        .tab-btn.active { color: #fff; border-bottom-color: #4e9ee0; }
        .tab-btn:not(.active) { color: #555; }
        .glass { background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07); border-radius: 14px; }
        .warn { color: #e05a4e; } .good { color: #4ee09a; }
        input[type=range] { -webkit-appearance: none; width: 100%; height: 3px; border-radius: 2px; outline: none; cursor: pointer; border: none; }
        input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; border-radius: 50%; cursor: pointer; background: #4e9ee0; }
        @keyframes fadeUp { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:translateY(0); } }
        .fade-up { animation: fadeUp 0.35s ease forwards; }
        .toggle-track { width: 44px; height: 24px; border-radius: 12px; cursor: pointer; position: relative; transition: background 0.3s; flex-shrink: 0; }
        .toggle-thumb { width: 18px; height: 18px; border-radius: 50%; background: #fff; position: absolute; top: 3px; transition: left 0.3s; }
        select { background: #080812; border: 1px solid #1e1e38; border-radius: 6px; color: #aaa; font-family: inherit; font-size: 11px; padding: 3px 6px; outline: none; cursor: pointer; }
        .edit-hint { font-size: 10px; color: #333; margin-top: 3px; }
        .reset-btn { background: none; border: 1px solid #1e1e38; border-radius: 8px; padding: 7px 14px; color: #444; font-family: inherit; font-size: 11px; cursor: pointer; transition: all 0.2s; }
        .reset-btn:hover { border-color: #e05a4e; color: #e05a4e; }
      `}</style>

      {/* ── Header ── */}
      <div style={{ padding: "28px 22px 0", maxWidth: 520, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 2 }}>
          <div>
            <span style={{ fontFamily: "'Syne',sans-serif", fontSize: 22, fontWeight: 800, color: "#fff" }}>BUDGET</span>
            <span style={{ fontFamily: "'Syne',sans-serif", fontSize: 22, fontWeight: 800, color: "#4e9ee0" }}>.TRACKER</span>
            <span style={{ fontSize: 10, color: "#333", marginLeft: 8, verticalAlign: "middle" }}>v4</span>
          </div>
          <button className="reset-btn" onClick={resetAll} style={{ marginTop: 4 }}>Reset all</button>
        </div>
        <div style={{ fontSize: 11, color: "#444", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 20 }}>Fortnightly · After Tax · 💾 Auto-saved</div>

        {/* Editable income */}
        <div style={{ marginBottom: 18 }}>
          <div style={{ fontSize: 11, color: "#444", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 4 }}>Income (after tax)</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
            <span style={{ fontFamily: "'Syne',sans-serif", fontSize: 34, fontWeight: 800, color: "#fff", letterSpacing: "-0.03em" }}>
              $<EditableField value={income} onChange={setIncome} prefix="" style={{ fontSize: 30, fontFamily: "'Syne',sans-serif", fontWeight: 800, color: "#fff" }} />
            </span>
            <span style={{ fontSize: 14, color: "#444" }}>/fn</span>
          </div>
          <div className="edit-hint">✏️ tap the number to edit</div>
        </div>

        {/* Partner toggle */}
        <div className="glass" style={{ padding: "12px 14px", marginBottom: 10, borderColor: partnerBack ? "rgba(78,224,154,0.3)" : "rgba(255,255,255,0.06)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, transition: "border-color 0.3s" }}>
          <div>
            <div style={{ fontSize: 12, color: partnerBack ? "#4ee09a" : "#888", transition: "color 0.3s" }}>👫 Partner back & working</div>
            <div style={{ fontSize: 10, color: "#444", marginTop: 3 }}>
              {partnerBack ? `Mortgage halved → $${effectiveMortgageMonthly.toFixed(0)}/mo · Frees up $${freedUpByPartner.toFixed(0)}/fn` : "Solo mode — gap year (next 6–8 months)"}
            </div>
          </div>
          <div className="toggle-track" style={{ background: partnerBack ? "#4ee09a" : "#2a2a4a" }} onClick={() => setPartnerBack(!partnerBack)}>
            <div className="toggle-thumb" style={{ left: partnerBack ? 23 : 3 }} />
          </div>
        </div>

        {pctIncome.fixed > 55 && (
          <div className="glass fade-up" style={{ padding: "10px 14px", marginBottom: 10, borderColor: "rgba(224,90,78,0.3)", display: "flex", gap: 8, alignItems: "center" }}>
            <span>⚠️</span>
            <span style={{ fontSize: 11, color: "#e09a4e" }}>Fixed costs are <strong>{pctIncome.fixed.toFixed(1)}%</strong> of income — above the 50% guideline.</span>
          </div>
        )}
        {remaining < 0 && (
          <div className="glass fade-up" style={{ padding: "10px 14px", marginBottom: 10, borderColor: "rgba(224,90,78,0.5)", display: "flex", gap: 8, alignItems: "center" }}>
            <span>🚨</span>
            <span style={{ fontSize: 11, color: "#e05a4e" }}>Fixed costs exceed income by <strong>${Math.abs(remaining).toFixed(0)}/fn</strong>.</span>
          </div>
        )}
      </div>

      {/* ── Tabs ── */}
      <div style={{ maxWidth: 520, margin: "0 auto", borderBottom: "1px solid #1a1a2e", display: "flex", paddingLeft: 8 }}>
        {["overview", "expenses", "adjust", "track"].map(t => (
          <button key={t} className={`tab-btn ${activeTab === t ? "active" : ""}`} onClick={() => setActiveTab(t)}>
            {t.toUpperCase()}
          </button>
        ))}
      </div>

      <div style={{ maxWidth: 520, margin: "0 auto", padding: "20px 22px 48px" }}>

        {/* ── OVERVIEW ── */}
        {activeTab === "overview" && (
          <div className="fade-up">
            <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 24 }}>
              <DonutChart segments={donutSegments} />
              <div style={{ flex: 1 }}>
                {[
                  { label: "Fixed",       value: totalFixed,        pct: pctIncome.fixed,     color: "#e05a4e" },
                  { label: "Food & Life", value: budgets.groceries, pct: pctIncome.groceries, color: "#4e9ee0" },
                  { label: "Savings",     value: budgets.savings,   pct: pctIncome.savings,   color: "#4ee09a" },
                  { label: "Investing",   value: budgets.investing, pct: pctIncome.investing, color: "#a04ee0" },
                ].map(s => (
                  <div key={s.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 9 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                      <div style={{ width: 7, height: 7, borderRadius: "50%", background: s.color, flexShrink: 0 }} />
                      <span style={{ fontSize: 11, color: "#888" }}>{s.label}</span>
                    </div>
                    <div>
                      <span style={{ fontSize: 13, color: "#fff" }}>${s.value.toFixed(0)}</span>
                      <span style={{ fontSize: 10, color: "#444", marginLeft: 5 }}>{s.pct.toFixed(1)}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ fontSize: 11, color: "#444", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 10 }}>
              Fixed — ${totalFixed.toFixed(2)}/fn
            </div>
            {fixedItems.map(e => {
              const amt  = e.isMortgage ? mortgageFn : toFn(e.raw, e.freq);
              const pct  = (amt / income) * 100;
              const note = e.isMortgage ? (partnerBack ? `Shared — $${effectiveMortgageMonthly.toFixed(0)}/mo each` : `Solo — $${mortgageMonthly.toFixed(0)}/mo`) : null;
              return (
                <div key={e.id} className="glass" style={{ padding: "10px 13px", marginBottom: 7, display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 15 }}>{e.icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, color: "#ccc" }}>{e.label}</div>
                    {note && <div style={{ fontSize: 10, color: "#555", marginTop: 1 }}>{note}</div>}
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 13, color: "#fff" }}>${amt.toFixed(2)}<span style={{ fontSize: 10, color: "#444" }}>/fn</span></div>
                    <div style={{ fontSize: 10, color: "#444" }}>{pct.toFixed(1)}%</div>
                  </div>
                </div>
              );
            })}

            <div style={{ fontSize: 11, color: "#444", letterSpacing: "0.1em", textTransform: "uppercase", margin: "18px 0 10px" }}>
              Remaining — ${Math.max(remaining, 0).toFixed(2)}/fn
            </div>
            {Object.entries(categoryMeta).map(([key, meta]) => {
              const budget   = Math.max(budgets[key], 0);
              const spentAmt = spent[key];
              const pct      = budget > 0 ? Math.min((spentAmt / budget) * 100, 100) : 0;
              const over     = spentAmt > budget;
              return (
                <div key={key} className="glass" style={{ padding: "13px 14px", marginBottom: 9 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 7 }}>
                    <span style={{ fontSize: 12, color: "#ccc" }}>{meta.icon} {meta.label}</span>
                    <span style={{ fontSize: 13, color: over ? "#e05a4e" : "#fff" }}>
                      ${spentAmt.toFixed(0)} <span style={{ color: "#333" }}>/ ${budget.toFixed(0)}</span>
                    </span>
                  </div>
                  <div style={{ height: 4, background: "#111", borderRadius: 2, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${pct}%`, background: over ? "#e05a4e" : meta.color, borderRadius: 2, transition: "width 0.4s" }} />
                  </div>
                  <div style={{ fontSize: 10, color: "#444", marginTop: 5 }}>
                    {over ? <span className="warn">⚠ ${(spentAmt - budget).toFixed(0)} over</span> : <span>${(budget - spentAmt).toFixed(0)} remaining</span>}
                  </div>
                </div>
              );
            })}

            <div className="glass" style={{ padding: "13px 14px", marginTop: 6, borderColor: partnerBack ? "rgba(78,224,154,0.25)" : "rgba(78,224,154,0.12)" }}>
              <div style={{ fontSize: 10, color: "#4ee09a", letterSpacing: "0.08em", marginBottom: 8 }}>
                {partnerBack ? "🎉 PARTNER BACK — WHAT CHANGES" : "💡 SURVIVING THE SOLO STRETCH"}
              </div>
              <div style={{ fontSize: 11, color: "#777", lineHeight: 1.8 }}>
                {partnerBack ? <>
                  · Mortgage drops to <span style={{ color: "#fff" }}>${mortgageFn.toFixed(0)}/fn</span>, freeing <span style={{ color: "#4ee09a" }}>+${freedUpByPartner.toFixed(0)}/fn</span><br />
                  · New remaining: <span style={{ color: "#fff" }}>${remaining.toFixed(0)}/fn</span> — push investing above 20%<br />
                  · Consider keeping combined repayment at ${mortgageMonthly.toFixed(0)}/mo to pay off faster
                </> : <>
                  · Emergency fund target: <span style={{ color: "#fff" }}>${(totalFixed * 3).toFixed(0)}–${(totalFixed * 6).toFixed(0)}</span> (3–6 months fixed)<br />
                  · Edit any expense in the <span style={{ color: "#4e9ee0" }}>EXPENSES</span> tab<br />
                  · Toggle partner mode above to preview your future budget 👆
                </>}
              </div>
            </div>
          </div>
        )}

        {/* ── EXPENSES ── */}
        {activeTab === "expenses" && (
          <div className="fade-up">
            <div style={{ fontSize: 11, color: "#555", marginBottom: 18, lineHeight: 1.7 }}>
              Edit any expense. Changes are saved automatically.
            </div>

            {fixedItems.map(e => {
              const fnAmt = e.isMortgage ? mortgageFn : toFn(e.raw, e.freq);
              return (
                <div key={e.id} className="glass" style={{ padding: "13px 14px", marginBottom: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                    <span style={{ fontSize: 16 }}>{e.icon}</span>
                    <span style={{ fontSize: 13, color: "#ccc", flex: 1 }}>{e.label}</span>
                    <span style={{ fontSize: 11, color: "#4e9ee0" }}>${fnAmt.toFixed(2)}/fn</span>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 10, color: "#444", marginBottom: 4 }}>Amount</div>
                      <div style={{ position: "relative" }}>
                        <span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "#555", fontSize: 12 }}>$</span>
                        <input type="number" value={e.raw}
                          onChange={ev => updateItem(e.id, { raw: parseFloat(ev.target.value) || 0 })}
                          style={{ ...inputStyle, paddingLeft: 22 }}
                        />
                      </div>
                    </div>
                    {!e.isMortgage ? (
                      <div style={{ minWidth: 100 }}>
                        <div style={{ fontSize: 10, color: "#444", marginBottom: 4 }}>Frequency</div>
                        <select value={e.freq} onChange={ev => updateItem(e.id, { freq: ev.target.value })}
                          style={{ width: "100%", padding: "8px 6px", fontSize: 12 }}>
                          {FREQ_OPTIONS.map(f => <option key={f} value={f}>{FREQ_LABELS[f]}</option>)}
                        </select>
                      </div>
                    ) : (
                      <div style={{ minWidth: 100 }}>
                        <div style={{ fontSize: 10, color: "#444", marginBottom: 4 }}>Frequency</div>
                        <div style={{ fontSize: 12, color: "#555", padding: "8px 6px", border: "1px solid #1e1e38", borderRadius: 7 }}>/mo (fixed)</div>
                      </div>
                    )}
                  </div>
                  {e.isMortgage && (
                    <div style={{ fontSize: 10, color: "#555", marginTop: 8 }}>
                      {partnerBack
                        ? <>Partner share: <span style={{ color: "#4ee09a" }}>${effectiveMortgageMonthly.toFixed(0)}/mo</span> → <span style={{ color: "#fff" }}>${mortgageFn.toFixed(2)}/fn</span></>
                        : <>Solo: <span style={{ color: "#fff" }}>${mortgageFn.toFixed(2)}/fn</span> · Toggle partner mode to halve this</>}
                    </div>
                  )}
                </div>
              );
            })}

            <div className="glass" style={{ padding: "12px 14px", borderColor: "rgba(78,158,224,0.15)", marginTop: 4 }}>
              <div style={{ fontSize: 10, color: "#4e9ee0", letterSpacing: "0.08em", marginBottom: 6 }}>TOTAL FIXED</div>
              {[["Per fortnight", `$${totalFixed.toFixed(2)}`, pctIncome.fixed > 55 ? "#e05a4e" : "#fff"],
                ["Per year",      `$${(totalFixed * 26).toFixed(0)}`, "#aaa"],
                ["% of income",   `${pctIncome.fixed.toFixed(1)}%`,  pctIncome.fixed > 55 ? "#e05a4e" : "#4ee09a"]
              ].map(([label, val, col]) => (
                <div key={label} style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                  <span style={{ fontSize: 12, color: "#777" }}>{label}</span>
                  <span style={{ fontSize: 12, color: col }}>{val}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── ADJUST ── */}
        {activeTab === "adjust" && (
          <div className="fade-up">
            <div style={{ fontSize: 11, color: "#555", marginBottom: 18, lineHeight: 1.7 }}>
              Split your remaining <span style={{ color: "#fff" }}>${Math.max(remaining, 0).toFixed(0)}/fn</span> across categories. Saved automatically.
              {partnerBack && <span style={{ color: "#4ee09a" }}> Partner mode active.</span>}
            </div>

            {Object.entries(categoryMeta).map(([key, meta]) => (
              <div key={key} className="glass" style={{ padding: "15px", marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                  <span style={{ fontSize: 11, color: "#888" }}>{meta.icon} {meta.label}</span>
                  <span style={{ fontSize: 13, color: meta.color }}>{splits[key]}% · ${Math.max(remaining * splits[key] / 100, 0).toFixed(0)}/fn</span>
                </div>
                <input type="range" min={5} max={80} value={splits[key]}
                  onChange={e => handleSplit(key, e.target.value)}
                  style={{ background: `linear-gradient(to right, ${meta.color} ${splits[key]}%, #1e1e38 0%)` }}
                />
              </div>
            ))}

            <div className="glass" style={{ padding: "13px 14px", marginTop: 6 }}>
              <div style={{ fontSize: 10, color: "#444", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 10 }}>Annual Projection</div>
              {Object.entries(categoryMeta).map(([key, meta]) => (
                <div key={key} style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                  <span style={{ fontSize: 11, color: "#777" }}>{meta.icon} {meta.label}</span>
                  <span style={{ fontSize: 12, color: meta.color }}>${Math.max(remaining * splits[key] / 100 * 26, 0).toFixed(0)}/yr</span>
                </div>
              ))}
              <div style={{ borderTop: "1px solid #1a1a2e", marginTop: 8, paddingTop: 8, display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontSize: 11, color: "#555" }}>Total fixed (annual)</span>
                <span style={{ fontSize: 12, color: "#e05a4e" }}>${(totalFixed * 26).toFixed(0)}/yr</span>
              </div>
            </div>
          </div>
        )}

        {/* ── TRACK ── */}
        {activeTab === "track" && (
          <div className="fade-up">
            <div style={{ fontSize: 11, color: "#555", marginBottom: 16 }}>Log spending against your fortnightly budget. Entries are saved automatically.</div>

            <div className="glass" style={{ padding: "14px", marginBottom: 18 }}>
              <div style={{ display: "flex", gap: 7, marginBottom: 12, flexWrap: "wrap" }}>
                {Object.entries(categoryMeta).map(([key, meta]) => (
                  <button key={key} onClick={() => setEntryType(key)} style={{
                    background: entryType === key ? `rgba(${key === "groceries" ? "78,158,224" : key === "savings" ? "78,224,154" : "160,78,224"},0.12)` : "none",
                    border: `1px solid ${entryType === key ? meta.color : "#2a2a4a"}`,
                    borderRadius: 20, cursor: "pointer", padding: "5px 12px", fontFamily: "inherit",
                    fontSize: 11, color: entryType === key ? meta.color : "#555", transition: "all 0.2s",
                  }}>{meta.icon} {meta.label}</button>
                ))}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <input type="number" value={entryVal}
                  onChange={e => setEntryVal(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && addEntry()}
                  placeholder="Amount ($)"
                  style={{ flex: 1, ...inputStyle }}
                />
                <button onClick={addEntry} style={{ background: categoryMeta[entryType].color, border: "none", borderRadius: 8, padding: "10px 16px", color: "#000", fontFamily: "inherit", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                  ADD
                </button>
              </div>
            </div>

            {Object.entries(categoryMeta).map(([key, meta]) => {
              const budget   = Math.max(budgets[key], 0);
              const spentAmt = spent[key];
              const pct      = budget > 0 ? Math.min((spentAmt / budget) * 100, 100) : 0;
              const over     = spentAmt > budget;
              return (
                <div key={key} className="glass" style={{ padding: "13px 14px", marginBottom: 9 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <span style={{ fontSize: 12, color: "#ccc" }}>{meta.icon} {meta.label}</span>
                    <span style={{ fontSize: 12, color: over ? "#e05a4e" : meta.color }}>
                      ${spentAmt.toFixed(2)} <span style={{ color: "#333" }}>/ ${budget.toFixed(2)}</span>
                    </span>
                  </div>
                  <div style={{ height: 5, background: "#111", borderRadius: 3, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${pct}%`, background: over ? "#e05a4e" : meta.color, borderRadius: 3, transition: "width 0.3s" }} />
                  </div>
                  <div style={{ fontSize: 10, color: "#444", marginTop: 5 }}>
                    {over ? <span className="warn">Over by ${(spentAmt - budget).toFixed(2)}</span>
                      : <span className="good">${(budget - spentAmt).toFixed(2)} left</span>}
                  </div>
                </div>
              );
            })}

            {entries.length > 0 ? (
              <div style={{ marginTop: 16 }}>
                <div style={{ fontSize: 10, color: "#444", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 10 }}>Recent Entries</div>
                {entries.slice(0, 10).map((e, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #111", fontSize: 12 }}>
                    <span style={{ color: categoryMeta[e.type].color }}>{categoryMeta[e.type].icon} {categoryMeta[e.type].label}</span>
                    <span style={{ color: "#888" }}>${e.amount.toFixed(2)}</span>
                  </div>
                ))}
                <button className="reset-btn" onClick={resetFortnight} style={{ marginTop: 14 }}>
                  Reset Fortnight
                </button>
              </div>
            ) : (
              <div style={{ textAlign: "center", padding: "28px 0", color: "#2a2a4a", fontSize: 12 }}>
                No entries yet — log your first spend above.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
