import {requireUser} from "@/lib/auth";
import {InventoryManager} from "@/components/inventory-manager";
export default async function InventoryPage(){const {supabase,userId}=await requireUser(),{data,error}=await supabase.from("products").select("*").eq("owner_id",userId).order("created_at",{ascending:false});return <div className="page-wrap"><div className="page-heading"><div><div className="eyebrow">Your stockroom</div><h1>Inventory.</h1><p>Products you saved after barcode and catalog review.</p></div></div><InventoryManager initialItems={data??[]} error={error?.message??null}/></div>}
