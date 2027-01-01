import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { makeHandler } from "./handler.mjs";
const url=Deno.env.get("SUPABASE_URL")!;
const anon=Deno.env.get("SUPABASE_ANON_KEY")!;
const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const authOptions={persistSession:false,autoRefreshToken:false,detectSessionInUrl:false};
const scoped=(token:string)=>createClient(url,anon,{auth:authOptions,global:{headers:{Authorization:`Bearer ${token}`}}});
const admin=createClient(url,service,{auth:authOptions});
Deno.serve(makeHandler({
 authenticate:async(token:string)=>{
  const {data,error}=await scoped(token).auth.getUser(token);
  return error?null:data.user;
 },
 canDelete:async(token:string)=>{
  const {data,error}=await scoped(token).rpc("arcade_self_delete_allowed");
  if(error)throw Error("Authorization check unavailable");
  return data===true;
 },
 deleteUser:async(id:string)=>{
  // Only the verified caller ID is used. No ID is read from the request body.
  const {error}=await admin.auth.admin.deleteUser(id,false);
  if(error)throw Error("Deletion failed");
 }
}));
