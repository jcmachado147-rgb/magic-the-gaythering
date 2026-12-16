import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { Trophy, Users, Swords, CalendarDays, ShieldCheck, LogIn, LogOut, RefreshCw, Crown, Sparkles, ClipboardList } from "lucide-react";

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = url && anon ? createClient(url, anon) : null;
const FORMATS = ["Pauper", "Commander Duel", "Legacy 150"];
const DEFAULT_PLAYERS = ["Diônatan","Bonato","Samir","Flávio","AlanMTG","Lucas TI","Yago","Lucas Cabeça","Guts","Little Jota","Raphael Partelle","Rhamon"];

function shuffle(items) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function makeRoundRobin(teams) {
  let list = [...teams];
  if (list.length % 2) list.push(null);
  const rounds = [];
  for (let r = 0; r < list.length - 1; r++) {
    const games = [];
    for (let i = 0; i < list.length / 2; i++) {
      const a = list[i], b = list[list.length - 1 - i];
      if (a && b) games.push({ round_number: r + 1, team_a_id: a.id, team_b_id: b.id });
    }
    rounds.push(...games);
    list = [list[0], list[list.length - 1], ...list.slice(1, -1)];
  }
  return rounds;
}
const pointsFrom = (teamId, results) => results.filter(r => r.winner_team_id === teamId).length;

