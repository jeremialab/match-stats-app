import React, { useState, useEffect, useMemo, useRef } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

const STORAGE_KEY = "stats-handball-live-v1";

const DEFAULT_PLAYERS = [];

let counter = 1000;
function uid() {
  counter += 1;
  return "id" + counter;
}

function loadSaved() {
  try {
    const raw = globalThis.localStorage && globalThis.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && Array.isArray(s.players)) {
        const ids = new Set(s.players.map((p) => p.id));
        for (const d of DEFAULT_PLAYERS) {
          if (!ids.has(d.id)) s.players.push(d);
        }
      }
      return s;
    }
  } catch (e) {
    /* stockage indisponible : fonctionnement en mémoire */
  }
  return null;
}

export default function App() {
  const saved = useMemo(loadSaved, []);
  const [opponent, setOpponent] = useState((saved && saved.opponent) || "");
  const [teamName, setTeamName] = useState((saved && saved.teamName) || "");
  const [players, setPlayers] = useState((saved && saved.players) || DEFAULT_PLAYERS);
  const [events, setEvents] = useState((saved && saved.events) || []);
  const [keepers, setKeepers] = useState((saved && saved.keepers) || { 1: "", 2: "", 3: "" });
  const [period, setPeriod] = useState((saved && saved.period) || 1);
  const [newName, setNewName] = useState("");
  const [newNumber, setNewNumber] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editName, setEditName] = useState("");
  const [editNumber, setEditNumber] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [listBox, setListBox] = useState("");
  const summaryRef = useRef(null);

  function selectAllSummary() {
    try {
      if (summaryRef.current) {
        summaryRef.current.focus();
        summaryRef.current.select();
        summaryRef.current.setSelectionRange(0, summaryRef.current.value.length);
      }
    } catch (e) {
      /* sélection indisponible */
    }
  }

  useEffect(() => {
    try {
      globalThis.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ teamName, opponent, players, events, keepers, period })
      );
    } catch (e) {
      /* stockage indisponible */
    }
  }, [teamName, opponent, players, events, keepers, period]);

  const goalEvents = events.filter((e) => e.kind === "goal");
  const concededEvents = events.filter((e) => e.kind === "conceded");

  const statsByPlayer = useMemo(() => {
    const m = {};
    for (const p of players) m[p.id] = { goals: 0, penalties: 0 };
    for (const e of goalEvents) {
      if (!m[e.playerId]) m[e.playerId] = { goals: 0, penalties: 0 };
      m[e.playerId].goals += 1;
      if (e.penalty) m[e.playerId].penalties += 1;
    }
    return m;
  }, [players, events]);

  const periodGoals = (n) => goalEvents.filter((e) => e.period === n).length;
  const periodConceded = (n) => concededEvents.filter((e) => e.period === n).length;

  const scorerList = players
    .map((p) => ({ player: p, ...statsByPlayer[p.id] }))
    .filter((s) => s.goals > 0)
    .sort(
      (a, b) =>
        b.goals - a.goals ||
        b.penalties - a.penalties ||
        a.player.name.localeCompare(b.player.name, "fr")
    );

  const chartData = scorerList.map((s) => ({
    name: s.player.number ? `${s.player.name} (${s.player.number})` : s.player.name,
    buts: s.goals,
  }));

  function addGoal(playerId, penalty) {
    setEvents((prev) => [
      ...prev,
      { id: uid(), kind: "goal", playerId, penalty: !!penalty, period },
    ]);
  }

  function addConceded() {
    setEvents((prev) => [...prev, { id: uid(), kind: "conceded", period }]);
  }

  function undoLast() {
    setEvents((prev) => prev.slice(0, -1));
  }

  function removeLastGoalOf(playerId) {
    setEvents((prev) => {
      for (let i = prev.length - 1; i >= 0; i -= 1) {
        if (prev[i].kind === "goal" && prev[i].playerId === playerId) {
          return [...prev.slice(0, i), ...prev.slice(i + 1)];
        }
      }
      return prev;
    });
  }

  function removeLastConcededIn(p) {
    setEvents((prev) => {
      for (let i = prev.length - 1; i >= 0; i -= 1) {
        if (prev[i].kind === "conceded" && prev[i].period === p) {
          return [...prev.slice(0, i), ...prev.slice(i + 1)];
        }
      }
      return prev;
    });
  }

  function addPlayer() {
    if (!newName.trim()) return;
    setPlayers((prev) => [...prev, { id: uid(), name: newName.trim(), number: newNumber.trim() }]);
    setNewName("");
    setNewNumber("");
  }

  function exportRoster() {
    setListBox(
      JSON.stringify(
        {
          team: teamName,
          players: players.map(({ name, number }) => ({ name, number })),
        },
        null,
        2
      )
    );
  }

  function importRoster() {
    try {
      const parsed = JSON.parse(listBox);
      const team = parsed && typeof parsed.team === "string" ? parsed.team.trim() : "";
      const list = Array.isArray(parsed) ? parsed : parsed && parsed.players;
      if (!Array.isArray(list)) throw new Error("liste attendue");
      const cleaned = list
        .filter((p) => p && typeof p.name === "string" && p.name.trim())
        .map((p) => ({ id: uid(), name: p.name.trim(), number: String(p.number ?? "").trim() }));
      if (cleaned.length === 0) throw new Error("liste vide");
      if (team) setTeamName(team);
      setPlayers(cleaned);
      setListBox("");
    } catch (e) {
      alert(
        'Import impossible : collez un JSON du type {"team":"Mon équipe","players":[{"name":"Prénom","number":"14"}, ...]}'
      );
    }
  }

  function setKeeperFor(p, playerId) {
    setKeepers((prev) => ({ ...prev, [p]: playerId }));
  }

  function startEdit(p) {
    setEditingId(p.id);
    setEditName(p.name);
    setEditNumber(p.number || "");
  }

  function saveEdit() {
    setPlayers((prev) =>
      prev.map((p) =>
        p.id === editingId ? { ...p, name: editName.trim() || p.name, number: editNumber.trim() } : p
      )
    );
    setEditingId("");
  }

  function resetAll() {
    setEvents([]);
    setKeepers({ 1: "", 2: "", 3: "" });
    setPeriod(1);
    setConfirmReset(false);
  }

  const summary = useMemo(() => {
    const lines = [];
    lines.push(`Score : ${teamName || "Mon équipe"} ${goalEvents.length} - ${concededEvents.length} ${opponent || "adversaire"}`);
    lines.push(
      `Tiers-temps : T1 ${periodGoals(1)}-${periodConceded(1)}, T2 ${periodGoals(2)}-${periodConceded(2)}, T3 ${periodGoals(3)}-${periodConceded(3)}`
    );
    if (scorerList.length > 0) {
      lines.push(
        "Buteur(euse)s : " +
          scorerList
            .map(
              (s) =>
                `${s.player.name}${s.player.number ? " (" + s.player.number + ")" : ""} ${s.goals}${
                  s.penalties > 0 ? ` dont ${s.penalties} sur pénalty` : ""
                }`
            )
            .join(", ")
      );
    }
    lines.push(
      "Gardien(ne)s (buts concédés) : " +
        [1, 2, 3]
          .map((p) => {
            const kp = players.find((pl) => pl.id === keepers[p]);
            const c = periodConceded(p);
            const label = kp ? kp.name : "gardien(ne) à définir";
            return `${label} : ${c} but${c > 1 ? "s" : ""} concédé${c > 1 ? "s" : ""} (T${p})`;
          })
          .join(" ; ")
    );
    return lines.join("\n");
  }, [players, events, keepers, opponent, teamName, scorerList, goalEvents.length, concededEvents.length]);

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      setCopied(false);
    }
  }

  const btn =
    "select-none rounded-lg font-semibold transition-colors active:scale-95 cursor-pointer";

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="mx-auto max-w-2xl px-4 py-5 space-y-4">
        <header className="rounded-xl bg-slate-900 text-white px-4 py-4 shadow">
          <div className="grid grid-cols-3 gap-2 items-center">
            <input
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="Mon équipe"
              className="w-full rounded-md bg-slate-700 px-1 py-1.5 text-center text-sm font-semibold text-slate-300 outline-none focus:ring-2 focus:ring-amber-400"
            />
            <div className="flex items-baseline justify-center gap-1.5">
              <span className="text-4xl font-extrabold tabular-nums">{goalEvents.length}</span>
              <span className="text-2xl text-slate-400">-</span>
              <span className="text-4xl font-extrabold tabular-nums text-amber-300">
                {concededEvents.length}
              </span>
            </div>
            <input
              value={opponent}
              onChange={(e) => setOpponent(e.target.value)}
              placeholder="Adversaire"
              className="w-full rounded-md bg-slate-700 text-white text-sm text-center px-1 py-1.5 outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[1, 2, 3].map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`${btn} w-full py-2 text-sm ${
                  period === p ? "bg-amber-400 text-slate-900" : "bg-slate-700 text-slate-200"
                }`}
              >
                T{p} : {periodGoals(p)}-{periodConceded(p)}
              </button>
            ))}
          </div>
        </header>

        <section className="rounded-xl bg-white shadow px-4 py-4">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
            Gardien(ne) du tiers-temps {period}
          </h2>
          <div className="mt-2 flex flex-col gap-2">
            <select
              value={keepers[period] || ""}
              onChange={(e) => setKeeperFor(period, e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-white"
            >
              <option value="">Sélectionner le gardien(ne)</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.number ? ` (${p.number})` : ""}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                onClick={addConceded}
                className={`${btn} flex-[2] bg-red-600 hover:bg-red-700 text-white py-3 px-5 text-lg`}
              >
                +1 but concédé
              </button>
              <button
                onClick={() => removeLastConcededIn(period)}
                className={`${btn} flex-1 bg-slate-200 hover:bg-slate-300 text-slate-700 py-3 px-4 text-base`}
              >
                -1
              </button>
            </div>
          </div>
        </section>

        <section className="rounded-xl bg-white shadow px-4 py-4">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
            Buteur(euse)s : touchez pour créditer un but
          </h2>
          <div className="mt-2 space-y-2">
            {players.map((p) => {
              const s = statsByPlayer[p.id] || { goals: 0, penalties: 0 };
              const isKeeper = keepers[period] === p.id;
              return (
                <div
                  key={p.id}
                  className={`rounded-lg border px-3 py-2.5 ${
                    isKeeper ? "border-red-300 bg-red-50" : "border-slate-200"
                  }`}
                >
                  {editingId === p.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                      />
                      <input
                        value={editNumber}
                        onChange={(e) => setEditNumber(e.target.value)}
                        placeholder="N°"
                        className="w-16 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                      />
                      <button
                        onClick={saveEdit}
                        className={`${btn} bg-slate-900 text-white px-3 py-1.5 text-sm`}
                      >
                        OK
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => startEdit(p)}
                        className="flex-1 text-left min-w-0"
                      >
                        <span className="font-semibold">{p.name}</span>
                        {p.number ? (
                          <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-xs font-bold text-slate-700">
                            {p.number}
                          </span>
                        ) : null}
                        {isKeeper ? (
                          <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-xs font-bold text-red-700">
                            gardien(ne) T{period}
                          </span>
                        ) : null}
                      </button>
                      <div className="text-right min-w-14">
                        <span className="text-2xl font-extrabold tabular-nums">{s.goals}</span>
                        {s.penalties > 0 ? (
                          <span className="block text-xs text-slate-500">
                            dont {s.penalties} pénalty
                          </span>
                        ) : null}
                      </div>
                      <button
                        onClick={() => addGoal(p.id, false)}
                        className={`${btn} bg-green-600 hover:bg-green-700 text-white py-3 px-5 text-lg`}
                      >
                        +1 but
                      </button>
                      <button
                        onClick={() => addGoal(p.id, true)}
                        className={`${btn} bg-emerald-800 hover:bg-emerald-900 text-white py-3 px-3 text-sm`}
                        title="But sur pénalty"
                      >
                        Pén.
                      </button>
                      <button
                        onClick={() => removeLastGoalOf(p.id)}
                        className={`${btn} bg-slate-200 hover:bg-slate-300 text-slate-700 py-3 px-3 text-base`}
                      >
                        -1
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Prénom joueur(euse)"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            />
            <input
              value={newNumber}
              onChange={(e) => setNewNumber(e.target.value)}
              placeholder="N°"
              className="w-20 rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            />
            <button
              onClick={addPlayer}
              className={`${btn} bg-slate-900 hover:bg-black text-white py-2.5 px-5 text-sm`}
            >
              Ajouter
            </button>
          </div>
          <details className="mt-3">
            <summary className="cursor-pointer select-none text-xs text-slate-500">
              Importer / exporter la configuration (équipe + joueur(euse)s, JSON)
            </summary>
            <textarea
              value={listBox}
              onChange={(e) => setListBox(e.target.value)}
              rows={6}
              placeholder='{"team":"Mon équipe","players":[{"name":"Prénom","number":"14"}]}'
              className="mt-2 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs"
            />
            <div className="mt-2 flex gap-2">
              <button
                onClick={importRoster}
                className={`${btn} flex-1 bg-slate-900 text-white py-2 text-xs hover:bg-black`}
              >
                Remplacer la configuration par ce JSON
              </button>
              <button
                onClick={exportRoster}
                className={`${btn} flex-1 bg-slate-200 text-slate-700 py-2 text-xs hover:bg-slate-300`}
              >
                Exporter la configuration actuelle
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Sert à transférer équipe + joueur(euse)s d'un appareil à l'autre. Ce JSON contient des
              données personnelles : il reste sur cet appareil uniquement, ne le publiez pas.
            </p>
          </details>
        </section>

        <section className="rounded-xl bg-white shadow px-4 py-4">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Actions</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              onClick={undoLast}
              disabled={events.length === 0}
              className={`${btn} bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white py-2.5 px-4 text-sm`}
            >
              Annuler la dernière action
            </button>
            {confirmReset ? (
              <button
                onClick={resetAll}
                className={`${btn} bg-red-700 hover:bg-red-800 text-white py-2.5 px-4 text-sm`}
              >
                Confirmer la remise à zéro
              </button>
            ) : (
              <button
                onClick={() => setConfirmReset(true)}
                className={`${btn} bg-slate-200 hover:bg-slate-300 text-slate-700 py-2.5 px-4 text-sm`}
              >
                Nouveau match (remise à zéro)
              </button>
            )}
          </div>
          {confirmReset ? (
            <p className="mt-2 text-xs text-red-700">
              Attention : cette action efface tous les événements et gardien(ne)s du match en cours.
            </p>
          ) : null}
        </section>

        <section className="rounded-xl bg-white shadow px-4 py-4">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
            Récapitulatif du match
          </h2>
          {chartData.length > 0 ? (
            <div
              className="mt-3"
              style={{ height: Math.max(140, chartData.length * 30 + 24) }}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 8, left: 4, bottom: 0 }}
                >
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{ fontSize: 11 }}
                    width={100}
                  />
                  <Tooltip />
                  <Bar dataKey="buts" fill="#16a34a" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : null}
          <div className="mt-3 space-y-1.5">
            {scorerList.length === 0 ? (
              <p className="text-sm text-slate-500">Aucun but enregistré pour le moment.</p>
            ) : (
              scorerList.map((s) => (
                <div key={s.player.id} className="flex items-center justify-between text-sm">
                  <span className="font-medium">
                    {s.player.name}
                    {s.player.number ? ` (${s.player.number})` : ""}
                  </span>
                  <span className="tabular-nums">
                    {s.goals} but{s.goals > 1 ? "s" : ""}
                    {s.penalties > 0 ? ` dont ${s.penalties} sur pénalty` : ""}
                  </span>
                </div>
              ))
            )}
            <div className="border-t border-slate-200 pt-1.5 mt-1.5 space-y-1.5">
              {[1, 2, 3].map((p) => {
                const kp = players.find((pl) => pl.id === keepers[p]);
                const c = periodConceded(p);
                return (
                  <div key={p} className="flex items-center justify-between text-sm">
                    <span className="font-medium">
                      {kp ? kp.name : "Gardien(ne) à définir"} (T{p})
                    </span>
                    <span className="tabular-nums text-red-700">
                      {c} but{c > 1 ? "s" : ""} concédé{c > 1 ? "s" : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          <textarea
            ref={summaryRef}
            readOnly
            value={summary}
            rows={5}
            onFocus={selectAllSummary}
            className="mt-3 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono"
          />
          <div className="mt-2 flex gap-2">
            <button
              onClick={selectAllSummary}
              className={`${btn} flex-1 bg-slate-900 hover:bg-black text-white py-2.5 text-sm`}
            >
              Tout sélectionner (puis copier)
            </button>
            <button
              onClick={copySummary}
              className={`${btn} flex-1 bg-slate-200 hover:bg-slate-300 text-slate-700 py-2.5 text-sm`}
            >
              {copied ? "Récapitulatif copié" : "Copier directement"}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
