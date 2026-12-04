import {AppShell} from "@/components/app-shell";
import {requireUser} from "@/lib/auth";
export default async function WorkspaceLayout({children}:{children:React.ReactNode}){const {supabase,claims,email,userId}=await requireUser(),meta=claims.app_metadata as Record<string,unknown>|undefined;await supabase.from("profiles").upsert({id:userId,email},{onConflict:"id"});return <AppShell email={email} admin={meta?.role==="admin"}>{children}</AppShell>}
