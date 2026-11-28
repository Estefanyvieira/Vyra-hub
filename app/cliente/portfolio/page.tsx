"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "../../../supabase";

type Service = { id: string; name: string; description: string | null; introduction: string | null; specifications: string | null; category: string; price: number | null; price_label: string | null };
type ServiceItem = { id: string; service_id: string; title: string; description: string | null; price: number | null; price_label: string | null; display_order: number };
type GalleryImage = { id: string; service_id: string; storage_path: string; alt_text: string | null; display_order: number; url?: string };

function formatPrice(price: number | null, label: string | null) {
  if (label) return label;
  if (price !== null) return "R$ " + Number(price).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
  return "Consulte condições";
}

export default function ClientPortfolioPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [items, setItems] = useState<ServiceItem[]>([]);
  const [gallery, setGallery] = useState<GalleryImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const sb = supabaseBrowser();
      const { data, error: serviceError } = await sb.from("services")
        .select("id,name,description,introduction,specifications,category,price,price_label")
        .eq("active", true).eq("is_portfolio_visible", true).order("display_order");
      if (serviceError) { if (active) { setError("Não foi possível carregar o portfólio neste momento."); setLoading(false); } return; }
      const list = (data || []) as Service[];
      const ids = list.map(s => s.id);
      if (!ids.length) { if (active) { setServices([]); setLoading(false); } return; }
      const [{ data: itemRows, error: itemError }, { data: imageRows, error: imageError }] = await Promise.all([
        sb.from("service_items").select("*").in("service_id", ids).order("display_order"),
        sb.from("service_gallery").select("*").in("service_id", ids).order("display_order"),
      ]);
      if (itemError || imageError) { if (active) { setError("Não foi possível carregar todos os detalhes do portfólio."); setLoading(false); } return; }
      const signedImages = await Promise.all((imageRows || []).map(async (image: any) => {
        const { data: signed } = await sb.storage.from("service-portfolio").createSignedUrl(image.storage_path, 3600);
        return { ...image, url: signed?.signedUrl };
      }));
      if (!active) return;
      setServices(list);
      setItems((itemRows || []) as ServiceItem[]);
      setGallery(signedImages);
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, []);

  return (
    <main className="client-module-page client-portfolio-page">
      <div className="client-module-content">
        <p className="client-module-kicker">ESTRATÉGIA · CRIATIVIDADE · POSSIBILIDADES</p>
        <h1>Portfólio <em>VYRA.</em></h1>
        <p className="client-module-intro">Ideias que ganham forma. Explore nossos serviços, conheça as possibilidades e descubra o que podemos criar para a sua marca.</p>
        {loading ? <p className="client-module-muted">Preparando o portfólio...</p> : error ? <p className="client-module-error">{error}</p> : services.length === 0 ? (
          <div className="client-module-empty"><span>✦</span><h2>Novas possibilidades em breve.</h2><p>Estamos preparando apresentações especiais para você.</p></div>
        ) : (
          <div className="client-portfolio-services">
            {services.map((service, index) => {
              const serviceItems = items.filter(item => item.service_id === service.id);
              const serviceImages = gallery.filter(image => image.service_id === service.id && image.url);
              const message = encodeURIComponent("Olá, VYRA! Tenho interesse no serviço " + service.name + ". Gostaria de receber mais informações.");
              return (
                <article className="client-portfolio-service" key={service.id}>
                  <header className="client-portfolio-service-head">
                    <div><span className="client-portfolio-index">SERVIÇO {String(index + 1).padStart(2, "0")} · {service.category}</span><h2>{service.name}<i>.</i></h2>{service.description && <p>{service.description}</p>}</div>
                    <div className="client-portfolio-main-price"><small>INVESTIMENTO</small><strong>{formatPrice(service.price, service.price_label)}</strong></div>
                  </header>
                  {service.introduction && <div className="client-portfolio-introduction"><p className="client-portfolio-label">SOBRE O SERVIÇO</p><p>{service.introduction}</p></div>}
                  {serviceItems.length > 0 && <section className="client-portfolio-items"><p className="client-portfolio-label">OPÇÕES E MODALIDADES</p><div className="client-portfolio-item-grid">{serviceItems.map(item => <div className="client-portfolio-item" key={item.id}><span>✦</span><h3>{item.title}</h3>{item.description && <p>{item.description}</p>}<strong>{formatPrice(item.price, item.price_label)}</strong></div>)}</div></section>}
                  {service.specifications && <section className="client-portfolio-specs"><p className="client-portfolio-label">ESPECIFICAÇÕES E DIFERENCIAIS</p><p>{service.specifications}</p></section>}
                  {serviceImages.length > 0 && <section className="client-portfolio-gallery-section"><p className="client-portfolio-label">GALERIA · VYRA EM PROJETO</p><div className="client-portfolio-mosaic">{serviceImages.map((image, imageIndex) => <figure className={"client-portfolio-mosaic-item mosaic-" + (imageIndex % 7)} key={image.id}><img src={image.url} alt={image.alt_text || ("Imagem de " + service.name)} loading="lazy" /></figure>)}</div></section>}
                  <div className="client-portfolio-service-footer"><span>VAMOS TIRAR SUA IDEIA DO PAPEL?</span><a className="client-service-cta" href={"https://wa.me/5541999927975?text=" + message} target="_blank" rel="noreferrer">TENHO INTERESSE <b>↗</b></a></div>
                </article>
              );
            })}
          </div>
        )}
        <div className="client-portfolio-signature"><span>✦</span><p>VYRA MÍDIA</p><small>MENOS DO MESMO. MAIS IMPACTO.</small></div>
      </div>
    </main>
  );
}
