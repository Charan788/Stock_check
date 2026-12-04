"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Boxes, ClipboardList, LayoutDashboard, LogOut, Settings, ShieldCheck, ListChecks } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function AppShell({children,email,admin}:{children:React.ReactNode;email:string;admin:boolean}) {
  const path=usePathname(),router=useRouter();
  const links=[{href:"/dashboard",label:"Overview",icon:LayoutDashboard},{href:"/inventory",label:"Inventory",icon:Boxes},{href:"/batch",label:"Batch check",icon:ListChecks},...(admin?[{href:"/admin",label:"Admin control",icon:ShieldCheck}]:[]),{href:"/settings",label:"Settings",icon:Settings}];
  async function logout(){const supabase=createClient();await supabase.auth.signOut();router.replace("/login");router.refresh()}
  return <div className="layout"><aside className="sidebar"><Link href="/dashboard" className="brand"><span className="brand-mark">S</span>stockcheck</Link><div className="nav-label">WORKSPACE</div><nav className="nav">{links.map(({href,label,icon:Icon})=><Link key={href} href={href} className={"nav-link "+(path===href?"active":"")}><Icon size={15}/>{label}</Link>)}</nav><div className="side-note"><span className="online"/>Signed in<br/>{email}</div></aside><main className="main"><header className="topbar"><div>Stockroom &nbsp;/&nbsp; <strong>{links.find(x=>x.href===path)?.label ?? "Workspace"}</strong></div><button className="button button-light" onClick={logout}><LogOut size={14}/> Sign out</button></header><div className="content">{children}</div></main></div>;
}
