import {createServerClient} from "@supabase/ssr";
import {NextResponse,type NextRequest} from "next/server";
export async function proxy(request:NextRequest){
  let response=NextResponse.next({request});
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key)return response;
  const supabase=createServerClient(url,key,{cookies:{
    getAll:()=>request.cookies.getAll(),
    setAll(items){items.forEach(({name,value})=>request.cookies.set(name,value));response=NextResponse.next({request});items.forEach(({name,value,options})=>response.cookies.set(name,value,options))}
  }});
  const {data}=await supabase.auth.getClaims();
  if(!data?.claims?.sub){const login=new URL("/login",request.url);login.searchParams.set("next",request.nextUrl.pathname);return NextResponse.redirect(login)}
  if(request.nextUrl.pathname.startsWith("/admin")&&(data.claims.app_metadata as Record<string,unknown>|undefined)?.role!=="admin")return NextResponse.redirect(new URL("/dashboard?notice=admin-required",request.url));
  return response;
}
export const config={matcher:["/dashboard/:path*","/inventory/:path*","/batch/:path*","/settings/:path*","/admin/:path*"]};
