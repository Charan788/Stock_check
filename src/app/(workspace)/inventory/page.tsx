import {requireUser} from "@/lib/auth";
import {InventoryManager} from "@/components/inventory-manager";
export default async function InventoryPage(){const {supabase,userId}=await requireUser(),{data,error}=await supabase.from("products").select("*").eq("owner_id",userId).order("created_at",{ascending:false});return <div className="page-wrap"><div className="page-heading"><div><div className="eyebrow">YOUR ITEMS</div><h1>Stock list</h1><p>Items you saved after checking their barcode.</p></div></div><InventoryManager initialItems={data??[]} error={error?.message??null}/></div>}
