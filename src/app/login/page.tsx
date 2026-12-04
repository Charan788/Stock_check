import {Suspense} from "react";
import {LoginForm} from "@/components/login-form";
export default function LoginPage(){return <main className="auth-page"><div className="auth-brand"><span className="brand-mark">S</span>stockcheck</div><section className="auth-card"><div className="eyebrow">STOCKCHECK</div><h1>Sign in to StockCheck.</h1><p>Check barcodes and keep a list of products.</p><Suspense fallback={<p>Loading sign in…</p>}><LoginForm/></Suspense></section><div className="auth-foot">BARCODE OPERATIONS · GS1 CHECK DIGITS · SUPABASE AUTH</div></main>}