export default function App() {
  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [tab, setTab] = useState("ranking");
  const [players, setPlayers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [members, setMembers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [newPlayers, setNewPlayers] = useState(DEFAULT_PLAYERS.join("\n"));
  const [busy, setBusy] = useState(false);

  const notify = (s) => { setNotice(s); window.setTimeout(() => setNotice(""), 4500); };

  async function loadAll() {
    if (!supabase) { setLoading(false); return; }
    setLoading(true);
    const [p,t,m,r,tm] = await Promise.all([
      supabase.from("players").select("*").order("name"),
      supabase.from("teams").select("*").order("created_at"),
      supabase.from("matches").select("*").order("round_number"),
      supabase.from("match_results").select("*"),
      supabase.from("team_players").select("team_id,player_id,players(id,name)")
    ]);
    const err = [p,t,m,r,tm].find(x => x.error);
    if (err) notify(err.error.message);
    setPlayers(p.data || []); setTeams(t.data || []); setMatches(m.data || []);
    setResults(r.data || []); setMembers(tm.data || []);
    setLoading(false);
  }

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({data}) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase) return;
    (async () => {
      if (!session?.user) { setIsAdmin(false); await loadAll(); return; }
      const { data, error } = await supabase
  .from("admin_users")
  .select("user_id")
  .eq("user_id", session.user.id)
  .maybeSingle();

if (error) {
  setIsAdmin(false);
  notify("Erro ao verificar administrador: " + error.message);
  console.error("Erro admin_users:", error);
} else {
  setIsAdmin(!!data);
  notify(
    "Diagnóstico: " +
    "Login: " + session.user.email +
    " | ID autenticado: " + session.user.id +
    " | ID encontrado: " + (data?.user_id || "NENHUM")
  );
  console.log("Diagnóstico admin:", {
    email: session.user.email,
    idAutenticado: session.user.id,
    registroEncontrado: data
  });
}
      await loadAll();
    })();
  }, [session]);

  const teamMembers = (teamId) => members.filter(m => m.team_id === teamId).map(m => m.players?.name).filter(Boolean);
  const standings = useMemo(() => teams.map(t => {
    const won = pointsFrom(t.id, results);
    const played = results.filter(r => matches.some(m => m.id === r.match_id && (m.team_a_id === t.id || m.team_b_id === t.id))).length;
    return {...t, points: won, played};
  }).sort((a,b) => b.points - a.points || a.name.localeCompare(b.name)), [teams, results, matches]);

  async function signIn(e) {
    e.preventDefault();
    const {error} = await supabase.auth.signInWithPassword({email: loginEmail, password: loginPassword});
    if (error) notify(error.message); else { setLoginPassword(""); notify("Login realizado."); }
  }
  async function signOut() { await supabase.auth.signOut(); notify("Você saiu da área administrativa."); }

  async function savePlayers() {
    const names = newPlayers.split("\n").map(x => x.trim()).filter(Boolean);
    if (![12,15].includes(names.length)) return notify("Cadastre exatamente 12 ou 15 participantes.");
    if (new Set(names.map(x => x.toLocaleLowerCase("pt-BR"))).size !== names.length) return notify("Há nomes repetidos na lista.");
    if (teams.length || matches.length) return notify("Já existe um sorteio. Use 'Reiniciar campeonato' antes de substituir os participantes.");
    setBusy(true);
    const {error} = await supabase.from("players").insert(names.map(name => ({name})));
    setBusy(false);
    if (error) notify(error.message); else { notify("Participantes cadastrados!"); await loadAll(); }
  }

  async function drawTeams() {
    if (players.length !== 12 && players.length !== 15) return notify("É necessário ter 12 ou 15 participantes cadastrados.");
    if (teams.length || matches.length) return notify("Já existe um sorteio. Reinicie o campeonato para sortear novamente.");
    setBusy(true);
    const shuffled = shuffle(players);
    const teamRows = Array.from({length: shuffled.length / 3}, (_,i) => ({name:`Trio ${i+1}`}));
    const {data: created, error} = await supabase.from("teams").insert(teamRows).select();
    if (error) { setBusy(false); return notify(error.message); }
    const memberRows = [];
    created.forEach((team,i) => shuffled.slice(i*3, i*3+3).forEach(player => memberRows.push({team_id:team.id, player_id:player.id})));
    const {error: memberError} = await supabase.from("team_players").insert(memberRows);
    if (memberError) { setBusy(false); return notify(memberError.message); }
    const schedule = makeRoundRobin(created);
    const {error: matchError} = await supabase.from("matches").insert(schedule);
    setBusy(false);
    if (matchError) return notify(matchError.message);
    notify("Sorteio e calendário gerados!"); await loadAll(); setTab("teams");
  }

  async function saveResult(match, format, winnerId) {
    const existing = results.find(r => r.match_id === match.id && r.format === format);
    let query;
    if (existing) query = supabase.from("match_results").update({winner_team_id: winnerId || null}).eq("id", existing.id);
    else query = supabase.from("match_results").insert({match_id:match.id, format, winner_team_id:winnerId || null});
    const {error} = await query;
    if (error) notify(error.message); else { notify("Resultado atualizado."); await loadAll(); }
  }

  async function saveLineup(match, format, side, playerId) {
    const field = side === "a" ? "player_a_id" : "player_b_id";
    const existing = results.find(r => r.match_id === match.id && r.format === format);
    if (existing) {
      const {error} = await supabase.from("match_results").update({[field]:playerId || null}).eq("id", existing.id);
      if (error) return notify(error.message);
    } else {
      const {error} = await supabase.from("match_results").insert({match_id:match.id,format,[field]:playerId || null});
      if (error) return notify(error.message);
    }
    await loadAll();
  }

  async function resetTournament() {
    if (!window.confirm("Isso apagará equipes, confrontos e resultados. Os participantes cadastrados serão mantidos. Continuar?")) return;
    setBusy(true);
    const {error} = await supabase.from("teams").delete().neq("id","00000000-0000-0000-0000-000000000000");
    setBusy(false);
    if (error) notify(error.message); else { notify("Campeonato reiniciado. Participantes mantidos."); await loadAll(); }
  }

  if (!supabase) return <main className="setup"><div className="setup-card"><Sparkles size={34}/><h1>MAGIC: THE GAYTHERING</h1><h2>Configuração necessária</h2><p>Para conectar o site ao banco de dados, crie um projeto Supabase e configure as variáveis <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> conforme o arquivo README.</p></div></main>;

  return <div className="app-shell">
    <header className="hero">
      <div className="hero-inner">
        <div className="eyebrow"><Sparkles size={15}/> CAMPEONATO OFICIAL</div>
        <h1>MAGIC: THE <span>GAYTHERING</span></h1>
        <p>O multiverso é nosso. Que vença o melhor trio!</p>
        <div className="hero-stats">
          <div><strong>{players.length}</strong><small>Participantes</small></div>
          <div><strong>{teams.length}</strong><small>Trios</small></div>
          <div><strong>{new Set(matches.map(m=>m.round_number)).size}</strong><small>Rodadas</small></div>
          <div><strong>{results.filter(r=>r.winner_team_id).length}</strong><small>Resultados</small></div>
        </div>
      </div>
    </header>

    <nav className="nav">
      <button className={tab==="ranking"?"active":""} onClick={()=>setTab("ranking")}><Trophy size={16}/> Classificação</button>
      <button className={tab==="teams"?"active":""} onClick={()=>setTab("teams")}><Users size={16}/> Equipes</button>
      <button className={tab==="matches"?"active":""} onClick={()=>setTab("matches")}><Swords size={16}/> Confrontos</button>
      <button className={tab==="admin"?"active":""} onClick={()=>setTab("admin")}><ShieldCheck size={16}/> Administração</button>
    </nav>

    <main className="content">
      {notice && <div className="notice">{notice}</div>}
      {loading ? <div className="empty">Carregando campeonato...</div> : <>
        {tab==="ranking" && <section>
          <div className="section-heading"><div><span className="kicker">PLACAR GERAL</span><h2><Trophy/> Classificação</h2></div><button className="ghost" onClick={loadAll}><RefreshCw size={16}/> Atualizar</button></div>
          {!teams.length ? <div className="empty"><Crown size={30}/><h3>O campeonato ainda não começou</h3><p>As equipes e a classificação aparecerão aqui assim que o sorteio for realizado.</p></div> :
            <div className="table-wrap"><table><thead><tr><th>Posição</th><th>Equipe</th><th>Jogadores</th><th>Partidas vencidas</th><th>Pontos</th></tr></thead><tbody>
              {standings.map((t,i)=><tr key={t.id}><td><span className={`rank rank-${i+1}`}>{i+1}º</span></td><td><strong>{t.name}</strong></td><td>{teamMembers(t.id).join(", ")}</td><td>{t.points}</td><td><strong className="points">{t.points}</strong></td></tr>)}
            </tbody></table></div>}
          <p className="fineprint">Cada vitória em uma partida MD3 vale 1 ponto. O desempate deverá ser definido pela organização.</p>
        </section>}

        {tab==="teams" && <section>
          <div className="section-heading"><div><span className="kicker">FORMAÇÃO DAS EQUIPES</span><h2><Users/> Trios sorteados</h2></div></div>
          {!teams.length ? <div className="empty">As equipes serão exibidas após o sorteio realizado pela organização.</div> :
            <div className="team-grid">{teams.map((t,i)=><article className="team-card" key={t.id}><div className="team-number">TRIO {i+1}</div><h3>{t.name}</h3><ul>{teamMembers(t.id).map(p=><li key={p}>{p}</li>)}</ul></article>)}</div>}
        </section>}

        {tab==="matches" && <section>
          <div className="section-heading"><div><span className="kicker">TODOS CONTRA TODOS</span><h2><CalendarDays/> Calendário e resultados</h2></div></div>
          {!matches.length ? <div className="empty">O calendário será criado depois do sorteio.</div> :
            [...new Set(matches.map(m=>m.round_number))].map(round=><div className="round" key={round}><h3>Rodada {round}</h3>{matches.filter(m=>m.round_number===round).map(m=>{
              const a=teams.find(t=>t.id===m.team_a_id), b=teams.find(t=>t.id===m.team_b_id);
              return <article className="match-card" key={m.id}><div className="match-title"><strong>{a?.name}</strong><span>VS</span><strong>{b?.name}</strong></div>
                <div className="match-detail">{FORMATS.map(f=>{const r=results.find(x=>x.match_id===m.id && x.format===f);return <div className="format-row" key={f}><span>{f}</span><b>{r?.winner_team_id ? (r.winner_team_id===a?.id?a?.name:b?.name) : "Aguardando resultado"}</b></div>})}</div>
              </article>;
            })}</div>)}
        </section>}

        {tab==="admin" && <section>
          <div className="section-heading"><div><span className="kicker">ACESSO RESTRITO</span><h2><ShieldCheck/> Administração</h2></div></div>
          {!session ? <form className="login-card" onSubmit={signIn}><h3><LogIn/> Entrar como organizador</h3><label>E-mail<input type="email" value={loginEmail} onChange={e=>setLoginEmail(e.target.value)} required/></label><label>Senha<input type="password" value={loginPassword} onChange={e=>setLoginPassword(e.target.value)} required/></label><button className="primary">Entrar</button><p className="fineprint">A conta administrativa deve ser criada no painel do Supabase.</p></form> :
            !isAdmin ? <div className="empty"><ShieldCheck/><h3>Conta sem permissão administrativa</h3><p>Seu usuário autenticado ainda não foi incluído na tabela admin_users.</p><button className="ghost" onClick={signOut}>Sair</button></div> :
            <div className="admin-panel">
              <div className="admin-top"><div><strong>Administrador autenticado</strong><small>{session.user.email}</small></div><button className="ghost" onClick={signOut}><LogOut size={15}/> Sair</button></div>
              <div className="admin-block"><h3>1. Cadastrar participantes</h3><p>Um nome por linha. São aceitos 12 ou 15 participantes.</p><textarea value={newPlayers} onChange={e=>setNewPlayers(e.target.value)} rows="9"/><button className="primary" disabled={busy || players.length>0} onClick={savePlayers}>Salvar participantes</button>{players.length>0 && <small>Já existem {players.length} participantes cadastrados.</small>}</div>
              <div className="admin-block"><h3>2. Sortear equipes e gerar calendário</h3><p>O sorteio cria trios de três jogadores e confrontos em turno único.</p><button className="primary" disabled={busy || ![12,15].includes(players.length) || teams.length>0} onClick={drawTeams}>Sortear trios e gerar confrontos</button></div>
              <div className="admin-block"><h3>3. Registrar escalações e resultados</h3><p>Escolha quem representa cada trio em cada formato. Registre o trio vencedor da MD3. O resultado alimenta a classificação pública.</p>
                {matches.map(m=>{const a=teams.find(t=>t.id===m.team_a_id),b=teams.find(t=>t.id===m.team_b_id);return <div className="admin-match" key={m.id}><strong>Rodada {m.round_number}: {a?.name} × {b?.name}</strong>{FORMATS.map(f=>{const r=results.find(x=>x.match_id===m.id&&x.format===f);return <div className="admin-result" key={f}><b>{f}</b><div className="lineups">
                  <select value={r?.player_a_id||""} onChange={e=>saveLineup(m,f,"a",e.target.value)}><option value="">Jogador de {a?.name}</option>{teamMembers(a?.id).map(name=>{const p=players.find(x=>x.name===name);return <option value={p?.id} key={p?.id}>{name}</option>})}</select>
                  <select value={r?.player_b_id||""} onChange={e=>saveLineup(m,f,"b",e.target.value)}><option value="">Jogador de {b?.name}</option>{teamMembers(b?.id).map(name=>{const p=players.find(x=>x.name===name);return <option value={p?.id} key={p?.id}>{name}</option>})}</select>
                </div><select value={r?.winner_team_id||""} onChange={e=>saveResult(m,f,e.target.value)}><option value="">Resultado da MD3 — aguardando</option><option value={a?.id}>{a?.name} venceu</option><option value={b?.id}>{b?.name} venceu</option></select></div>})}</div>})}
              </div>
              <div className="admin-block danger-zone"><h3>4. Reiniciar campeonato</h3><p>Apaga equipes, confrontos e resultados, preservando os participantes.</p><button className="danger" disabled={busy || !teams.length} onClick={resetTournament}>Reiniciar campeonato</button></div>
            </div>}
        </section>}
      </>}
    </main>
    <footer><div className="footer-mark">MAGIC: THE GAYTHERING</div><p>Um multiverso. Quatro trios. Uma coroa.</p><small>Plataforma independente de organização de torneio comunitário. Não afiliada à Wizards of the Coast.</small></footer>
  </div>;
}
