"use client";
import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import type { IScannerControls } from "@zxing/browser";
import { Camera, Check, LoaderCircle, Search, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Product={name:string;brand:string;detail:string;image:string|null};
export function ScanPanel(){
  const [barcode,setBarcode]=useState(""),[expected,setExpected]=useState(""),[busy,setBusy]=useState(false),[cameraOn,setCameraOn]=useState(false),[msg,setMsg]=useState(""),[kind,setKind]=useState<"success"|"warning"|"neutral">("neutral"),[product,setProduct]=useState<Product|null>(null),[match,setMatch]=useState<"match"|"partial"|"mismatch"|null>(null),[saved,setSaved]=useState(false);
  const video=useRef<HTMLVideoElement>(null),controls=useRef<IScannerControls|null>(null);
  useEffect(()=>()=>controls.current?.stop(),[]);
  function checkDigit(input:string){const c=input.replace(/[\s-]/g,"");if(!/^\d+$/.test(c)||![8,12,13,14].includes(c.length))return {supported:false,valid:false,expected:""};let sum=0,w=3;for(let i=c.length-2;i>=0;i--){sum+=Number(c[i])*w;w=w===3?1:3}const expected=String((10-sum%10)%10);return {supported:true,valid:expected===c.at(-1),expected}}
  function compare(needle:string,p:Product){if(!needle.trim())return null;const words=needle.toLowerCase().match(/[a-z0-9]+/g)??[];if(!words.length)return null;const hay=(p.name+" "+p.brand).toLowerCase(),ratio=words.filter(w=>hay.includes(w)).length/words.length;return ratio===1?"match":ratio>=.5?"partial":"mismatch"}
  async function check(value=barcode){
    const c=value.replace(/[\s-]/g,"");setBarcode(c);setProduct(null);setMatch(null);setSaved(false);
    if(!c){setMsg("Type a barcode or scan one with your camera.");setKind("warning");return}
    const result=checkDigit(c),supabase=createClient();setBusy(true);
    if(!result.supported){setMsg("Enter an 8, 12, 13, or 14 digit barcode.");setKind("warning");await logScan(supabase,c,"unsupported",expected,"");setBusy(false);return}
    if(!result.valid){setMsg("The last digit does not match. It should be "+result.expected+". Check the number and try again.");setKind("warning");await logScan(supabase,c,"invalid",expected,"");setBusy(false);return}
    setMsg("The barcode number looks okay. Looking for its product name…");setKind("success");
    try{
      const r=await fetch("https://world.openfoodfacts.org/api/v2/product/"+encodeURIComponent(c)+".json?fields=product_name,brands,image_front_small_url,categories,quantity");
      const data=await r.json();
      if(data.status!==1||!data.product){setMsg("The barcode number looks okay, but we could not find a product name online.");setKind("neutral");await logScan(supabase,c,"valid",expected,"");setBusy(false);return}
      const p=data.product,record={name:p.product_name||"Name not listed",brand:p.brands||"",detail:p.quantity||p.categories||"",image:p.image_front_small_url||null};setProduct(record);
      const verdict=compare(expected,record);setMatch(verdict);
      const status=verdict==="mismatch"?"mismatch":verdict==="match"?"match":"valid";
      setMsg(verdict==="match"?"The product name matches what you expected.":verdict==="partial"?"Some of the name matches. Check the label on the pack.":verdict==="mismatch"?"This may be a different product. Check the pack before adding it.":"The barcode number looks okay. Check this product name against the pack.");
      setKind(verdict==="mismatch"?"warning":"success");await logScan(supabase,c,status,expected,record.name);
    }catch{setMsg("We could not look up the product name. Check your internet connection. The barcode number itself looks okay.");setKind("neutral");await logScan(supabase,c,"valid",expected,"")}
    setBusy(false);
  }
  async function logScan(client:ReturnType<typeof createClient>,code:string,status:string,expect:string,found:string){const {data}=await client.auth.getUser();if(!data.user)return;await client.from("scan_events").insert({owner_id:data.user.id,barcode:code,expected_name:expect||null,matched_name:found||null,status})}
  async function saveProduct(){if(!product)return;const client=createClient(),{data}=await client.auth.getUser();if(!data.user)return;const {error}=await client.from("products").upsert({owner_id:data.user.id,barcode:barcode.replace(/[\s-]/g,""),name:product.name,brand:product.brand||null,detail:product.detail||null,image_url:product.image},{onConflict:"owner_id,barcode"});if(error){setMsg("We could not save this item. Ask your app admin for help.");setKind("warning")}else setSaved(true)}
  async function startCamera(){
    if(!navigator.mediaDevices?.getUserMedia){setMsg("This browser cannot open the camera. Open StockCheck in Safari or Chrome, or type the barcode instead.");setKind("neutral");return}
    setCameraOn(true);setMsg("Point your camera at the barcode.");setKind("neutral");
    try{
      const reader=new BrowserMultiFormatReader();
      controls.current=await reader.decodeFromVideoDevice(undefined,video.current??undefined,(result)=>{
        if(result){const code=result.getText();stopCamera();setBarcode(code);void check(code)}
      });
    }catch{
      controls.current?.stop();controls.current=null;setCameraOn(false);
      setMsg("The camera did not open. Allow camera access in your browser settings, then try again. You can also type the barcode.");setKind("neutral");
    }
  }
  function stopCamera(){controls.current?.stop();controls.current=null;setCameraOn(false)}
  return <section className="surface scan-panel"><h2>Check a barcode</h2><p>Scan the code, then compare the product name with the item you expect.</p><div className="field-stack"><label><span className="field-label">Product you expect <span style={{textTransform:"none",letterSpacing:0}}>(optional)</span></span><input className="field" value={expected} onChange={e=>setExpected(e.target.value)} placeholder="e.g. oat milk, 1 litre"/></label><label><span className="field-label">Barcode number</span><input className="field code" value={barcode} onChange={e=>setBarcode(e.target.value)} onKeyDown={e=>e.key==="Enter"&&void check()} inputMode="numeric" placeholder="Type or scan the barcode"/></label></div><div className="scan-actions"><button className="button button-primary" onClick={()=>void check()} disabled={busy}>{busy?<LoaderCircle size={14} className="spin"/>:<Search size={14}/>} Check number</button><button className="button" onClick={()=>cameraOn?stopCamera():void startCamera()}><Camera size={14}/> {cameraOn?"Stop camera":"Scan with camera"}</button></div><video ref={video} muted playsInline autoPlay style={{display:cameraOn?"block":"none",width:"100%",borderRadius:6,marginTop:10}}/>{msg&&<div className={"scan-result "+kind}><strong>{kind==="success"?"Looks good":kind==="warning"?"Check this":"About this result"}</strong>{msg}{product&&<div className="catalog-product">{product.image&&<img src={product.image} alt=""/>}<div className="catalog-copy"><b>{product.name}</b><span>{[product.brand,product.detail].filter(Boolean).join(" · ")||"No extra details"}</span></div><button className="button" onClick={()=>void saveProduct()} disabled={saved}>{saved?<Check size={13}/>:<Save size={13}/>} {saved?"Saved":"Save item"}</button></div>}{product&&match&&<div className={"match-line "+match}>{match==="match"?"✓ Name matches":match==="partial"?"~ Some words match":"! Name may differ"} · based on the product name and brand</div>}</div>}</section>;
}
