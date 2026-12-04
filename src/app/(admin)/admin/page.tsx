import Link from "next/link";
import {ArrowUpRight,Boxes,CircleAlert,ClipboardCheck,Users} from "lucide-react";
import {requireAdmin} from "@/lib/auth";

const statusName=(status:string)=>status==="match"?"Name matches":status==="mismatch"?"Name may differ":status==="invalid"?"Check again":status==="unsupported"?"Check number":"Number looks okay";

export default async function AdminDashboardPage(){
  const {supabase}=await requireAdmin();
  const [accounts,items,checks,review,recent]=await Promise.all([
    supabase.from("profiles").select("id",{count:"exact",head:true}),
    supabase.from("products").select("id",{count:"exact",head:true}),
    supabase.from("scan_events").select("id",{count:"exact",head:true}),
    supabase.from("scan_events").select("id",{count:"exact",head:true}).in("status",["invalid","mismatch"]),
    supabase.from("scan_events").select("id,owner_id,barcode,expected_name,matched_name,status,created_at").order("created_at",{ascending:false}).limit(8)
  ]);
  const events=recent.data??[];
  const ownerIds=[...new Set(events.map((x:any)=>x.owner_id))];
  const profiles=ownerIds.length?await supabase.from("profiles").select("id,email").in("id",ownerIds):{data:[]};
  const emails=new Map((profiles.data??[]).map((x:any)=>[x.id,x.email]));
  const error=[accounts.error,items.error,checks.error,review.error,recent.error].find(Boolean);

  return <div className="page-wrap admin-dashboard">
    <div className="page-heading"><div><div className="eyebrow">STOCKCHECK · ADMIN</div><h1>Admin overview</h1><p>See what is happening across StockCheck and manage accounts, stock items, and checks.</p></div><Link className="button button-primary" href="/admin/manage">Manage data <ArrowUpRight size={14}/></Link></div>
    <section className="admin-welcome"><div><div className="admin-welcome-label"><span className="admin-live-dot"/>LIVE SERVICE OVERVIEW</div><h2>Everything in one place.</h2><p>These totals include all StockCheck accounts. Each shop still sees only its own stock.</p></div><Link href="/dashboard" className="admin-welcome-link">Open shop dashboard <ArrowUpRight size={14}/></Link></section>
    <div className="stat-grid admin-stat-grid">
      <article className="stat-card"><span>Accounts</span><strong>{accounts.count??0}</strong><small><Users size={13}/> Registered StockCheck users</small></article>
      <article className="stat-card"><span>Stock items</span><strong>{items.count??0}</strong><small><Boxes size={13}/> Across all shop lists</small></article>
      <article className="stat-card"><span>Barcode checks</span><strong>{checks.count??0}</strong><small><ClipboardCheck size={13}/> Saved check history</small></article>
      <article className="stat-card"><span>Need another look</span><strong>{review.count??0}</strong><small><CircleAlert size={13}/> Number or name did not match</small></article>
    </div>
    {error&&<div className="scan-result warning"><strong>Some totals could not load</strong>Check the Supabase setup and try again.</div>}
    <section className="surface admin-activity"><div className="surface-head"><div><div className="eyebrow">LATEST ACTIVITY</div><h2>Recent barcode checks</h2></div><Link className="text-link" href="/admin/manage?tab=scans">View all checks <ArrowUpRight size={13}/></Link></div>
      {events.length?<div className="table-scroll"><table><thead><tr><th>Item</th><th>Barcode</th><th>Account</th><th>Result</th><th>When</th></tr></thead><tbody>{events.map((x:any)=><tr key={x.id}><td><b>{x.matched_name||x.expected_name||"Barcode check"}</b></td><td className="code">{x.barcode}</td><td>{emails.get(x.owner_id)||"StockCheck user"}</td><td><span className={"status-pill "+(x.status==="invalid"||x.status==="mismatch"?"invalid":"")}>{statusName(x.status)}</span></td><td>{new Date(x.created_at).toLocaleString()}</td></tr>)}</tbody></table></div>:<div className="empty-state">No barcode checks have been saved yet.</div>}
    </section>
    <section className="admin-quick-links"><Link className="admin-quick-card" href="/admin/manage?tab=users"><span className="admin-quick-icon"><Users size={17}/></span><span><b>Review accounts</b><small>Find user accounts</small></span><ArrowUpRight size={15}/></Link><Link className="admin-quick-card" href="/admin/manage?tab=products"><span className="admin-quick-icon"><Boxes size={17}/></span><span><b>Review stock items</b><small>Check products and quantities</small></span><ArrowUpRight size={15}/></Link><Link className="admin-quick-card" href="/admin/manage?tab=scans"><span className="admin-quick-icon"><ClipboardCheck size={17}/></span><span><b>Review checks</b><small>See barcode results and issues</small></span><ArrowUpRight size={15}/></Link></section>
  </div>;
}
