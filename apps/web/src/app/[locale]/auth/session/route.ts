import {NextResponse} from "next/server";
import {identityClient} from "../../../../server/modules/identity/client";
export const dynamic="force-dynamic";
export async function GET(){
 const headers={"Cache-Control":"private, no-store","Vary":"Cookie"};
 try{
  const client=await identityClient(true);
  if(!client)return NextResponse.json({signedIn:false},{headers});
  const {data:{user},error}=await client.auth.getUser();
  return NextResponse.json({signedIn:!error&&Boolean(user?.email_confirmed_at&&!user.is_anonymous)},{headers});
 }catch{return NextResponse.json({signedIn:false},{headers,status:503});}
}
