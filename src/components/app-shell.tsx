"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Boxes, ClipboardList, LayoutDashboard, LogOut, Settings, ShieldCheck, ListChecks } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function AppShell({children,email,admin}:{children:React.ReactNode;email:string;admin:boolean}) {
  const path=usePathname(),router=useRouter();
  const links=[{href:"/dashboard",label:"Home",icon:LayoutDashboard},{href:"/inventory",label:"Stock list",icon:Boxes},{href:"/batch",label:"Check a list",icon:ListChecks},...(admin?[{href:"/admin",label:"Admin dashboard",icon:ShieldCheck}]:[]),{href:"/settings",label:"Account",icon:Settings}];
  async function logout(){const supabase=createClient();await supabase.auth.signOut();router.replace("/login");router.refresh()}
  return <div className="layout"><aside className="sidebar"><Link href="/dashboard" className="brand"><span className="brand-mark">S</span>stockcheck</Link><div className="nav-label">MENU</div><nav className="nav">{links.map(({href,label,icon:Icon})=><Link key={href} href={href} className={"nav-link "+(path===href?"active":"")}><Icon size={15}/>{label}</Link>)}</nav><div className="side-note"><span className="online"/>Signed in<br/>{email}</div></aside><main className="main"><header className="topbar"><div>StockCheck &nbsp;/&nbsp; <strong>{links.find(x=>x.href===path)?.label ?? "Home"}</strong></div><button className="button button-light" onClick={logout}><LogOut size={14}/> Sign out</button></header><div className="content">{children}</div></main></div>;
}
