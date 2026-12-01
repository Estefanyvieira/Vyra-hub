"use client";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "../../supabase";

type Entry = { id:string; direction:"income"|"expense"; category:string; description:string; amount:number; occurred_at:string; launched_by_name:string; source?:string };
const expenseCategories = ["Equipamentos e acessórios","Aplicativos e assinaturas","Softwares e ferramentas","Transporte por aplicativo (Uber)","Combustível","Alimentação e refeições","Pagamento de funcionários","Freelancers e prestadores","Impostos e taxas","Internet e telefone","Marketing e divulgação","Materiais de escritório","Manutenção e reparos","Cursos e capacitação","Hospedagem e viagens","Tarifas bancárias","Outros gastos"];
const incomeCategories = ["Recebimento de cliente","Serviço avulso","Projeto especial","Reembolso recebido","Outras entradas"];
const money=(v:number)=>Number(v).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const stamp=(v:string)=>new Date(v).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"});
async function getValidAccessToken(sb: ReturnType<typeof supabaseBrowser>){
 // Renova a sessão antes de cada chamada protegida. Isso evita reutilizar
 // um JWT ainda presente no navegador, mas cujo session_id já foi invalidado.
 const refreshed=await sb.auth.refreshSession();
 if(refreshed.error || !refreshed.data.session?.access_token){
  throw new Error("Não foi possível renovar sua sessão com o Supabase. Saia da conta, entre novamente e tente mais uma vez.");
 }
 return refreshed.data.session.access_token;
}
function Star({className=""}:{className?:string}){return <svg className={className} viewBox="0 0 40 40" aria-hidden="true"><path d="M20 1.5 24.8 15.2 38.5 20 24.8 24.8 20 38.5 15.2 24.8 1.5 20 15.2 15.2 20 1.5Z" fill="currentColor"/></svg>}
export default function VyraFinancePage(){
 const router=useRouter(); const [entries,setEntries]=useState<Entry[]>([]); const [profileName,setProfileName]=useState(""); const [canDelete,setCanDelete]=useState(false); const [name,setName]=useState(""); const [password,setPassword]=useState(""); const [direction,setDirection]=useState<"income"|"expense">("expense"); const [category,setCategory]=useState(expenseCategories[0]); const [description,setDescription]=useState(""); const [amount,setAmount]=useState(""); const [filter,setFilter]=useState("all"); const [loading,setLoading]=useState(true); const [busy,setBusy]=useState(false); const [message,setMessage]=useState("");
 const load=useCallback(async()=>{const sb=supabaseBrowser();const token=await getValidAccessToken(sb);const response=await fetch("/api/admin/vyra-finance",{headers:{Authorization:"Bearer "+token}});const result=await response.json();if(!response.ok)throw new Error(result.error||"Falha ao carregar o extrato.");setEntries(result.entries||[]);setProfileName(result.profileName||"");setCanDelete(result.canDelete===true);setName(current=>current||result.profileName||"");},[]);
 useEffect(()=>{let live=true;(async()=>{try{const sb=supabaseBrowser();const {data,error}=await sb.auth.getUser();if(error||!data.user){router.replace("/login");return;}await load();}catch(e){if(live)setMessage(e instanceof Error?e.message:"Não foi possível carregar.");}finally{if(live)setLoading(false);}})();return()=>{live=false}},[router,load]);
 const visible=useMemo(()=>entries.filter(e=>filter==="all"||e.direction===filter),[entries,filter]);
 const totals=useMemo(()=>entries.reduce((a,e)=>{a[e.direction]+=Number(e.amount);return a},{income:0,expense:0}),[entries]);
 const submit=async(e:FormEvent)=>{e.preventDefault();if(busy)return;setMessage("");if(!category||!description.trim()||!amount.trim()||!name.trim()||!password){setMessage("Preencha a categoria, a descrição, o valor, o nome e a senha antes de confirmar.");return;}const parsedAmount=Number(amount.trim().replace(/\\./g,"").replace(",", "."));if(!Number.isFinite(parsedAmount)||parsedAmount<=0){setMessage("Informe um valor válido maior que zero.");return;}setBusy(true);try{const sb=supabaseBrowser();const token=await getValidAccessToken(sb);const response=await fetch("/api/admin/vyra-finance",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({direction,category,description,amount:parsedAmount,launchedByName:name.trim(),password})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Não foi possível salvar.");setEntries(current=>[{...result.entry,source:"manual"},...current.filter(item=>item.id!==result.entry.id)].sort((a,b)=>Date.parse(b.occurred_at)-Date.parse(a.occurred_at)));setPassword("");setDescription("");setAmount("");setMessage("Lançamento registrado e exibido no extrato.");}catch(e){setMessage(e instanceof Error?e.message:"Não foi possível salvar.");}finally{setBusy(false)}};
 async function removeEntry(entry:Entry){
  if(entry.source!=="manual")return;
  if(!window.confirm("Excluir este lançamento de teste permanentemente?"))return;
  const confirmation=window.prompt("Para confirmar a exclusão, digite a senha da sua conta VYRA:");
  if(confirmation===null)return;
  setBusy(true);setMessage("");
  try{
   const sb=supabaseBrowser();
   const token=await getValidAccessToken(sb);
   const response=await fetch("/api/admin/vyra-finance",{method:"DELETE",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({id:entry.id,password:confirmation})});
   const result=await response.json();if(!response.ok)throw new Error(result.error||"Não foi possível excluir.");
   setEntries(current=>current.filter(item=>item.id!==entry.id));
   setMessage("Lançamento excluído do extrato.");
  }catch(e){setMessage(e instanceof Error?e.message:"Não foi possível excluir.");}
  finally{setBusy(false);}
 }
 async function signOut(){await supabaseBrowser().auth.signOut();router.replace("/login")}
 if(loading)return <main className="app-shell"><p className="muted">Carregando financeiro da VYRA...</p></main>;
 return <main className="vyra-dashboard"><aside className="vyra-sidebar"><Link className="vyra-wordmark" href="/dashboard">VYRA<span>.</span><Star className="vyra-mark"/></Link><p className="sidebar-kicker">MÍDIA · HUB</p><div className="sidebar-rule"/><p className="sidebar-label">ESPAÇO DE TRABALHO</p><nav className="dashboard-nav" aria-label="Navegação administrativa">
          <Link className="nav-entry" href="/dashboard"><span className="nav-number">01</span><span className="nav-name">Visão geral</span></Link>
          <Link className="nav-entry" href="/conteudo#calendario-geral"><span className="nav-number">02</span><span className="nav-name">Calendário geral</span></Link>
          <Link className="nav-entry" href="/clientes"><span className="nav-number">03</span><span className="nav-name">Clientes</span></Link>
          <Link className="nav-entry" href="/conteudo"><span className="nav-number">04</span><span className="nav-name">Conteúdo</span></Link>
          <Link className="nav-entry" href="/aprovacoes"><span className="nav-number">05</span><span className="nav-name">Aprovações</span></Link>
          <Link className="nav-entry" href="/arquivos"><span className="nav-number">06</span><span className="nav-name">Arquivos</span></Link>
          <Link className="nav-entry" href="/financeiro"><span className="nav-number">07</span><span className="nav-name">Financeiro dos clientes</span></Link>
          <Link className="nav-entry" href="/portfolio"><span className="nav-number">08</span><span className="nav-name">Portfólio VYRA</span></Link>
          <Link className="nav-entry selected" href="/financeiro-vyra"><span className="nav-number">09</span><span className="nav-name">Financeiro VYRA</span><Star className="nav-star"/></Link>
        </nav><div className="sidebar-signature"><Star className="signature-star"/><span>MENOS DO MESMO.<br/>MAIS IMPACTO.</span></div></aside>
 <section className="dashboard-main"><header className="dashboard-topbar"><div className="breadcrumb"><span>VYRA HUB</span><i>/</i> FINANCEIRO VYRA</div><button className="dashboard-logout" onClick={signOut}>Sair da conta</button></header><div className="dashboard-content"><div className="dashboard-overline"><Star className="overline-star"/> CONTROLE INTERNO <span>·</span> MÓDULO 08</div><div className="clients-page-heading"><div><p className="hero-pretitle">ENTRADAS, SAÍDAS E RESPONSABILIDADE.</p><h1>O caixa da<br/><em>VYRA Mídia.</em></h1><p className="hero-description">Um extrato completo da operação: recebimentos de clientes, outras entradas e todos os gastos da empresa, com data, horário e identificação de quem lançou.</p></div></div>
 {message&&<p className="success-message user-feedback" role="status" aria-live="polite">{message}</p>}{busy&&<p className="user-feedback" role="status">Validando os dados e salvando o lançamento...</p>}
 <div className="vyra-ledger-summary"><article><span>ENTRADAS REGISTRADAS</span><strong>{money(totals.income)}</strong></article><article><span>SAÍDAS REGISTRADAS</span><strong>{money(totals.expense)}</strong></article><article><span>SALDO DO EXTRATO</span><strong>{money(totals.income-totals.expense)}</strong></article></div>
 <div className="dashboard-section-heading"><div><p className="section-index">01 — NOVA MOVIMENTAÇÃO</p><h2>Registrar lançamento<span>.</span></h2></div></div>
 <form className="user-admin-form vyra-ledger-form" onSubmit={submit} noValidate><div className="vyra-ledger-direction"><button type="button" className={direction==="expense"?"active":""} onClick={()=>{setDirection("expense");setCategory(expenseCategories[0])}}>− Registrar saída</button><button type="button" className={direction==="income"?"active":""} onClick={()=>{setDirection("income");setCategory(incomeCategories[0])}}>＋ Registrar entrada</button></div>
 <label>Categoria<select required value={category} onChange={e=>setCategory(e.target.value)}>{(direction==="expense"?expenseCategories:incomeCategories).map(c=><option key={c}>{c}</option>)}</select></label>
 <label>Descrição do lançamento<input required maxLength={240} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Ex.: Compra de ring light para produção"/></label>
 <label>Valor (R$)<input required inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Ex.: 350,00"/></label>
 
 <div className="vyra-ledger-audit"><p className="section-index">IDENTIFICAÇÃO OBRIGATÓRIA DE QUEM LANÇOU</p><label>Nome completo<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder="Nome de quem está lançando"/></label><label>Senha da sua conta<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Confirme sua senha para registrar"/></label><small>A senha é validada no momento do lançamento e não é armazenada no extrato.</small></div>
 <button type="submit" className="button" disabled={busy}>{busy?"Validando e registrando...":"Confirmar lançamento no extrato"}</button></form>
 <div className="dashboard-section-heading"><div><p className="section-index">02 — EXTRATO BANCÁRIO</p><h2>Movimentações da empresa<span>.</span></h2></div><select className="vyra-ledger-filter" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Todas as movimentações</option><option value="income">Somente entradas</option><option value="expense">Somente saídas</option></select></div>
 <div className="vyra-ledger-table"><div className="vyra-ledger-head"><span>DATA / HORÁRIO</span><span>DESCRIÇÃO / CATEGORIA</span><span>RESPONSÁVEL</span><span>VALOR</span></div>{visible.map(e=><article className="vyra-ledger-row" key={e.id}><time>{stamp(e.occurred_at)}</time><div><strong>{e.description}</strong><small>{e.category}</small></div><span className="vyra-ledger-person">{e.launched_by_name}</span><strong className={e.direction==="income"?"ledger-income":"ledger-expense"}>{e.direction==="income"?"+ ":"− "}{money(e.amount)}</strong>{e.source==="manual"&&canDelete&&<button type="button" className="button button-secondary" disabled={busy} onClick={()=>removeEntry(e)}>Excluir</button>}</article>)}{!visible.length&&<div className="dashboard-empty-state"><Star/><p>Nenhuma movimentação encontrada neste filtro.</p></div>}</div>
 <p className="vyra-ledger-note">Os recebimentos confirmados no módulo 06 — Financeiro dos clientes — aparecem automaticamente aqui como entradas. Os lançamentos manuais ficam identificados com nome, usuário autenticado, data e horário.</p>
 <footer className="dashboard-footer"><span>VYRA MÍDIA © 2026</span><span>MENOS DO MESMO. <b>MAIS IMPACTO.</b></span></footer></div></section></main>;
}
