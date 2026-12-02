"use client";

import { useEffect,useState } from "react";
import { supabaseBrowser } from "../../../supabase";

type AdditionalService={id:string;name:string;price:string};
type Service={id:string;additional_services?:AdditionalService[]|null;name:string;general_observations:string|null;description:string|null;introduction:string|null;specifications:string|null;category:string;price:number|null;price_label:string|null;promo_original_price:number|null;promo_price:number|null};
type Topic={id:string;service_id?:string;title:string;description:string|null;price:number|null;price_label:string|null;promo_original_price:number|null;promo_price:number|null;display_order:number};
type Image={id:string;storage_path:string;alt_text:string|null;url?:string;service_id?:string;service_item_id?:string;topic_id?:string};
const isVideoPath=(path:string)=>/\.(mp4|webm)$/i.test(path);

function money(v:number){return "$"+Math.round(Number(v)).toLocaleString("pt-BR");}
function Price({price,label,oldPrice,promo}:{price:number|null;label:string|null;oldPrice:number|null;promo:number|null}){
 if(oldPrice!=null&&promo!=null)return <div className="client-portfolio-promo"><del>{money(oldPrice)}</del><strong>{money(promo)}</strong></div>;
 if(price!=null)return <strong className="client-portfolio-price">{label?label+": ":"A partir de: "}{money(price)}</strong>;
 return label?<strong className="client-portfolio-price">{label}</strong>:null;
}

