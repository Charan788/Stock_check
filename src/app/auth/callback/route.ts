import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
export async function GET(request:Request){const url=new URL(request.url),code=url.searchParams.get("code"),next=url.searchParams.get("next")||"/dashboard";if(code){const supabase=await createClient(),{error}=await supabase.auth.exchangeCodeForSession(code);if(!error)return NextResponse.redirect(new URL(next.startsWith("/")?next:"/dashboard",url.origin))}return NextResponse.redirect(new URL("/login?error=confirmation",url.origin))}
