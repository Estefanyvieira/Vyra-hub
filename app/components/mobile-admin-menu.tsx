"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const modules = [
  { number: "01", label: "Visão geral", href: "/dashboard" },
  { number: "02", label: "Calendário geral", href: "/conteudo#calendario-geral" },
  { number: "03", label: "Clientes", href: "/clientes" },
  { number: "04", label: "Conteúdo", href: "/conteudo" },
  { number: "05", label: "Aprovações", href: "/aprovacoes" },
  { number: "06", label: "Arquivos", href: "/arquivos" },
  { number: "07", label: "Financeiro dos clientes", href: "/financeiro" },
  { number: "08", label: "Portfólio VYRA", href: "/portfolio" },
  { number: "09", label: "Financeiro VYRA", href: "/financeiro-vyra" },
];

export default function MobileAdminMenu() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [calendarActive, setCalendarActive] = useState(false);

  useEffect(() => {
    const syncCalendarHash = () => setCalendarActive(window.location.hash === "#calendario-geral");
    syncCalendarHash();
    window.addEventListener("hashchange", syncCalendarHash);
    return () => window.removeEventListener("hashchange", syncCalendarHash);
  }, [pathname]);
  if (!pathname || pathname === "/" || pathname.startsWith("/login") || pathname === "/cliente" || pathname.startsWith("/cliente/") || pathname.startsWith("/reset-password")) return null;

  return (
    <div className="mobile-admin-navigation">
      <header className="mobile-admin-bar">
        <Link href="/dashboard" className="mobile-admin-brand" onClick={() => setOpen(false)} aria-label="VYRA HUB início">
          VYRA<span>.</span><i aria-hidden="true">✦</i>
        </Link>
        <button
          type="button"
          className={open ? "mobile-admin-toggle is-open" : "mobile-admin-toggle"}
          aria-label={open ? "Fechar menu de módulos" : "Abrir menu de módulos"}
          aria-expanded={open}
          onClick={() => setOpen(value => !value)}
        >
          <span /><span /><span />
        </button>
      </header>
      {open && (
        <>
          <button className="mobile-admin-backdrop" aria-label="Fechar menu" onClick={() => setOpen(false)} />
          <nav className="mobile-admin-drawer" aria-label="Módulos administrativos">
            <p>ESPAÇO DE TRABALHO</p>
            {modules.map(item => {
              const active = item.href === "/conteudo#calendario-geral"
                ? pathname === "/conteudo" && calendarActive
                : pathname === item.href || (item.href !== "/dashboard" && item.href !== "/conteudo" && pathname.startsWith(item.href + "/")) || (item.href === "/conteudo" && pathname === "/conteudo" && !calendarActive);
              return (
                <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className={active ? "mobile-admin-link active" : "mobile-admin-link"}>
                  <span>{item.number}</span>{item.label}{active && <i>✦</i>}
                </Link>
              );
            })}
            <div className="mobile-admin-signature">✦ <span>MENOS DO MESMO.<br />MAIS IMPACTO.</span></div>
          </nav>
        </>
      )}
    </div>
  );
}