export default function ClientPortfolioPage(){
 const [services,setServices]=useState<Service[]>([]);const [additionalServices,setAdditionalServices]=useState<AdditionalService[]>([]);const [items,setItems]=useState<Topic[]>([]);const [images,setImages]=useState<Image[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState("");
 useEffect(()=>{let alive=true;(async()=>{
  const sb=supabaseBrowser();
  const {data:serviceRows,error:se}=await sb.from("services").select("id,name,general_observations,description,introduction,specifications,additional_services,category,price,price_label,promo_original_price,promo_price").eq("active",true).eq("is_portfolio_visible",true).order("display_order");
  if(se){if(alive){setError("Não foi possível carregar o portfólio neste momento.");setLoading(false);}return;}
  const serviceList=(serviceRows||[]) as Service[];const ids=serviceList.map(s=>s.id);
  // Serviços adicionais são globais: buscar sem os filtros de exibição dos serviços principais.
  const {data:extraRows}=await sb.from("services").select("additional_services").order("display_order");
  const extraList=(extraRows||[]).map((row:any)=>row.additional_services).find((list:any)=>Array.isArray(list)&&list.some((item:any)=>item?.name?.trim()||item?.price?.trim()))||serviceList.find(s=>Array.isArray(s.additional_services)&&s.additional_services.some(item=>item.name?.trim()||item.price?.trim()))?.additional_services||[];
  const {data:itemRows,error:ie}=ids.length?await sb.from("service_items").select("*").in("service_id",ids).order("display_order"):{data:[],error:null};
  if(ie){if(alive){setError("Não foi possível carregar todos os detalhes do portfólio.");setLoading(false);}return;}
  const nestedIds=(itemRows||[]).map((t:any)=>t.id);
  const {data:nestedImages,error:nie}=nestedIds.length?await sb.from("service_item_gallery").select("*").in("service_item_id",nestedIds).order("display_order"):{data:[],error:null};
  const {data:mainImages,error:mie}=ids.length?await sb.from("service_gallery").select("*").in("service_id",ids).order("display_order"):{data:[],error:null};
  if(nie||mie){if(alive){setError("Não foi possível carregar as imagens demonstrativas.");setLoading(false);}return;}
  const allImages=[...(nestedImages||[]),...(mainImages||[])];
  const signedResults=await Promise.all(allImages.map(async(im:any)=>{
   const {data,error}=await sb.storage.from("service-portfolio").createSignedUrl(im.storage_path,3600);
   if(error){console.error("[VYRA PORTFÓLIO] Falha ao gerar URL da imagem:",{path:im.storage_path,error});return {...im,url:undefined,imageError:error.message};}
   return {...im,url:data?.signedUrl,imageError:undefined};
  }));
  const failedImages=signedResults.filter((im:any)=>!im.url);
  if(!alive)return;
  setServices(serviceList);setAdditionalServices(extraList as AdditionalService[]);setItems((itemRows||[]) as Topic[]);setImages(signedResults);
  if(allImages.length===0){
   console.warn("[VYRA PORTFÓLIO] Nenhum registro de imagem encontrado.",{serviceIds:ids,itemIds:nestedIds});
  }else if(failedImages.length>0){
   setError("Encontramos "+failedImages.length+" foto(s), mas o Supabase não liberou a visualização. Abra o console do navegador para conferir o erro.");
  }
  setLoading(false);
 })();return()=>{alive=false;};},[]);
 const renderImages=(list:Image[],name:string)=><div className="client-portfolio-mosaic">{list.filter(x=>x.url).map((im,i)=><figure className={"client-portfolio-mosaic-item mosaic-"+(i%7)} key={im.id}>{isVideoPath(im.storage_path)?<video src={im.url} controls preload="metadata" style={{width:"100%",height:"100%",objectFit:"cover"}} aria-label={"Vídeo demonstrativo de "+name}/>:<img src={im.url} alt={im.alt_text||("Imagem demonstrativa de "+name)} loading="lazy"/>}</figure>)}</div>;
 return <main className="client-module-page client-portfolio-page vyra-portfolio-brand"><div className="client-module-content"><div className="vyra-portfolio-wordmark"><span className="vyra-portfolio-star">✦</span><span>VYRA<small>MÍDIA</small></span></div><p className="client-module-kicker">ESTRATÉGIA · CRIATIVIDADE · POSSIBILIDADES</p><h1>Portfólio <em>VYRA.</em></h1><p className="client-module-intro">Ideias que ganham forma. Explore nossos serviços, conheça as possibilidades e descubra o que podemos criar para a sua marca.</p>
 {loading?<p className="client-module-muted">Preparando o portfólio...</p>:error?<p className="client-module-error">{error}</p>:services.length===0?<div className="client-module-empty"><span>✦</span><h2>Novas possibilidades em breve.</h2><p>Estamos preparando nossos serviços para você.</p></div>:<>
 {services.length>0&&<div className="client-portfolio-services">{Array.from(new Set(services.map(s=>(s.category||"Outros").trim()))).map(group=>{const grouped=services.filter(s=>(s.category||"Outros").trim()===group);return <section className="client-portfolio-category" key={group}><header className="client-portfolio-category-head"><h2>{group}<i>.</i></h2></header>{group.toLowerCase()==="sessão de fotos"&&grouped[0]?.general_observations&&<div className="portfolio-category-observations portfolio-category-observations-client"><p className="portfolio-category-observations-label">OBSERVAÇÕES GERAIS</p><p>{grouped[0].general_observations}</p></div>}<div className="client-portfolio-item-grid">{grouped.map(s=>{const opts=items.filter(t=>t.service_id===s.id);const pics=images.filter(im=>im.service_id===s.id);const msg=encodeURIComponent("Olá, VYRA! Tenho interesse em "+s.name+" ("+group+"). Gostaria de receber mais informações.");return <article className="client-portfolio-item" key={s.id}><h3>{s.name}</h3>{s.description&&<p>{s.description}</p>}{s.introduction&&<p>{s.introduction}</p>}<Price price={s.price} label={s.price_label} oldPrice={s.promo_original_price} promo={s.promo_price}/>{pics.length>0&&renderImages(pics,s.name)}{opts.map(t=>{const nestedPics=images.filter(im=>im.service_item_id===t.id);return <div className="client-portfolio-topic-detail" key={t.id}><h4>{t.title}</h4>{t.description&&<p>{t.description}</p>}<Price price={t.price} label={t.price_label} oldPrice={t.promo_original_price} promo={t.promo_price}/>{nestedPics.length>0&&renderImages(nestedPics,t.title)}</div>;})}{s.specifications&&<p>{s.specifications}</p>}<a className="client-service-cta" href={"https://wa.me/5541999927975?text="+msg} target="_blank" rel="noreferrer">TENHO INTERESSE <b></b></a></article>;})}</div></section>;})}</div>}
 </>}
 <section className="portfolio-photo-packages"><div className="portfolio-photo-packages-heading"><p className="client-module-kicker">OPÇÕES DE FOTOGRAFIA</p><h2>Pacotes de fotografia</h2><p>Escolha o formato que melhor combina com o registro que deseja.</p></div><div className="portfolio-photo-packages-grid"><article><span>01</span><h3>Essencial</h3><strong>20 fotos</strong><p>Registros objetivos</p></article><article><span>02</span><h3>Completo</h3><strong>30 fotos</strong><p>Mais variedade de poses</p></article><article><span>03</span><h3>Especial</h3><strong>40 fotos</strong><p>Registro mais amplo e diversificado</p></article></div></section>
 {additionalServices.length>0&&<section className="client-portfolio-additional-services client-portfolio-additional-services-global"><h4>Serviços adicionais</h4><ul>{additionalServices.filter(item=>item.name?.trim()||item.price?.trim()).map((item,i)=><li key={item.id||i}><span>{item.name}</span><strong>{item.price}</strong></li>)}</ul></section>}
 <section className="portfolio-creation-section"><div className="portfolio-photo-packages-heading"><p className="client-module-kicker">DESIGN · COMUNICAÇÃO · PRESENÇA</p><h2>Criação de posts e artes</h2><p>Peças visuais pensadas para comunicar a essência da sua marca e fortalecer sua presença digital.</p></div><div className="portfolio-creation-group"><h3>ARTES AVULSAS</h3><div className="portfolio-photo-packages-grid portfolio-creation-grid"><article><span>01</span><h3>Arte estática para feed</h3><strong>R$ 50</strong><p>Uma peça visual personalizada para o feed.</p></article><article><span>02</span><h3>Arte para story</h3><strong>R$ 30</strong><p>Criação de uma peça vertical para stories.</p></article><article><span>03</span><h3>Adaptação para story</h3><strong>R$ 15</strong><p>Adaptação de uma arte já criada para o formato vertical.</p></article><article><span>04</span><h3>Carrossel · 3 a 5 páginas</h3><strong>R$ 90</strong><p>Conteúdo visual dividido em até cinco páginas.</p></article><article><span>05</span><h3>Carrossel · 6 a 8 páginas</h3><strong>R$ 130</strong><p>Mais espaço para desenvolver e aprofundar o conteúdo.</p></article><article><span>06</span><h3>Carrossel · 9 a 10 páginas</h3><strong>R$ 160</strong><p>Uma sequência completa para contar sua história.</p></article><article><span>07</span><h3>Capa para Reels</h3><strong>R$ 25</strong><p>Capa personalizada para valorizar seus vídeos.</p></article></div></div><div className="portfolio-creation-group"><h3>PACOTES MENSAIS</h3><div className="portfolio-photo-packages-grid"><article><span>01</span><h3>Essencial</h3><strong>R$ 350/mês</strong><p>6 artes estáticas e 2 adaptações para stories.</p></article><article className="portfolio-creation-featured"><span>02</span><h3>Presença</h3><strong>R$ 550/mês</strong><p>8 artes estáticas, 2 carrosséis de até 5 páginas e 4 adaptações para stories.</p></article><article><span>03</span><h3>Destaque</h3><strong>R$ 750/mês</strong><p>12 artes estáticas, 3 carrosséis de até 5 páginas e 6 adaptações para stories.</p></article></div></div><p className="portfolio-creation-note">Os valores não incluem planejamento estratégico, criação de legendas, publicação ou gestão de redes sociais. Solicite um orçamento para serviços personalizados.</p></section><div className="client-portfolio-signature"><span>✦</span><p>VYRA MÍDIA</p><small>MENOS DO MESMO. MAIS IMPACTO.</small></div></div></main>;
}
