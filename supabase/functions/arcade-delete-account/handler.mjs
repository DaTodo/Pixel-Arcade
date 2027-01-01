// Dependency-injected handler so destructive paths can be tested without a live database.
const allowedOrigin='https://retroplayforge.com';
export function makeHandler({authenticate,canDelete,deleteUser}) {
 return async request => {
  const origin=request.headers.get('Origin');
  const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info'};
  if(origin===allowedOrigin)headers['Access-Control-Allow-Origin']=allowedOrigin;
  const reply=(status,message)=>new Response(JSON.stringify({ok:status===200,message}),{status,headers});
  if(origin&&origin!==allowedOrigin)return reply(403,'Origin not allowed.');
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(request.method!=='POST')return reply(405,'POST required.');
  const auth=request.headers.get('Authorization')||'';
  if(!auth.startsWith('Bearer ')||auth.length>12000)return reply(401,'Sign in again to continue.');
  const token=auth.slice(7);
  try{
   const user=await authenticate(token);
   if(!user?.id)return reply(401,'Sign in again to continue.');
   let data;
   try{const raw=await request.text();if(raw.length>128)return reply(400,'Invalid confirmation.');data=JSON.parse(raw)}catch{return reply(400,'Invalid confirmation.')}
   if(!data||data.confirmation!=='DELETE'||Object.keys(data).length!==1)return reply(400,'Type DELETE to confirm.');
   if(await canDelete(token)!==true)return reply(403,'Deletion requires a fresh password sign-in and a non-administrator account.');
   await deleteUser(user.id);
   return reply(200,'Account deleted.');
  }catch{return reply(503,'Account deletion could not be completed. Please sign in again or contact support.')}
 };
}
