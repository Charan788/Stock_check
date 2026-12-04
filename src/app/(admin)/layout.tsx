import {requireAdmin} from "@/lib/auth";
import {AdminShell} from "@/components/admin-shell";

export default async function AdminLayout({children}:{children:React.ReactNode}){
  const {email}=await requireAdmin();
  return <AdminShell email={email}>{children}</AdminShell>;
}
