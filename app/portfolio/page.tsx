"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "../../supabase";

type Service = { id: string; name: string; description: string | null; introduction: string | null; specifications: string | null; category: string; price: number | null; price_label: string | null; is_portfolio_visible: boolean; active: boolean; display_order: number };
type ServiceItem = { id?: string; title: string; description: string; price: string; price_label: string };
type GalleryImage = { id: string; storage_path: string; alt_text: string | null; display_order: number; url?: string };

const emptyItem = (): ServiceItem => ({ title: "", description: "", price: "", price_label: "" });

export default function AdminPortfolioPage() {
  const router = useRouter();
  const [services, setServices] = useState<Service[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [items, setItems] = useState<ServiceItem[]>([]);
  const [gallery, setGallery] = useState<GalleryImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Serviço");
  const [description, setDescription] = useState("");
  const [introduction, setIntroduction] = useState("");
  const [specifications, setSpecifications] = useState("");
  const [price, setPrice] = useState("");
  const [priceLabel, setPriceLabel] = useState("");
  const [visible, setVisible] = useState(true);
  const [active, setActive] = useState(true);

  async function loadServices(keepId?: string | null) {
    const sb = supabaseBrowser();
    const { data, error } = await sb.from("services").select("*").order("display_order").order("created_at", { ascending: false });
    if (error) throw error;
    const list = (data ?? []) as Service[];
    setServices(list);
    const nextId = keepId && list.some(s => s.id === keepId) ? keepId : selectedId && list.some(s => s.id === selectedId) ? selectedId : null;
    if (nextId) await selectService(nextId);
    else clearEditor();
  }

  async function selectService(id: string) {
    const sb = supabaseBrowser();
    const service = services.find(s => s.id === id);
    setSelectedId(id);
    if (service) {
      setName(service.name); setCategory(service.category || "Serviço"); setDescription(service.description || "");
      setIntroduction(service.introduction || ""); setSpecifications(service.specifications || "");
      setPrice(service.price === null ? "" : String(service.price)); setPriceLabel(service.price_label || "");
      setVisible(service.is_portfolio_visible); setActive(service.active);
    }
    const [{ data: itemRows, error: itemError }, { data: imageRows, error: imageError }] = await Promise.all([
      sb.from("service_items").select("*").eq("service_id", id).order("display_order"),
      sb.from("service_gallery").select("*").eq("service_id", id).order("display_order"),
    ]);
    if (itemError || imageError) { setMessage((itemError || imageError)?.message || "Não foi possível abrir o serviço."); return; }
    setItems((itemRows || []).map((x: any) => ({ id: x.id, title: x.title, description: x.description || "", price: x.price === null ? "" : String(x.price), price_label: x.price_label || "" })));
    const images = await Promise.all((imageRows || []).map(async (x: any) => {
      const { data } = await sb.storage.from("service-portfolio").createSignedUrl(x.storage_path, 3600);
      return { ...x, url: data?.signedUrl };
    }));
    setGallery(images);
  }

  function clearEditor() {
    setSelectedId(null); setName(""); setCategory("Serviço"); setDescription(""); setIntroduction(""); setSpecifications("");
    setPrice(""); setPriceLabel(""); setVisible(true); setActive(true); setItems([]); setGallery([]);
  }

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const sb = supabaseBrowser();
        const { data: auth } = await sb.auth.getUser();
        if (!auth.user) { router.replace("/login"); return; }
        const { data: profile } = await sb.from("profiles").select("role").eq("id", auth.user.id).single();
        if (profile?.role !== "admin") { router.replace(profile?.role === "client" ? "/cliente" : "/login"); return; }
        const { data, error } = await sb.from("services").select("*").order("display_order").order("created_at", { ascending: false });
        if (error) throw error;
        if (mounted) setServices((data || []) as Service[]);
      } catch (e) { if (mounted) setMessage(e instanceof Error ? e.message : "Não foi possível carregar os serviços."); }
      finally { if (mounted) setLoading(false); }
    })();
    return () => { mounted = false; };
  }, [router]);

  async function saveService(event: FormEvent) {
    event.preventDefault(); setSaving(true); setMessage("");
    try {
      const sb = supabaseBrowser();
      const payload = {
        name: name.trim(), category: category.trim() || "Serviço", description: description.trim() || null,
        introduction: introduction.trim() || null, specifications: specifications.trim() || null,
        price: price.trim() ? Number(price.replace(",", ".")) : null, price_label: priceLabel.trim() || null,
        is_portfolio_visible: visible, active, updated_at: new Date().toISOString(),
      };
      if (payload.price !== null && (!Number.isFinite(payload.price) || payload.price < 0)) throw new Error("Informe um preço válido.");
      const result = selectedId
        ? await sb.from("services").update(payload).eq("id", selectedId).select("id").single()
        : await sb.from("services").insert(payload).select("id").single();
      if (result.error) throw result.error;
      const id = result.data.id as string;
      if (items.length || selectedId) {
        const { error: deleteError } = await sb.from("service_items").delete().eq("service_id", id);
        if (deleteError) throw deleteError;
        const validItems = items.filter(x => x.title.trim()).map((x, index) => ({
          service_id: id, title: x.title.trim(), description: x.description.trim() || null,
          price: x.price.trim() ? Number(x.price.replace(",", ".")) : null,
          price_label: x.price_label.trim() || null, display_order: index,
        }));
        if (validItems.length) {
          const { error: insertError } = await sb.from("service_items").insert(validItems);
          if (insertError) throw insertError;
        }
      }
      const { data, error } = await sb.from("services").select("*").order("display_order").order("created_at", { ascending: false });
      if (error) throw error;
      setServices((data || []) as Service[]);
      setSelectedId(id);
      const saved = (data || []).find((s: Service) => s.id === id) as Service | undefined;
      if (saved) {
        setName(saved.name); setCategory(saved.category); setDescription(saved.description || ""); setIntroduction(saved.introduction || "");
        setSpecifications(saved.specifications || ""); setPrice(saved.price === null ? "" : String(saved.price)); setPriceLabel(saved.price_label || "");
        setVisible(saved.is_portfolio_visible); setActive(saved.active);
      }
      setMessage("Serviço salvo! Agora você pode adicionar imagens à galeria.");
      await selectService(id);
    } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível salvar o serviço."); }
    finally { setSaving(false); }
  }

  async function uploadImages(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = Array.from(input.files || []);
    if (!files.length) return;
    if (!selectedId) {
      setMessage("Salve e selecione um serviço antes de adicionar imagens.");
      input.value = "";
      return;
    }
    setUploading(true);
    setMessage(files.length === 1 ? "Preparando " + files[0].name + "..." : "Preparando " + files.length + " imagens...");
    try {
      const sb = supabaseBrowser();
      let uploaded = 0;
      for (const file of files) {
        const extension = file.name.split(".").pop()?.toLowerCase() || "";
        const mimeByExtension: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
        const contentType = file.type || mimeByExtension[extension];
        if (!contentType || !["image/jpeg", "image/png", "image/webp"].includes(contentType)) {
          throw new Error("O arquivo " + file.name + " não é JPG, PNG ou WEBP. Escolha uma imagem nesses formatos.");
        }
        if (file.size > 15 * 1024 * 1024) throw new Error("A imagem " + file.name + " ultrapassa o limite de 15 MB.");
        const ext = contentType === "image/jpeg" ? "jpg" : contentType.split("/")[1];
        const path = selectedId + "/" + crypto.randomUUID() + "." + ext;
        setMessage("Enviando " + file.name + "...");
        const { error: uploadError } = await sb.storage.from("service-portfolio").upload(path, file, { contentType, upsert: false });
        if (uploadError) throw new Error("Falha ao enviar " + file.name + ": " + uploadError.message);
        const { error: rowError } = await sb.from("service_gallery").insert({ service_id: selectedId, storage_path: path, alt_text: file.name, display_order: gallery.length + uploaded });
        if (rowError) {
          await sb.storage.from("service-portfolio").remove([path]);
          throw new Error("A imagem foi enviada, mas não pôde ser adicionada à galeria: " + rowError.message);
        }
        uploaded++;
      }
      await selectService(selectedId);
      setMessage(uploaded === 1 ? "Imagem adicionada à galeria com sucesso." : uploaded + " imagens adicionadas à galeria com sucesso.");
    } catch (e) {
      console.error("Erro ao adicionar imagens ao portfólio:", e);
      setMessage(e instanceof Error ? e.message : "Não foi possível enviar as imagens. Tente novamente.");
    } finally {
      input.value = "";
      setUploading(false);
    }
  }

  async function deleteImage(image: GalleryImage) {
    if (!window.confirm("Deseja excluir esta imagem do portfólio?")) return;
    const sb = supabaseBrowser();
    const { error } = await sb.from("service_gallery").delete().eq("id", image.id);
    if (error) { setMessage(error.message); return; }
    await sb.storage.from("service-portfolio").remove([image.storage_path]);
    setGallery(current => current.filter(x => x.id !== image.id));
    setMessage("Imagem removida.");
  }

  async function deleteService(service: Service) {
    if (!window.confirm('Excluir o serviço "' + service.name + '" e todas as suas modalidades e imagens? Esta ação não pode ser desfeita.')) return;
    const sb = supabaseBrowser();
    const { data: images } = await sb.from("service_gallery").select("storage_path").eq("service_id", service.id);
    const { error } = await sb.from("services").delete().eq("id", service.id);
    if (error) { setMessage(error.message); return; }
    if (images?.length) await sb.storage.from("service-portfolio").remove(images.map(x => x.storage_path));
    const remaining = services.filter(s => s.id !== service.id);
    setServices(remaining);
    if (selectedId === service.id) clearEditor();
    setMessage("Serviço excluído.");
  }

  async function signOut() { await supabaseBrowser().auth.signOut(); router.replace("/login"); }
  if (loading) return <main className="app-shell"><p className="muted">Carregando portfólio...</p></main>;

  return (
    <main className="vyra-dashboard">
      <aside className="vyra-sidebar">
        <Link className="vyra-wordmark" href="/dashboard">VYRA<span>.</span></Link><p className="sidebar-kicker">MÍDIA · HUB</p><div className="sidebar-rule" /><p className="sidebar-label">ESPAÇO DE TRABALHO</p>
        <nav className="dashboard-nav" aria-label="Navegação administrativa">
          <Link className="nav-entry" href="/dashboard"><span className="nav-number">01</span><span className="nav-name">Visão geral</span></Link>
          <Link className="nav-entry" href="/clientes"><span className="nav-number">02</span><span className="nav-name">Clientes</span></Link>
          <Link className="nav-entry" href="/conteudo"><span className="nav-number">03</span><span className="nav-name">Conteúdo</span></Link>
          <Link className="nav-entry" href="/aprovacoes"><span className="nav-number">04</span><span className="nav-name">Aprovações</span></Link>
          <Link className="nav-entry" href="/arquivos"><span className="nav-number">05</span><span className="nav-name">Arquivos</span></Link>
          <Link className="nav-entry" href="/financeiro"><span className="nav-number">06</span><span className="nav-name">Financeiro</span></Link>
          <Link className="nav-entry selected" href="/portfolio"><span className="nav-number">07</span><span className="nav-name">Portfólio VYRA</span><svg className="nav-star" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 1.5 24.8 15.2 38.5 20 24.8 24.8 20 38.5 15.2 24.8 1.5 20 15.2 15.2 20 1.5Z" fill="currentColor" /></svg></Link>
        </nav>
      </aside>
      <section className="dashboard-main"><header className="dashboard-topbar"><div className="breadcrumb"><span>VYRA HUB</span><i>/</i> PORTFÓLIO</div><button className="dashboard-logout" onClick={signOut}>Sair da conta ↗</button></header>
        <div className="dashboard-content">
          <div className="dashboard-overline">✦ CATÁLOGO DE SERVIÇOS · 07 / 07</div>
          <div className="clients-page-heading"><div><p className="hero-pretitle">CADA SERVIÇO, UMA EXPERIÊNCIA.</p><h1>Portfólio<br /><em>de serviços.</em></h1><p className="hero-description">Monte apresentações completas para cada serviço: modalidades, especificações, valores e galerias de demonstração. Tudo o que você editar aqui será exibido aos clientes quando publicado.</p></div></div>
          {message && <p className="success-message user-feedback">{message}</p>}
          <div className="portfolio-admin-layout">
            <aside className="portfolio-service-picker">
              <div className="portfolio-picker-head"><span className="section-index">SERVIÇOS</span><button type="button" className="briefing-secondary" onClick={() => { clearEditor(); setMessage(""); }}>+ NOVO</button></div>
              {services.map(service => <div className={"portfolio-picker-row " + (selectedId === service.id ? "active" : "")} key={service.id}><button type="button" onClick={() => selectService(service.id)}><strong>{service.name}</strong><small>{service.is_portfolio_visible && service.active ? "PUBLICADO" : "RASCUNHO / OCULTO"}</small></button><button type="button" className="portfolio-delete" onClick={() => deleteService(service)} aria-label={"Excluir " + service.name}>×</button></div>)}
              {!services.length && <p className="briefing-empty">Nenhum serviço cadastrado.</p>}
            </aside>
            <div className="portfolio-editor">
              <form onSubmit={saveService}>
                <div className="briefing-editor-top"><label>Nome do serviço<input required value={name} onChange={e => setName(e.target.value)} placeholder="Ex.: Sessão de fotos" /></label><label>Categoria<input value={category} onChange={e => setCategory(e.target.value)} placeholder="Ex.: Fotografia" /></label></div>
                <label>Resumo do serviço<textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="Uma apresentação curta que aparece no catálogo." /></label>
                <label>Apresentação completa<textarea rows={5} value={introduction} onChange={e => setIntroduction(e.target.value)} placeholder="Conte como funciona o serviço, para quem é e o que o torna especial." /></label>
                <label>Especificações e informações<textarea rows={5} value={specifications} onChange={e => setSpecifications(e.target.value)} placeholder="Descreva etapas, equipamentos, funcionalidades, prazos, formatos ou condições." /></label>
                <div className="briefing-editor-top"><label>Preço geral (opcional)<input inputMode="decimal" value={price} onChange={e => setPrice(e.target.value)} placeholder="Ex.: 350,00" /></label><label>Texto do preço<input value={priceLabel} onChange={e => setPriceLabel(e.target.value)} placeholder="Ex.: A partir de / Consulte orçamento" /></label></div>
                <div className="portfolio-editor-options"><label><input type="checkbox" checked={visible} onChange={e => setVisible(e.target.checked)} /> Exibir para clientes</label><label><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} /> Serviço ativo</label></div>
                <div className="briefing-save-actions"><button className="button" disabled={saving}>{saving ? "Salvando..." : selectedId ? "Salvar serviço e modalidades" : "Criar serviço"}</button></div>
              </form>
              <section className="portfolio-subeditor">
                <div className="briefing-videos-head"><div><p className="section-index">MODALIDADES / TÓPICOS</p><h2>O que você oferece?</h2></div><button type="button" className="briefing-secondary" onClick={() => setItems(current => [...current, emptyItem()])}>+ ADICIONAR TÓPICO</button></div>
                {items.map((item, index) => <article className="portfolio-item-editor" key={item.id || "new-" + index}><div className="portfolio-item-head"><strong>ITEM {String(index + 1).padStart(2, "0")}</strong><button type="button" className="briefing-danger" onClick={() => setItems(current => current.filter((_, i) => i !== index))}>REMOVER</button></div><label>Nome do tópico<input value={item.title} onChange={e => setItems(current => current.map((x, i) => i === index ? { ...x, title: e.target.value } : x))} placeholder="Ex.: Ensaio individual" /></label><label>Descrição<textarea rows={2} value={item.description} onChange={e => setItems(current => current.map((x, i) => i === index ? { ...x, description: e.target.value } : x))} placeholder="O que está incluído nesta modalidade?" /></label><div className="briefing-editor-top"><label>Valor<input inputMode="decimal" value={item.price} onChange={e => setItems(current => current.map((x, i) => i === index ? { ...x, price: e.target.value } : x))} placeholder="Ex.: 250,00" /></label><label>Texto do valor<input value={item.price_label} onChange={e => setItems(current => current.map((x, i) => i === index ? { ...x, price_label: e.target.value } : x))} placeholder="Ex.: Sob consulta" /></label></div></article>)}
                {!items.length && <p className="briefing-empty">Nenhum tópico adicionado. Você pode criar quantos quiser ou deixar esta parte vazia.</p>}
              </section>
              <section className="portfolio-subeditor">
                <div className="briefing-videos-head"><div><p className="section-index">GALERIA DE DEMONSTRAÇÃO</p><h2>Imagens do serviço</h2></div></div>
                {!selectedId ? <p className="briefing-empty">Salve o serviço primeiro para começar a enviar imagens.</p> : <><label className="portfolio-upload-control">+ ADICIONAR FOTOS À GALERIA<input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={uploadImages} disabled={uploading} /></label><p className="user-form-note">JPG, PNG ou WEBP · até 15 MB por imagem · sem quantidade mínima ou limite definido no formulário.</p>{uploading && <p className="client-module-muted">Enviando imagens...</p>}<div className="portfolio-admin-gallery">{gallery.map(image => <div className="portfolio-admin-image" key={image.id}>{image.url && <img src={image.url} alt={image.alt_text || "Imagem do portfólio"} />}<button type="button" onClick={() => deleteImage(image)}>EXCLUIR</button></div>)}</div>{!gallery.length && <p className="briefing-empty">Sua galeria ainda está vazia. Adicione a primeira imagem quando quiser.</p>}</>}
              </section>
            </div>
          </div>
          <footer className="dashboard-footer"><span>VYRA MÍDIA © 2026</span><span>MENOS DO MESMO. <b>MAIS IMPACTO.</b></span></footer>
        </div>
      </section>
    </main>
  );
}
