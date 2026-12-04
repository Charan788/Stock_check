"use client";
import { useMemo, useState } from "react";
import { Download, FileUp, Search, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Item={id:string;barcode:string;name:string;brand:string|null;detail:string|null;quantity:number;created_at:string};
type ImportRow={barcode:string;name:string;brand:string|null;quantity:number};

function readCsv(text:string):string[][]{
  const rows:string[][]=[];let row:string[]=[],cell="",quoted=false;
  for(let i=0;i<text.length;i++){
    const char=text[i];
    if(char==='"'&&quoted&&text[i+1]==='"'){cell+='"';i++}
    else if(char==='"')quoted=!quoted;
    else if(char===","&&!quoted){row.push(cell.trim());cell=""}
    else if((char==="\n"||char==="\r")&&!quoted){if(char==="\r"&&text[i+1]==="\n")i++;row.push(cell.trim());if(row.some(Boolean))rows.push(row);row=[];cell=""}
    else cell+=char;
  }
  row.push(cell.trim());if(row.some(Boolean))rows.push(row);return rows;
}

function checkBarcode(raw:string){const barcode=raw.replace(/[\s-]/g,"");if(!/^\d+$/.test(barcode)||![8,12,13,14].includes(barcode.length))return false;let sum=0,weight=3;for(let i=barcode.length-2;i>=0;i--){sum+=Number(barcode[i])*weight;weight=weight===3?1:3}return String((10-sum%10)%10)===barcode.at(-1)}

function parseStockCsv(text:string):{rows:ImportRow[];invalid:number;error:string|null}{
  const table=readCsv(text);if(!table.length)return{rows:[],invalid:0,error:"This file is empty."};
  const headers=table[0].map(x=>x.toLowerCase().replace(/[^a-z0-9]/g,""));
  const find=(...names:string[])=>headers.findIndex(x=>names.includes(x));
  const barcodeColumn=find("barcode","barcodenumber","code","gtin","upc","ean");
  const nameColumn=find("productname","name","product","item");
  const quantityColumn=find("quantity","qty","stock","units","onhand","count");
  const brandColumn=find("brand","maker");
  if(barcodeColumn<0||nameColumn<0||quantityColumn<0)return{rows:[],invalid:0,error:"Add these column names to the first row: barcode, product_name, quantity. Brand is optional."};
  const grouped=new Map<string,ImportRow>();let invalid=0;
  for(const row of table.slice(1)){
    const barcode=(row[barcodeColumn]??"").replace(/[\s-]/g,"");
    const name=(row[nameColumn]??"").trim();
    const quantityText=(row[quantityColumn]??"").trim();
    const quantity=Number(quantityText);
    if(!checkBarcode(barcode)||!name||!/^\d+$/.test(quantityText)||!Number.isSafeInteger(quantity)){invalid++;continue}
    const current=grouped.get(barcode);
    if(current){current.quantity+=quantity;if(!current.brand&&brandColumn>=0)current.brand=(row[brandColumn]??"").trim()||null}
    else grouped.set(barcode,{barcode,name,brand:brandColumn>=0?(row[brandColumn]??"").trim()||null:null,quantity});
  }
  return{rows:[...grouped.values()],invalid,error:null};
}

export function InventoryManager({initialItems,error}:{initialItems:Item[];error:string|null}){
  const [items,setItems]=useState(initialItems),[query,setQuery]=useState(""),[fileName,setFileName]=useState(""),[importRows,setImportRows]=useState<ImportRow[]>([]),[invalidRows,setInvalidRows]=useState(0),[importMessage,setImportMessage]=useState(""),[busy,setBusy]=useState(false);
  const rows=useMemo(()=>items.filter(x=>(x.name+" "+x.barcode+" "+(x.brand||"")).toLowerCase().includes(query.toLowerCase())),[items,query]);
  async function remove(id:string){if(!confirm("Remove this item from your stock list?"))return;const {error}=await createClient().from("products").delete().eq("id",id);if(!error)setItems(items.filter(x=>x.id!==id))}
  function exportCsv(){const body=[["barcode","product_name","quantity","brand"],...rows.map(x=>[x.barcode,x.name,x.quantity,x.brand||""])].map(r=>r.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(",")).join("\r\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([body],{type:"text/csv"}));a.download="stockcheck-stock.csv";a.click();URL.revokeObjectURL(a.href)}
  function downloadTemplate(){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["barcode,product_name,quantity,brand\r\n0745125994680,Milk 1 litre,12,Example Brand\r\n"],{type:"text/csv"}));a.download="stockcheck-stock-template.csv";a.click();URL.revokeObjectURL(a.href)}
  async function chooseFile(file?:File){if(!file)return;setFileName(file.name);setImportMessage("");setImportRows([]);if(file.size>5*1024*1024){setImportMessage("This file is too big. Choose a file under 5 MB.");return}const parsed=parseStockCsv(await file.text());if(parsed.error){setImportMessage(parsed.error);return}setImportRows(parsed.rows);setInvalidRows(parsed.invalid);setImportMessage(parsed.rows.length?"Check the preview, then import these starting stock counts.":"No usable rows found. Check the barcode numbers, names, and quantities.")}
  async function importStock(){if(!importRows.length)return;const client=createClient(),{data}=await client.auth.getUser();if(!data.user)return;setBusy(true);let saved=0;for(let i=0;i<importRows.length;i+=250){const chunk=importRows.slice(i,i+250).map(x=>({...x,owner_id:data.user!.id}));const {error}=await client.from("products").upsert(chunk,{onConflict:"owner_id,barcode"});if(error){setImportMessage("Saved "+saved+" of "+importRows.length+" items. Could not save the rest. Ask your app admin for help, then import the same file again.");setBusy(false);return}saved+=chunk.length}const {data:fresh}=await client.from("products").select("*").eq("owner_id",data.user.id).order("created_at",{ascending:false});if(fresh)setItems(fresh as Item[]);setImportMessage("Imported "+saved+" items"+(invalidRows?". Skipped "+invalidRows+" rows with missing or incorrect details.":"."));setImportRows([]);setBusy(false)}
  return <><section className="surface scan-panel stock-import"><div className="surface-head" style={{padding:"0 0 12px",marginBottom:12}}><div><h2>Load your current stock</h2><p>Upload a CSV with each item’s barcode, name, and quantity. Matching barcodes update the amount in your list.</p></div><button className="button" onClick={downloadTemplate}><Download size={13}/> Get sample file</button></div><label className="button"><FileUp size={13}/> Choose stock CSV<input type="file" accept=".csv,text/csv" hidden onChange={e=>void chooseFile(e.target.files?.[0])}/></label>{fileName&&<span className="hint" style={{marginLeft:8}}>{fileName}</span>}{importMessage&&<div className="hint">{importMessage}</div>}{importRows.length>0&&<><div className="hint">Preview: {importRows.length} items ready{invalidRows?", "+invalidRows+" rows will be skipped":""}. The import adds new barcodes and replaces the saved quantity for barcodes in this file. Items not in the file stay in your list.</div><div className="table-scroll"><table><thead><tr><th>Barcode</th><th>Product</th><th>Quantity</th><th>Brand</th></tr></thead><tbody>{importRows.slice(0,5).map(x=><tr key={x.barcode}><td className="code">{x.barcode}</td><td>{x.name}</td><td>{x.quantity}</td><td>{x.brand||"—"}</td></tr>)}</tbody></table>{importRows.length>5&&<small>Showing 5 of {importRows.length} items.</small>}</div><button className="button button-primary" onClick={()=>void importStock()} disabled={busy}>{busy?"Importing…":"Import stock list"}</button></>}</section><div className="table-shell"><div className="surface-head"><div className="table-tools"><div className="field" style={{display:"flex",alignItems:"center",gap:7}}><Search size={13}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by item or barcode" style={{border:0,outline:0,width:"100%",background:"transparent",fontSize:10}}/></div><button className="button" onClick={exportCsv}><Download size={13}/> Download CSV</button></div><span className="eyebrow">{items.length} ITEMS</span></div>{error?<div className="empty-state">The stock list is not ready yet. Ask your app admin for help.</div>:rows.length?<div className="table-scroll"><table><thead><tr><th>Product</th><th>Barcode</th><th>In stock</th><th>Brand / details</th><th>Added</th><th></th></tr></thead><tbody>{rows.map(x=><tr key={x.id}><td><b>{x.name}</b></td><td className="code">{x.barcode}</td><td>{x.quantity}</td><td>{[x.brand,x.detail].filter(Boolean).join(" · ")||"—"}</td><td>{new Date(x.created_at).toLocaleDateString()}</td><td><button className="button danger" onClick={()=>void remove(x.id)} aria-label={"Remove "+x.name}><Trash2 size={13}/></button></td></tr>)}</tbody></table></div>:<div className="empty-state">No saved items yet. Upload a stock CSV or scan a product to add it.</div>}</div></>;
}
