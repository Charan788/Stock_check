import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
export async function requireUser(){
  const supabase=await createClient(),{data,error}=await supabase.auth.getClaims();
  if(error||!data?.claims?.sub)redirect("/login");
  return {supabase,claims:data.claims,userId:String(data.claims.sub),email:String(data.claims.email??"")};
}
export async function requireAdmin(){
  const result=await requireUser(),meta=result.claims.app_metadata as Record<string,unknown>|undefined;
  if(meta?.role!=="admin")redirect("/dashboard?notice=admin-required");
  return result;
}
