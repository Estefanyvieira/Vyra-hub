"use client";
import { useEffect,useState } from "react";
import Link from "next/link";
import { useParams,useRouter } from "next/navigation";
import { supabaseBrowser } from "../../../../supabase";
type Delivery={id:string;title:string;file_path:string|null;created_at:string;url?:string|null};
type Company={name:string};
export default function AdminClientFiles(){
 const {id}=useParams<{id:string}>();const router=useRouter();const [company,setCompany]=useState<Company|null>(null);const [rows,setRows]=useState<Delivery[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState("");
 useEffect(()=>{let live=true;(async()=>{try{const sb=supabaseBrowser();const {data:a}=await sb.auth.getUser();if(!a.user){router.replace("/login");return;}const {data:p}=await sb.from("profiles").select("role").eq("id",a.user.id).single();if(p?.role!=="admin"){router.replace(p?.role==="client"?"/cliente":"/login");return;}const [{data:c,error:ce},{data:r,error:re}]=await Promise.all([sb.from("clients").select("name").eq("id",id).single(),sb.from("deliverables").select("id,title,file_path,created_at").eq("client_id",id).order("created_at",{ascending:false})]);if(ce||!c)throw new Error("Empresa não encontrada.");if(re)throw re;const list=await Promise.all((r||[]).map(async item=>{if(!item.file_path)return item;const {data}=await sb.storage.from("client-content").createSignedUrl(item.file_path,3600);return {...item,url:data?.signedUrl||null};}));if(live){setCompany(c);setRows(list);}}catch(e){if(live)setError(e instanceof Error?e.message:"Não foi possível carregar os arquivos.");}finally{if(live)setLoading(false);}})();return()=>{live=false}},[id,router]);
 if(loading)return <main className="client-module-page"><p>Carregando arquivos...</p></main>;
 return <main className="client-module-page admin-client-layout"><aside className="vyra-sidebar admin-client-sidebar">
        <Link className="vyra-wordmark" href="/dashboard">VYRA<span>.</span><span className="vyra-mark">✦</span></Link>
        <p className="sidebar-kicker">MÍDIA · HUB</p><div className="sidebar-rule" />
        <p className="sidebar-label">ESPAÇO DE TRABALHO</p>
        <nav className="dashboard-nav" aria-label="Navegação administrativa">
<Link className={"nav-entry"} href="/dashboard"><span className="nav-number">01</span><span className="nav-name">Visão geral</span></Link>
<Link className={"nav-entry"} href="/conteudo#calendario-geral"><span className="nav-number">02</span><span className="nav-name">Calendário geral</span></Link>
<Link className={"nav-entry selected"} href="/clientes"><span className="nav-number">03</span><span className="nav-name">Clientes</span><span className="nav-star">✦</span></Link>
<Link className={"nav-entry"} href="/conteudo"><span className="nav-number">04</span><span className="nav-name">Conteúdo</span></Link>
<Link className={"nav-entry"} href="/aprovacoes"><span className="nav-number">05</span><span className="nav-name">Aprovações</span></Link>
<Link className={"nav-entry"} href="/arquivos"><span className="nav-number">06</span><span className="nav-name">Arquivos</span></Link>
<Link className={"nav-entry"} href="/financeiro"><span className="nav-number">07</span><span className="nav-name">Financeiro dos clientes</span></Link>
<Link className={"nav-entry"} href="/portfolio"><span className="nav-number">08</span><span className="nav-name">Portfólio VYRA</span></Link>
<Link className={"nav-entry"} href="/financeiro-vyra"><span className="nav-number">09</span><span className="nav-name">Financeiro VYRA</span></Link>
</nav>
<p className="sidebar-label client-sidebar-subtitle">EMPRESA SELECIONADA</p>
<nav className="dashboard-nav client-company-nav" aria-label="Módulos da empresa selecionada">
<Link className={"nav-entry"} href={`/clientes/${id}`}><span className="nav-number">01</span><span className="nav-name">Visão geral da empresa</span></Link>
<Link className={"nav-entry"} href={`/clientes/${id}/briefings`}><span className="nav-number">02</span><span className="nav-name">Briefings</span></Link>
<Link className={"nav-entry"} href={`/clientes/${id}/calendario`}><span className="nav-number">03</span><span className="nav-name">Calendário da empresa</span></Link>
<Link className={"nav-entry"} href={`/clientes/${id}/aprovacoes`}><span className="nav-number">04</span><span className="nav-name">Aprovações da empresa</span></Link>
<Link className={"nav-entry selected"} href={`/clientes/${id}/arquivos`}><span className="nav-number">05</span><span className="nav-name">Arquivos da empresa</span><span className="nav-star">✦</span></Link>
<Link className={"nav-entry"} href={`/clientes/${id}/usuarios`}><span className="nav-number">06</span><span className="nav-name">Gerenciar usuários</span></Link>
</nav>
        <div className="sidebar-signature"><span>✦</span><span>MENOS DO MESMO.<br />MAIS IMPACTO.</span></div>
      </aside><div className="client-module-content"><p className="client-module-kicker">ARQUIVOS · VISÃO ADMINISTRATIVA</p><h1>{company?.name||"Empresa"} <em>arquivos.</em></h1><p className="client-module-intro">Materiais e entregas vinculados exclusivamente a esta empresa.</p><p><Link href={`/clientes/${id}`}>Voltar à empresa</Link></p>{error&&<p className="client-module-error">{error}</p>}{rows.length===0?<div className="client-module-empty"><span>✦</span><h2>Nenhum arquivo cadastrado.</h2><p>Os materiais compartilhados com esta empresa aparecerão aqui.</p></div>:<div className="client-finance-list">{rows.map(row=><article key={row.id}><div><span className="client-service-category">ENTREGA VYRA</span><h3>{row.title}</h3><p>Disponibilizado em {new Date(row.created_at).toLocaleDateString("pt-BR")}</p></div>{row.url?<a className="client-service-cta" href={row.url} target="_blank" rel="noreferrer">VISUALIZAR</a>:<span>Arquivo indisponível</span>}</article>)}</div>}</div></main>;
}