"use client";
import {useRouter} from "next/navigation";
import {LogOut,ShieldCheck} from "lucide-react";
import {createClient} from "@/lib/supabase/client";
export function SettingsPanel({email,role}:{email:string;role:string}){const router=useRouter();async function out(){await createClient().auth.signOut();router.replace("/login");router.refresh()}return <section className="settings-card"><div className="eyebrow">Signed-in profile</div><div className="setting-row"><span>Email</span><b>{email}</b></div><div className="setting-row"><span>Access level</span><b style={{display:"flex",alignItems:"center",gap:5}}><ShieldCheck size={13}/>{role}</b></div><div style={{paddingTop:14}}><button className="button danger" onClick={out}><LogOut size={13}/> Sign out</button></div></section>}
