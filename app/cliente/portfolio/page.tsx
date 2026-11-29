"use client";

import { useEffect,useState } from "react";
import { supabaseBrowser } from "../../../supabase";

type Service={id:string;name:string;description:string|null;introduction:string|null;specifications:string|null;category:string;price:number|null;price_label:string|null;promo_original_price:number|null;promo_price:number|null};
type Topic={id:string;service_id?:string;title:string;description:string|null;price:number|null;price_label:string|null;promo_original_price:number|null;promo_price:number|null;display_order:number};
type Image={id:string;storage_path:string;alt_text:string|null;url?:string;service_item_id?:string;topic_id?:string};

function money(v:number){return "$"+Math.round(Number(v)).toLocaleString("pt-BR");}
function Price({price,label,oldPrice,promo}:{price:number|null;label:string|null;oldPrice:number|null;promo:number|null}){
 if(oldPrice!=null&&promo!=null)return <div className="client-portfolio-promo"><del>{money(oldPrice)}</del><strong>{money(promo)}</strong></div>;
 if(price!=null)return <strong className="client-portfolio-price">{label?label+": ":"A partir de: "}{money(price)}</strong>;
 return label?<strong className="client-portfolio-price">{label}</strong>:null;
}

export default function ClientPortfolioPage(){
 const [services,setServices]=useState<Service[]>([]);const [items,setItems]=useState<Topic[]>([]);const [general,setGeneral]=useState<Topic[]>([]);const [images,setImages]=useState<Image[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState("");
 useEffect(()=>{let alive=true;(async()=>{
  const sb=supabaseBrowser();
  const [{data:serviceRows,error:se},{data:generalRows,error:ge}]=await Promise.all([
   sb.from("services").select("id,name,description,introduction,specifications,category,price,price_label,promo_original_price,promo_price").eq("active",true).eq("is_portfolio_visible",true).order("display_order"),
   sb.from("portfolio_topics").select("*").order("display_order")
  ]);
  if(se||ge){if(alive){setError("Não foi possível carregar o portfólio neste momento.");setLoading(false);}return;}
  const serviceList=(serviceRows||[]) as Service[];const ids=serviceList.map(s=>s.id);
  const [{data:itemRows,error:ie},{data:generalImages,error:gie}]=await Promise.all([
   ids.length?sb.from("service_items").select("*").in("service_id",ids).order("display_order"):Promise.resolve({data:[],error:null}),
   (generalRows||[]).length?sb.from("portfolio_topic_gallery").select("*").in("topic_id",(generalRows||[]).map((t:any)=>t.id)).order("display_order"):Promise.resolve({data:[],error:null})
  ]);
  if(ie||gie){if(alive){setError("Não foi possível carregar todos os detalhes do portfólio.");setLoading(false);}return;}
  const nestedIds=(itemRows||[]).map((t:any)=>t.id);
  const {data:nestedImages,error:nie}=nestedIds.length?await sb.from("service_item_gallery").select("*").in("service_item_id",nestedIds).order("display_order"):{data:[],error:null};
  if(nie){if(alive){setError("Não foi possível carregar as imagens demonstrativas.");setLoading(false);}return;}
  const allImages=[...(generalImages||[]),...(nestedImages||[])];
  const signed=await Promise.all(allImages.map(async(im:any)=>{const {data}=await sb.storage.from("service-portfolio").createSignedUrl(im.storage_path,3600);return {...im,url:data?.signedUrl};}));
  if(!alive)return;setServices(serviceList);setGeneral((generalRows||[]) as Topic[]);setItems((itemRows||[]) as Topic[]);setImages(signed);setLoading(false);
 })();return()=>{alive=false;};},[]);
 const renderImages=(list:Image[],name:string)=><div className="client-portfolio-mosaic">{list.filter(x=>x.url).map((im,i)=><figure className={"client-portfolio-mosaic-item mosaic-"+(i%7)} key={im.id}><img src={im.url} alt={im.alt_text||("Imagem demonstrativa de "+name)} loading="lazy"/></figure>)}</div>;
 return <main className="client-module-page client-portfolio-page"><div className="client-module-content"><p className="client-module-kicker">ESTRATÉGIA · CRIATIVIDADE · POSSIBILIDADES</p><h1>Portfólio <em>VYRA.</em></h1><p className="client-module-intro">Ideias que ganham forma. Explore nossos serviços, conheça as possibilidades e descubra o que podemos criar para a sua marca.</p>
 {loading?<p className="client-module-muted">Preparando o portfólio...</p>:error?<p className="client-module-error">{error}</p>:general.length===0&&services.length===0?<div className="client-module-empty"><span>✦</span><h2>Novas possibilidades em breve.</h2><p>Estamos preparando apresentações especiais para você.</p></div>:<>
 {general.length>0&&<section className="client-portfolio-general"><p className="client-portfolio-label">CONHEÇA TAMBÉM</p><div className="client-portfolio-general-grid">{general.map(t=>{const pics=images.filter(im=>im.topic_id===t.id);return <article className="client-portfolio-general-card" key={t.id}><h2>{t.title}</h2>{t.description&&<p>{t.description}</p>}<Price price={t.price} label={t.price_label} oldPrice={t.promo_original_price} promo={t.promo_price}/>{pics.length>0&&renderImages(pics,t.title)}</article>;})}</div></section>}
 {services.length>0&&<div className="client-portfolio-services">{services.map((s,index)=>{const opts=items.filter(t=>t.service_id===s.id);const msg=encodeURIComponent("Olá, VYRA! Tenho interesse no serviço "+s.name+". Gostaria de receber mais informações.");return <article className="client-portfolio-service" key={s.id}><header className="client-portfolio-service-head"><div><span className="client-portfolio-index">SERVIÇO {String(index+1).padStart(2,"0")}</span><h2>{s.name}<i>.</i></h2>{s.description&&<p>{s.description}</p>}</div>{(s.price!=null||s.promo_price!=null||s.price_label)&&<div className="client-portfolio-main-price"><small>INVESTIMENTO</small><Price price={s.price} label={s.price_label} oldPrice={s.promo_original_price} promo={s.promo_price}/></div>}</header>
 {s.introduction&&<div className="client-portfolio-introduction"><p>{s.introduction}</p></div>}
 {opts.length>0&&<section className="client-portfolio-items"><div className="client-portfolio-item-grid">{opts.map(t=>{const pics=images.filter(im=>im.service_item_id===t.id);return <article className="client-portfolio-item" key={t.id}><h3>{t.title}</h3>{t.description&&<p>{t.description}</p>}<Price price={t.price} label={t.price_label} oldPrice={t.promo_original_price} promo={t.promo_price}/>{pics.length>0&&renderImages(pics,t.title)}</article>;})}</div></section>}
 {s.specifications&&<section className="client-portfolio-specs"><p>{s.specifications}</p></section>}
 <div className="client-portfolio-service-footer"><span>VAMOS TIRAR SUA IDEIA DO PAPEL?</span><a className="client-service-cta" href={"https://wa.me/5541999927975?text="+msg} target="_blank" rel="noreferrer">TENHO INTERESSE <b>↗</b></a></div></article>;})}</div>}
 </>}
 <div className="client-portfolio-signature"><span>✦</span><p>VYRA MÍDIA</p><small>MENOS DO MESMO. MAIS IMPACTO.</small></div></div></main>;
}
