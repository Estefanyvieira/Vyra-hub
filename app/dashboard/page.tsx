"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "../../supabase";

type PageState = "loading" | "ready" | "error";
type DashboardStats = { clients: number; posts: number; pending: number; files: number; finance: number };
type RecentPost = { id: string; title: string; status: string; scheduled_for: string | null };

function VyraStar({ className = "" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 40 40" aria-hidden="true"><path d="M20 1.5 24.8 15.2 38.5 20 24.8 24.8 20 38.5 15.2 24.8 1.5 20 15.2 15.2 20 1.5Z" fill="currentColor" /></svg>;
}

const emptyStats: DashboardStats = { clients: 0, posts: 0, pending: 0, files: 0, finance: 0 };
const statusName: Record<string, string> = { draft: "Rascunho", pending: "Aguardando aprovação", approved: "Aprovado", changes_requested: "Ajustes solicitados", published: "Publicado" };

export default function DashboardPage() {
  const router = useRouter();
  const [state, setState] = useState<PageState>("loading");
  const [message, setMessage] = useState("");
  const [stats, setStats] = useState<DashboardStats>(emptyStats);
  const [recentPosts, setRecentPosts] = useState<RecentPost[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(async () => {
    const supabase = supabaseBrowser();
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const [clients, posts, pending, files, finance, recent] = await Promise.all([
      supabase.from("clients").select("id", { count: "exact", head: true }),
      supabase.from("posts").select("id", { count: "exact", head: true }),
      supabase.from("posts").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("deliverables").select("id", { count: "exact", head: true }),
      supabase.from("financial_transactions").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("posts").select("id,title,status,scheduled_for").not("scheduled_for", "is", null).gte("scheduled_for", todayKey).order("scheduled_for", { ascending: true }).limit(5),
    ]);
    const failed = [clients, posts, pending, files, finance].find(result => result.error);
    if (failed?.error) throw failed.error;
    if (recent.error) throw recent.error;
    setStats({
      clients: clients.count ?? 0,
      posts: posts.count ?? 0,
      pending: pending.count ?? 0,
      files: files.count ?? 0,
      finance: finance.count ?? 0,
    });
    setRecentPosts((recent.data ?? []) as RecentPost[]);
  }, []);

  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        const supabase = supabaseBrowser();
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError || !authData.user) { router.replace("/login"); return; }
        const { data: profile, error: profileError } = await supabase.from("profiles").select("role, client_id").eq("id", authData.user.id).single();
        if (profileError || !profile) throw new Error("Não foi possível localizar seu perfil de acesso.");
        if (profile.role === "client") { router.replace("/cliente"); return; }
        if (profile.role !== "admin") throw new Error("Seu perfil não possui uma permissão reconhecida.");
        await loadDashboard();
        if (active) setState("ready");
      } catch (error) {
        if (active) { setMessage(error instanceof Error ? error.message : "Não foi possível carregar o painel."); setState("error"); }
      }
    }
    initialize();
    return () => { active = false; };
  }, [router, loadDashboard]);

  async function refresh() {
    setRefreshing(true);
    setMessage("");
    try { await loadDashboard(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível atualizar os indicadores."); }
    finally { setRefreshing(false); }
  }

  async function signOut() {
    await supabaseBrowser().auth.signOut();
    router.replace("/login");
  }

  if (state === "loading") return <main className="app-shell"><p className="muted">Preparando seu espaço VYRA...</p></main>;
  if (state === "error") return <main className="app-shell"><div className="notice">{message}</div><button className="button" onClick={signOut}>Sair</button></main>;

  const shortcuts = [
    { number: "01", title: "Clientes", description: "Cadastre empresas, gerencie espaços e acessos.", href: "/clientes", action: "GERENCIAR CLIENTES" },
    { number: "02", title: "Conteúdo", description: "Organize publicações, datas e materiais de cada marca.", href: "/conteudo", action: "ABRIR CONTEÚDO" },
    { number: "03", title: "Aprovações", description: "Acompanhe conteúdos pendentes e solicitações de ajustes.", href: "/aprovacoes", action: "REVISAR APROVAÇÕES" },
    { number: "04", title: "Arquivos", description: "Envie materiais e entregas para os espaços dos clientes.", href: "/arquivos", action: "GERENCIAR ARQUIVOS" },
    { number: "05", title: "Financeiro", description: "Controle pacotes, cobranças e pagamentos.", href: "/financeiro", action: "ABRIR FINANCEIRO" },
    { number: "06", title: "Portfólio VYRA", description: "Edite serviços, modalidades, valores e mídias.", href: "/portfolio", action: "EDITAR PORTFÓLIO" },
    { number: "08", title: "Financeiro VYRA", description: "Acompanhe entradas, gastos, responsáveis e saldo da agência.", href: "/financeiro-vyra", action: "ABRIR EXTRATO VYRA" },
  ];

  return (
    <main className="vyra-dashboard">
      <aside className="vyra-sidebar">
        <Link className="vyra-wordmark" href="/dashboard" aria-label="VYRA Hub início">VYRA<span>.</span><VyraStar className="vyra-mark" /></Link>
        <p className="sidebar-kicker">MÍDIA · HUB</p><div className="sidebar-rule" /><p className="sidebar-label">ESPAÇO DE TRABALHO</p>
        <nav className="dashboard-nav" aria-label="Navegação administrativa">
          <Link className="nav-entry selected" href="/dashboard"><span className="nav-number">01</span><span className="nav-name">Visão geral</span><VyraStar className="nav-star" /></Link>
          <Link className="nav-entry" href="/conteudo#calendario-geral"><span className="nav-number">02</span><span className="nav-name">Calendário geral</span></Link>
          <Link className="nav-entry" href="/clientes"><span className="nav-number">03</span><span className="nav-name">Clientes</span></Link>
          <Link className="nav-entry" href="/conteudo"><span className="nav-number">04</span><span className="nav-name">Conteúdo</span></Link>
          <Link className="nav-entry" href="/aprovacoes"><span className="nav-number">05</span><span className="nav-name">Aprovações</span></Link>
          <Link className="nav-entry" href="/arquivos"><span className="nav-number">06</span><span className="nav-name">Arquivos</span></Link>
          <Link className="nav-entry" href="/financeiro"><span className="nav-number">07</span><span className="nav-name">Financeiro</span></Link>
          <Link className="nav-entry" href="/portfolio"><span className="nav-number">08</span><span className="nav-name">Portfólio VYRA</span></Link>
          <Link className="nav-entry" href="/financeiro-vyra"><span className="nav-number">09</span><span className="nav-name">Financeiro VYRA</span></Link>
        </nav>
        <div className="sidebar-signature"><VyraStar className="signature-star" /><span>MENOS DO MESMO.<br />MAIS IMPACTO.</span></div>
      </aside>

      <section className="dashboard-main">
        <header className="dashboard-topbar"><div className="breadcrumb"><span>VYRA HUB</span><i>/</i> VISÃO GERAL</div><button className="dashboard-logout" onClick={signOut}>Sair da conta</button></header>
        <div className="dashboard-content">
          <div className="dashboard-overline"><VyraStar className="overline-star" /> PAINEL ADMINISTRATIVO <span>·</span> CENTRAL DE COMANDO</div>
          <div className="dashboard-hero">
            <div><p className="hero-pretitle">BEM-VINDA DE VOLTA À VYRA.</p><h1>Sua operação,<br /><em>em movimento.</em></h1><p className="hero-description">Acompanhe os números da agência, identifique o que precisa de atenção e acesse rapidamente cada área de trabalho.</p></div>
            <div className="hero-symbol-wrap" aria-hidden="true"><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><VyraStar className="hero-star" /></div>
          </div>

          <div className="dashboard-section-heading"><div><p className="section-index">01 — RESUMO DA OPERAÇÃO</p><h2>VYRA em números<span>.</span></h2></div><button className="dashboard-refresh" type="button" onClick={refresh} disabled={refreshing}>{refreshing ? "ATUALIZANDO..." : "↻ ATUALIZAR DADOS"}</button></div>
          {message && <p className="notice dashboard-notice">{message}</p>}
          <div className="dashboard-stats-grid">
            <Link className="dashboard-stat-card" href="/clientes"><span>CLIENTES</span><strong>{stats.clients}</strong><small>Empresas cadastradas </small></Link>
            <Link className="dashboard-stat-card" href="/conteudo"><span>CONTEÚDOS</span><strong>{stats.posts}</strong><small>Publicações cadastradas </small></Link>
            <Link className="dashboard-stat-card dashboard-stat-attention" href="/aprovacoes"><span>AGUARDANDO APROVAÇÃO</span><strong>{stats.pending}</strong><small>Precisam da sua atenção </small></Link>
            <Link className="dashboard-stat-card" href="/arquivos"><span>ARQUIVOS ENTREGUES</span><strong>{stats.files}</strong><small>Materiais enviados </small></Link>
            <Link className="dashboard-stat-card" href="/financeiro"><span>COBRANÇAS PENDENTES</span><strong>{stats.finance}</strong><small>Lançamentos em aberto </small></Link>
          </div>

          <div className="dashboard-section-heading"><div><p className="section-index">02 — ACESSO RÁPIDO</p><h2>O que você deseja fazer<span>?</span></h2></div></div>
          <div className="dashboard-shortcuts-grid">
            {shortcuts.map(item => <Link className="dashboard-shortcut" href={item.href} key={item.href}><span className="dashboard-shortcut-number">{item.number}</span><div><h3>{item.title}</h3><p>{item.description}</p><strong>{item.action} </strong></div><VyraStar className="dashboard-shortcut-star" /></Link>)}
          </div>

          <div className="dashboard-section-heading"><div><p className="section-index">03 — PRÓXIMOS COMPROMISSOS</p><h2>Conteúdos agendados<span>.</span></h2></div><Link className="dashboard-text-link" href="/conteudo">VER TODOS </Link></div>
          {recentPosts.length ? <div className="dashboard-upcoming-list">{recentPosts.map(post => <article className="dashboard-upcoming-row" key={post.id}><div><strong>{post.title}</strong><small>{statusName[post.status] || post.status}</small></div><time>{post.scheduled_for ? new Date(post.scheduled_for + "T12:00:00").toLocaleDateString("pt-BR") : "Sem data"}</time></article>)}</div> : <div className="dashboard-empty-state"><VyraStar /><p>Nenhum conteúdo futuro agendado no momento.</p><Link href="/conteudo">Planejar conteúdo </Link></div>}

          <footer className="dashboard-footer"><span>VYRA MÍDIA © 2026</span><span>MENOS DO MESMO. <b>MAIS IMPACTO.</b></span></footer>
        </div>
      </section>
    </main>
  );
}
