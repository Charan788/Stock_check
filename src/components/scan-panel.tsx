"use client";
import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import type { IScannerControls } from "@zxing/browser";
import { Camera, Check, LoaderCircle, Search, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Product={name:string;brand:string;detail:string;image:string|null};
export function ScanPanel(){
  const [barcode,setBarcode]=useState(""),[expected,setExpected]=useState(""),[receiveQty,setReceiveQty]=useState("1"),[stockQuantity,setStockQuantity]=useState<number|null>(null),[busy,setBusy]=useState(false),[cameraOn,setCameraOn]=useState(false),[msg,setMsg]=useState(""),[kind,setKind]=useState<"success"|"warning"|"neutral">("neutral"),[product,setProduct]=useState<Product|null>(null),[match,setMatch]=useState<"match"|"partial"|"mismatch"|null>(null),[received,setReceived]=useState(false);
  const video=useRef<HTMLVideoElement>(null),controls=useRef<IScannerControls|null>(null);
  useEffect(()=>()=>controls.current?.stop(),[]);
  function checkDigit(input:string){const c=input.replace(/[\s-]/g,"");if(!/^\d+$/.test(c)||![8,12,13,14].includes(c.length))return {supported:false,valid:false,expected:""};let sum=0,w=3;for(let i=c.length-2;i>=0;i--){sum+=Number(c[i])*w;w=w===3?1:3}const expected=String((10-sum%10)%10);return {supported:true,valid:expected===c.at(-1),expected}}
  function compare(needle:string,p:Product){if(!needle.trim())return null;const words=needle.toLowerCase().match(/[a-z0-9]+/g)??[];if(!words.length)return null;const hay=(p.name+" "+p.brand).toLowerCase(),ratio=words.filter(w=>hay.includes(w)).length/words.length;return ratio===1?"match":ratio>=.5?"partial":"mismatch"}
  async function check(value=barcode){
    const c=value.replace(/[\s-]/g,"");setBarcode(c);setProduct(null);setMatch(null);setStockQuantity(null);setReceived(false);setReceiveQty("1");
    if(!c){setMsg("Type a barcode or scan one with your camera.");setKind("warning");return}
    const result=checkDigit(c),supabase=createClient();setBusy(true);
    if(!result.supported){setMsg("Enter an 8, 12, 13, or 14 digit barcode.");setKind("warning");await logScan(supabase,c,"unsupported",expected,"");setBusy(false);return}
    if(!result.valid){setMsg("The last digit does not match. It should be "+result.expected+". Check the number and try again.");setKind("warning");await logScan(supabase,c,"invalid",expected,"");setBusy(false);return}
    setMsg("The barcode number looks okay. Checking your stock list…");setKind("success");
    const {data:auth}=await supabase.auth.getUser();
    if(auth.user){
      const {data:item}=await supabase.from("products").select("id,barcode,name,brand,detail,image_url,quantity").eq("owner_id",auth.user.id).eq("barcode",c).maybeSingle();
      if(item){
        const local={name:item.name,brand:item.brand||"",detail:item.detail||"",image:item.image_url||null};setProduct(local);setStockQuantity(item.quantity);const verdict=compare(expected,local);setMatch(verdict);
        setMsg(verdict==="mismatch"?"This barcode is in your stock list as "+item.name+" ("+item.quantity+" in stock), but that name differs from the one you expected.":"This barcode matches "+item.name+" in your stock list. You have "+item.quantity+" in stock.");
        setKind(verdict==="mismatch"?"warning":"success");await logScan(supabase,c,verdict==="mismatch"?"mismatch":verdict==="match"?"match":"valid",expected,item.name);setBusy(false);return;
      }
    }
    try{
      const r=await fetch("https://world.openfoodfacts.org/api/v2/product/"+encodeURIComponent(c)+".json?fields=product_name,brands,image_front_small_url,categories,quantity");
      const data=await r.json();
      const listed=data.status===1&&data.product?data.product:null;
      const record:Product={name:listed?.product_name||expected.trim(),brand:listed?.brands||"",detail:listed?.quantity||listed?.categories||"",image:listed?.image_front_small_url||null};
      setProduct(record);setStockQuantity(null);
      const verdict=listed?compare(expected,record):null;setMatch(verdict);
      const message=listed?"This barcode is not in your stock list yet. We found "+record.name+" online. Check it, then add the delivery amount.":record.name?"This barcode is not in your stock list yet. Add the delivery amount and save it as "+record.name+".":"This barcode is not in your stock list yet. Enter its product name above, then scan it again to add stock.";
      setMsg(verdict==="mismatch"?"This barcode is not in your stock list. The online product name differs from the name you expected. Check the item before adding it.":verdict==="partial"?"This barcode is not in your stock list. Some name words match the online product. Check the item before adding it.":message);
      setKind(verdict==="mismatch"?"warning":"neutral");await logScan(supabase, c, verdict==="mismatch"?"mismatch":"valid", expected, listed?record.name:"");
    }catch{const record:Product={name:expected.trim(),brand:"",detail:"",image:null};setProduct(record);setStockQuantity(null);setMatch(null);setMsg(record.name?"This barcode is not in your stock list. You can add it as "+record.name+".":"This barcode is not in your stock list. Enter the product name above to add it.");setKind("neutral");await logScan(supabase,c,"valid",expected,"")}
    setBusy(false);
  }
  async function logScan(client:ReturnType<typeof createClient>,code:string,status:string,expect:string,found:string){const {data}=await client.auth.getUser();if(!data.user)return;await client.from("scan_events").insert({owner_id:data.user.id,barcode:code,expected_name:expect||null,matched_name:found||null,status})}
  async function receiveStock(){
    const amount=Number(receiveQty),name=product?.name.trim();
    if(!product||!name){setMsg("Type the product name above before adding it to your stock list.");setKind("warning");return}
    if(!Number.isSafeInteger(amount)||amount<1){setMsg("Enter a quantity of 1 or more.");setKind("warning");return}
    const client=createClient();setBusy(true);const {data,error}=await client.rpc("receive_stock",{p_barcode:barcode.replace(/[\s-]/g,""),p_product_name:name,p_brand:product.brand||null,p_quantity:amount});setBusy(false);
    if(error){setMsg("Could not update the stock count. Ask your app admin to apply the stock update in Supabase.");setKind("warning");return}
    const updated=Array.isArray(data)?data[0]:data;setStockQuantity(updated?.quantity??(stockQuantity??0)+amount);setReceived(true);setMsg("Added "+amount+" to your stock. You now have "+(updated?.quantity??(stockQuantity??0)+amount)+" in stock.");setKind("success");
  }
  async function startCamera(){
    if(!navigator.mediaDevices?.getUserMedia){setMsg("This browser cannot open the camera. Open StockCheck in Safari or Chrome, or type the barcode instead.");setKind("neutral");return}
    setCameraOn(true);setMsg("Point your camera at the barcode.");setKind("neutral");
    try{const reader=new BrowserMultiFormatReader();controls.current=await reader.decodeFromVideoDevice(undefined,video.current??undefined,(result)=>{if(result){const code=result.getText();stopCamera();setBarcode(code);void check(code)}})}
    catch{controls.current?.stop();controls.current=null;setCameraOn(false);setMsg("The camera did not open. Allow camera access in your browser settings, then try again. You can also type the barcode.");setKind("neutral")}
  }
  function stopCamera(){controls.current?.stop();controls.current=null;setCameraOn(false)}
  return <section className="surface scan-panel"><h2>Check new stock</h2><p>Scan an item to see if it is on your stock list and how many you already have.</p><div className="field-stack"><label><span className="field-label">Product you expect <span style={{textTransform:"none",letterSpacing:0}}>(optional)</span></span><input className="field" value={expected} onChange={e=>setExpected(e.target.value)} placeholder="e.g. oat milk, 1 litre"/></label><label><span className="field-label">Barcode number</span><input className="field code" value={barcode} onChange={e=>setBarcode(e.target.value)} onKeyDown={e=>e.key==="Enter"&&void check()} inputMode="numeric" placeholder="Type or scan the barcode"/></label></div><div className="scan-actions"><button className="button button-primary" onClick={()=>void check()} disabled={busy}>{busy?<LoaderCircle size={14} className="spin"/>:<Search size={14}/>} Check stock</button><button className="button" onClick={()=>cameraOn?stopCamera():void startCamera()}><Camera size={14}/> {cameraOn?"Stop camera":"Scan with camera"}</button></div><video ref={video} muted playsInline autoPlay style={{display:cameraOn?"block":"none",width:"100%",borderRadius:6,marginTop:10}}/>{msg&&<div className={"scan-result "+kind}><strong>{kind==="success"?"Stock checked":kind==="warning"?"Check this":"About this item"}</strong>{msg}{product&&<div className="catalog-product">{product.image&&<img src={product.image} alt=""/>}<div className="catalog-copy">{stockQuantity===null?<label><b>Product name</b><input className="field" value={product.name} onChange={e=>setProduct({...product,name:e.target.value})} placeholder="Type the product name"/></label>:<b>{product.name}</b>}<span>{stockQuantity===null?"Not in your stock list yet":stockQuantity+" currently in stock"}{product.brand?" · "+product.brand:""}{product.detail?" · "+product.detail:""}</span></div></div>}{product&&<div className="receive-row"><label><span className="field-label">How many arrived?</span><input className="field" type="number" min="1" step="1" value={receiveQty} onChange={e=>{setReceiveQty(e.target.value);setReceived(false)}}/></label><button className="button button-primary" onClick={()=>void receiveStock()} disabled={busy||received}>{busy?<LoaderCircle size={14} className="spin"/>:received?<Check size={13}/>:<Save size={13}/>} {received?"Added to stock":"Add delivery"}</button></div>}{product&&match&&<div className={"match-line "+match}>{match==="match"?"✓ Name matches":match==="partial"?"~ Some words match":"! Name may differ"} · compared with the product name and brand</div>}</div>}</section>;
}
