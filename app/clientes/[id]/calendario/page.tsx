"use client";
import { useEffect,useMemo,useState } from "react";
import Link from "next/link";
import { useParams,useRouter } from "next/navigation";
import { supabaseBrowser } from "../../../../supabase";
type Post={id:string;client_id:string;title:string;caption:string|null;format:string|null;scheduled_for:string|null;status:"draft"|"pending"|"approved"|"changes_requested"|"published";media_path:string|null;media_type:string|null;media_name:string|null;media_url?:string|null};
type Company={id:string;name:string;brand_color:string|null};
const labels:Record<Post["status"],string>={draft:"Rascunho",pending:"Aguardando aprovação",approved:"Aprovado",changes_requested:"Ajustes solicitados",published:"Publicado"};
const key=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
export default function AdminClientCalendar(){
 const {id}=useParams<{id:string}>();const router=useRouter();const [company,setCompany]=useState<Company|null>(null);const [posts,setPosts]=useState<Post[]>([]);const [month,setMonth]=useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1));const [selected,setSelected]=useState<Post|null>(null);const [loading,setLoading]=useState(true);const [error,setError]=useState("");
 useEffect(()=>{let live=true;(async()=>{try{const sb=supabaseBrowser();const {data:a}=await sb.auth.getUser();if(!a.user){router.replace("/login");return;}const {data:p}=await sb.from("profiles").select("role").eq("id",a.user.id).single();if(p?.role!=="admin"){router.replace(p?.role==="client"?"/cliente":"/login");return;}const [{data:c,error:ce},{data:rows,error:pe}]=await Promise.all([sb.from("clients").select("id,name,brand_color").eq("id",id).single(),sb.from("posts").select("id,client_id,title,caption,format,scheduled_for,status,media_path,media_type,media_name").eq("client_id",id).order("scheduled_for",{ascending:true})]);if(ce||!c)throw new Error("Empresa não encontrada.");if(pe)throw pe;const enriched=await Promise.all(((rows||[]) as Post[]).map(async p=>{if(!p.media_path)return p;const {data}=await sb.storage.from("client-content").createSignedUrl(p.media_path,3600);return {...p,media_url:data?.signedUrl||null};}));if(live){setCompany(c);setPosts(enriched);}}catch(e){if(live)setError(e instanceof Error?e.message:"Não foi possível carregar o calendário.");}finally{if(live)setLoading(false);}})();return()=>{live=false}},[id,router]);
 const cells=useMemo(()=>{const y=month.getFullYear(),m=month.getMonth(),offset=new Date(y,m,1).getDay(),count=new Date(y,m+1,0).getDate(),total=Math.ceil((offset+count)/7)*7;return Array.from({length:total},(_,i)=>{const d=i-offset+1;return d>0&&d<=count?new Date(y,m,d):null;});},[month]);
 const grouped=useMemo(()=>{const out:Record<string,Post[]>={};posts.forEach(p=>{if(p.scheduled_for)(out[p.scheduled_for]??=[]).push(p)});return out;},[posts]);
 if(loading)return <main className="client-calendar-page"><p>Carregando calendário...</p></main>;
 if(error||!company)return <main className="client-calendar-page"><p className="client-calendar-error">{error||"Empresa não encontrada."}</p><Link href={`/clientes/${id}`}>Voltar à empresa</Link></main>;
 const accent=company.brand_color||"#A47376";
 return <main className="client-calendar-page admin-client-layout" style={{"--client-accent":accent,"--client-brand-color":accent} as React.CSSProperties}><aside className="vyra-sidebar admin-client-sidebar">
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
<Link className={"nav-entry selected"} href={`/clientes/${id}/calendario`}><span className="nav-number">03</span><span className="nav-name">Calendário da empresa</span><span className="nav-star">✦</span></Link>
<Link className={"nav-entry"} href={`/clientes/${id}/aprovacoes`}><span className="nav-number">04</span><span className="nav-name">Aprovações da empresa</span></Link>
<Link className={"nav-entry"} href={`/clientes/${id}/arquivos`}><span className="nav-number">05</span><span className="nav-name">Arquivos da empresa</span></Link>
<Link className={"nav-entry"} href={`/clientes/${id}/usuarios`}><span className="nav-number">06</span><span className="nav-name">Gerenciar usuários</span></Link>
</nav>
        <div className="sidebar-signature"><span>✦</span><span>MENOS DO MESMO.<br />MAIS IMPACTO.</span></div>
      </aside><section className="client-calendar-content">
 <div className="client-calendar-title-row"><div><p className="client-calendar-kicker">CALENDÁRIO · VISÃO ADMINISTRATIVA</p><h1>{company.name}</h1><p className="client-calendar-subtitle">Agenda de publicações desta empresa.</p></div><Link href={`/clientes/${id}`}>Voltar à empresa</Link></div>
 <div className="client-calendar-controls"><div className="client-calendar-status-key"><span><i className="status-pending"/>Aguardando</span><span><i className="status-changes"/>Ajustes</span><span><i className="status-approved"/>Aprovado</span><span><i className="status-published"/>Publicado</span></div><div className="client-calendar-nav"><button onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))}>‹</button><button onClick={()=>setMonth(new Date())}>Hoje</button><button onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))}>›</button></div></div>
 <div className="client-calendar-month">{month.toLocaleDateString("pt-BR",{month:"long",year:"numeric"})}</div>
 <div className="client-calendar-grid">{["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"].map(d=><div className="client-calendar-weekday" key={d}>{d}</div>)}{cells.map((date,i)=>{const day= date?grouped[key(date)]||[]:[];return <div key={date?key(date):"blank"+i} className={"client-calendar-day"+(date?"":" is-empty")}>{date&&<><span className="client-calendar-day-number">{date.getDate()}</span><div className="client-calendar-day-posts">{day.map(p=><button key={p.id} className={`client-calendar-post status-${p.status}`} onClick={()=>setSelected(p)}><span>{p.title}</span><small>{labels[p.status]}</small></button>)}</div></>}</div>})}</div>
 <p className="client-calendar-footnote">{posts.length} publicação(ões) cadastrada(s) para esta empresa.</p></section>
 {selected&&<div className="client-post-modal-backdrop" onClick={()=>setSelected(null)}><section className="client-post-modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><button className="client-post-modal-close" onClick={()=>setSelected(null)}>×</button><p className="client-calendar-kicker">{selected.format||"PUBLICAÇÃO"} · {labels[selected.status]}</p><h2>{selected.title}</h2>{selected.media_url?(selected.media_type?.startsWith("video/")?<video className="client-post-modal-media" src={selected.media_url} controls/>:<img className="client-post-modal-media" src={selected.media_url} alt={selected.title}/>):<p>Sem mídia anexada.</p>}{selected.caption&&<div className="client-post-modal-caption"><h3>Legenda</h3><p>{selected.caption}</p></div>}</section></div>}</main>;
}