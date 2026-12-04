import {requireAdmin} from "@/lib/auth";
import {AdminManager} from "@/components/admin-manager";
import Link from "next/link";
import {ArrowLeft} from "lucide-react";

export default async function AdminManagePage({searchParams}:{searchParams:Promise<{tab?:string}>}){
  const params=await searchParams;
  const {supabase}=await requireAdmin();
  const [users,products,scans]=await Promise.all([
    supabase.from("profiles").select("id,email,display_name,created_at").order("created_at",{ascending:false}).limit(100),
    supabase.from("products").select("*").order("created_at",{ascending:false}).limit(200),
    supabase.from("scan_events").select("*").order("created_at",{ascending:false}).limit(300)
  ]);
  const error=users.error?.message||products.error?.message||scans.error?.message||null;
  const initialTab=params.tab==="products"||params.tab==="scans"?params.tab:"users";
  return <div className="page-wrap"><div className="page-heading"><div><div className="eyebrow">ADMIN TOOLS</div><h1>Manage data</h1><p>Review accounts, stock items, and barcode checks.</p></div><Link className="button button-light" href="/admin"><ArrowLeft size={14}/> Admin overview</Link></div><AdminManager initialUsers={users.data??[]} initialProducts={products.data??[]} initialScans={scans.data??[]} error={error} initialTab={initialTab}/></div>;
}
