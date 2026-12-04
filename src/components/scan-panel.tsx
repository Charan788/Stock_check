"use client";

import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import type { IScannerControls } from "@zxing/browser";
import { Camera, Check, LoaderCircle, Search, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Product = { name: string; brand: string; detail: string; image: string | null };
type Kind = "success" | "warning" | "neutral";

function checkDigit(input: string) {
  const code = input.replace(/[\s-]/g, "");
  if (!/^\d+$/.test(code) || ![8, 12, 13, 14].includes(code.length)) return { supported: false, valid: false, expected: "" };
  let sum = 0;
  let weight = 3;
  for (let i = code.length - 2; i >= 0; i--) {
    sum += Number(code[i]) * weight;
    weight = weight === 3 ? 1 : 3;
  }
  const expected = String((10 - (sum % 10)) % 10);
  return { supported: true, valid: expected === code.at(-1), expected };
}

function compare(expected: string, product: Product) {
  if (!expected.trim()) return null;
  const words = expected.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  if (!words.length) return null;
  const haystack = (product.name + " " + product.brand).toLowerCase();
  const ratio = words.filter((word) => haystack.includes(word)).length / words.length;
  return ratio === 1 ? "match" : ratio >= 0.5 ? "partial" : "mismatch";
}

export function ScanPanel() {
  const [barcode, setBarcode] = useState("");
  const [expected, setExpected] = useState("");
  const [receiveQty, setReceiveQty] = useState("1");
  const [stockQuantity, setStockQuantity] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [msg, setMsg] = useState("");
  const [kind, setKind] = useState<Kind>("neutral");
  const [product, setProduct] = useState<Product | null>(null);
  const [match, setMatch] = useState<"match" | "partial" | "mismatch" | null>(null);
  const [received, setReceived] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const controls = useRef<IScannerControls | null>(null);

  useEffect(() => () => controls.current?.stop(), []);

  async function logScan(client: ReturnType<typeof createClient>, code: string, status: string, expect: string, found: string) {
    try {
      const { data } = await client.auth.getUser();
      if (data.user) {
        await client.from("scan_events").insert({
          owner_id: data.user.id,
          barcode: code,
          expected_name: expect || null,
          matched_name: found || null,
          status,
        });
      }
    } catch {
      // Saving the scan history should never hold up the stock check.
    }
  }

  async function findOnlineProduct(code: string) {
    try {
      const response = await fetch(
        "https://world.openfoodfacts.org/api/v2/product/" + encodeURIComponent(code) + ".json?fields=product_name,brands,image_front_small_url,categories,quantity",
        { signal: AbortSignal.timeout(4500) },
      );
      const json = await response.json();
      if (json.status !== 1 || !json.product) return;
      const found: Product = {
        name: json.product.product_name || "",
        brand: json.product.brands || "",
        detail: json.product.quantity || json.product.categories || "",
        image: json.product.image_front_small_url || null,
      };
      if (!found.name) return;
      setProduct((current) => current && !current.name ? found : current);
      setMatch(compare(expected, found));
      setMsg((current) => current.startsWith("This barcode is not in your stock list yet.") && !expected.trim()
        ? "This barcode is not in your stock list yet. We found " + found.name + " online. Check it, then add the delivery amount."
        : current);
    } catch {
      // Online lookup is optional. The user can still name and add the item.
    }
  }

  async function check(value = barcode) {
    const code = value.replace(/[\s-]/g, "");
    setBarcode(code);
    setProduct(null);
    setMatch(null);
    setStockQuantity(null);
    setReceived(false);
    setReceiveQty("1");
    if (!code) {
      setMsg("Type a barcode or scan one with your camera.");
      setKind("warning");
      return;
    }

    const result = checkDigit(code);
    const client = createClient();
    if (!result.supported) {
      setMsg("Enter an 8, 12, 13, or 14 digit barcode.");
      setKind("warning");
      void logScan(client, code, "unsupported", expected, "");
      return;
    }
    if (!result.valid) {
      setMsg("The last digit does not match. It should be " + result.expected + ". Check the number and try again.");
      setKind("warning");
      void logScan(client, code, "invalid", expected, "");
      return;
    }

    setBusy(true);
    setMsg("Checking your stock list…");
    setKind("neutral");
    try {
      const { data: auth, error: authError } = await client.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Please sign in again to check your stock list.");

      const { data: item, error } = await client
        .from("products")
        .select("id,barcode,name,brand,detail,image_url,quantity")
        .eq("owner_id", auth.user.id)
        .eq("barcode", code)
        .maybeSingle();
      if (error) throw error;

      if (item) {
        const saved: Product = { name: item.name, brand: item.brand || "", detail: item.detail || "", image: item.image_url || null };
        const verdict = compare(expected, saved);
        setProduct(saved);
        setStockQuantity(item.quantity);
        setMatch(verdict);
        setMsg(verdict === "mismatch"
          ? "This barcode is saved as " + item.name + " (" + item.quantity + " in stock), but that differs from the name you expected."
          : "This barcode matches " + item.name + " in your stock list. You have " + item.quantity + " in stock.");
        setKind(verdict === "mismatch" ? "warning" : "success");
        setBusy(false);
        void logScan(client, code, verdict === "mismatch" ? "mismatch" : verdict === "match" ? "match" : "valid", expected, item.name);
        return;
      }

      // Show the add form immediately; the public catalog is only an optional helper.
      const starter: Product = { name: expected.trim(), brand: "", detail: "", image: null };
      setProduct(starter);
      setStockQuantity(null);
      setMatch(null);
      setMsg(starter.name
        ? "This barcode is not in your stock list yet. Check the product name and enter how many arrived."
        : "This barcode is not in your stock list yet. Type its name and how many arrived, then add it.");
      setKind("neutral");
      setBusy(false);
      void logScan(client, code, "valid", expected, "");
      if (!starter.name) void findOnlineProduct(code);
    } catch (error) {
      setMsg(error instanceof Error && error.message.includes("sign in")
        ? error.message
        : "Could not load your stock list. Check your connection, refresh, and try again.");
      setKind("warning");
      setBusy(false);
    }
  }

  async function receiveStock() {
    const amount = Number(receiveQty);
    const name = product?.name.trim();
    if (!product || !name) {
      setMsg("Type the product name above before adding it to your stock list.");
      setKind("warning");
      return;
    }
    if (!Number.isSafeInteger(amount) || amount < 1) {
      setMsg("Enter a quantity of 1 or more.");
      setKind("warning");
      return;
    }

    const client = createClient();
    setBusy(true);
    setMsg("Adding " + amount + " to your stock…");
    setKind("neutral");
    try {
      const { data, error } = await client.rpc("receive_stock", {
        p_barcode: barcode.replace(/[\s-]/g, ""),
        p_product_name: name,
        p_brand: product.brand || null,
        p_quantity: amount,
      });
      if (error) throw error;
      const updated = Array.isArray(data) ? data[0] : data;
      const quantity = updated?.quantity ?? (stockQuantity ?? 0) + amount;
      setStockQuantity(quantity);
      setReceived(true);
      setMsg("Added " + amount + " to your stock. You now have " + quantity + " in stock.");
      setKind("success");
    } catch (error) {
      console.error("Stock update failed:", error);
      setMsg("Stock was not updated. Check that the Supabase stock setup SQL has been run, then try again.");
      setKind("warning");
    } finally {
      setBusy(false);
    }
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMsg("This browser cannot open the camera. Open StockCheck in Safari or Chrome, or type the barcode instead.");
      setKind("neutral");
      return;
    }
    setCameraOn(true);
    setMsg("Point your camera at the barcode.");
    setKind("neutral");
    try {
      const reader = new BrowserMultiFormatReader();
      controls.current = await reader.decodeFromVideoDevice(undefined, video.current ?? undefined, (result) => {
        if (result) {
          const code = result.getText();
          stopCamera();
          setBarcode(code);
          void check(code);
        }
      });
    } catch {
      controls.current?.stop();
      controls.current = null;
      setCameraOn(false);
      setMsg("The camera did not open. Allow camera access in your browser settings, then try again. You can also type the barcode.");
      setKind("neutral");
    }
  }

  function stopCamera() {
    controls.current?.stop();
    controls.current = null;
    setCameraOn(false);
  }

  return (
    <section className="surface scan-panel">
      <h2>Check new stock</h2>
      <p>Scan an item to see if it is on your stock list and how many you already have.</p>
      <div className="field-stack">
        <label>
          <span className="field-label">Product you expect <span style={{ textTransform: "none", letterSpacing: 0 }}>(optional)</span></span>
          <input className="field" value={expected} onChange={(event) => setExpected(event.target.value)} placeholder="e.g. oat milk, 1 litre" />
        </label>
        <label>
          <span className="field-label">Barcode number</span>
          <input className="field code" value={barcode} onChange={(event) => setBarcode(event.target.value)} onKeyDown={(event) => event.key === "Enter" && void check()} inputMode="numeric" placeholder="Type or scan the barcode" />
        </label>
      </div>
      <div className="scan-actions">
        <button className="button button-primary" onClick={() => void check()} disabled={busy}>{busy ? <LoaderCircle size={14} className="spin" /> : <Search size={14} />} Check stock</button>
        <button className="button" onClick={() => cameraOn ? stopCamera() : void startCamera()}><Camera size={14} /> {cameraOn ? "Stop camera" : "Scan with camera"}</button>
      </div>
      <video ref={video} muted playsInline autoPlay style={{ display: cameraOn ? "block" : "none", width: "100%", borderRadius: 6, marginTop: 10 }} />
      {msg && <div className={"scan-result " + kind}>
        <strong>{kind === "success" ? "Stock checked" : kind === "warning" ? "Check this" : "Stock check"}</strong>
        {msg}
        {product && <div className="catalog-product">
          {product.image && <img src={product.image} alt="" />}
          <div className="catalog-copy">
            {stockQuantity === null
              ? <label><b>Product name</b><input className="field" value={product.name} onChange={(event) => setProduct({ ...product, name: event.target.value })} placeholder="Type the product name" /></label>
              : <b>{product.name}</b>}
            <span>{stockQuantity === null ? "Not in your stock list yet" : stockQuantity + " currently in stock"}{product.brand ? " · " + product.brand : ""}{product.detail ? " · " + product.detail : ""}</span>
          </div>
        </div>}
        {product && <div className="receive-row">
          <label><span className="field-label">How many arrived?</span><input className="field" type="number" min="1" step="1" value={receiveQty} onChange={(event) => { setReceiveQty(event.target.value); setReceived(false); }} /></label>
          <button className="button button-primary" onClick={() => void receiveStock()} disabled={busy || received}>{busy ? <LoaderCircle size={14} className="spin" /> : received ? <Check size={13} /> : <Save size={13} />}{received ? "Added to stock" : "Add delivery"}</button>
        </div>}
        {product && match && <div className={"match-line " + match}>{match === "match" ? "✓ Name matches" : match === "partial" ? "~ Some words match" : "! Name may differ"} · compared with the product name and brand</div>}
      </div>}
    </section>
  );
}
