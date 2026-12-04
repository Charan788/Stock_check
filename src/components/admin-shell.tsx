"use client";
import Link from "next/link";
import {usePathname,useRouter} from "next/navigation";
import {ArrowLeft,Boxes,LayoutDashboard,LogOut} from "lucide-react";
import {createClient} from "@/lib/supabase/client";

export function AdminShell({children,email}:{children:React.ReactNode;email:string}){
  const path=usePathname(),router=useRouter();
  const links=[{href:"/admin",label:"Overview",icon:LayoutDashboard},{href:"/admin/manage",label:"Manage data",icon:Boxes},{href:"/dashboard",label:"Shop dashboard",icon:ArrowLeft}];
  async function logout(){await createClient().auth.signOut();router.replace("/login");router.refresh()}
  return <div className="layout admin-layout"><aside className="sidebar admin-sidebar"><Link href="/admin" className="brand"><span className="brand-mark">S</span><span>stockcheck<span className="admin-brand-tag">ADMIN</span></span></Link><div className="nav-label">ADMIN AREA</div><nav className="nav">{links.map(({href,label,icon:Icon})=><Link key={href} href={href} className={"nav-link "+(path===href?"active":"")}><Icon size={15}/>{label}</Link>)}</nav><div className="side-note"><span className="online"/>Admin account<br/>{email}</div></aside><main className="main"><header className="topbar admin-topbar"><div><span className="admin-top-mark"><Boxes size={14}/></span>Admin area &nbsp;/&nbsp; <strong>{links.find(x=>x.href===path)?.label??"Overview"}</strong></div><button className="button button-light" onClick={logout}><LogOut size={14}/> Sign out</button></header><div className="content">{children}</div></main></div>;
}
