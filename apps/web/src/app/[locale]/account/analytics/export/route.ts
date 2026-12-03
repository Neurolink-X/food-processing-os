import {identityClient} from "../../../../../server/modules/identity/client";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i,date=/^\d{4}-\d{2}-\d{2}$/;
export async function GET(request:Request){
 const client=await identityClient(),session=await client?.auth.getUser();if(!client||!session?.data.user?.email_confirmed_at)return new Response("Unauthorized",{status:401,headers});
 const query=new URL(request.url).searchParams,org=query.get("org")??"",from=query.get("from")??"",to=query.get("to")??"";
 if(!uuid.test(org)||!date.test(from)||!date.test(to))return new Response("Invalid request",{status:400,headers});
 const result=await client.rpc("enterprise_metrics_export",{org,start_on:from,end_on:to});
 if(result.error||!result.data)return new Response("Report unavailable",{status:result.error?.code==="42501"?403:400,headers});
 const m=result.data;
 const rows:string[][]=[["metric","currency","direction","value"],["purchase_orders","","",String(m.purchases.orders)],["purchase_commitment","INR","",m.purchases.quoted_inr],["sales_orders","","",String(m.sales.orders)],["sales_commitment","INR","",m.sales.quoted_inr],["checkouts","","",String(m.checkouts)],["manufacturing_projects","","",String(m.manufacturing_projects)],["domestic_shipment_receipts","","",String(m.domestic_shipment_receipts)]];
 for(const p of m.export_payments)rows.push(["matched_export_payment",String(p.currency),String(p.direction),String(p.matched_amount)]);
 // Only fixed metric names and validated numeric/currency data may enter the CSV.
 if(rows.slice(1).some(r=>!r.every(v=>typeof v==="string"&&/^[A-Za-z0-9_.-]*$/.test(v))||!/^[0-9]+(?:\.[0-9]+)?$/.test(r[3])))return new Response("Report unavailable",{status:500,headers});
 return new Response(rows.map(r=>r.join(",")).join("\r\n")+"\r\n",{headers:{...headers,"Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="enterprise-commerce.csv"'}});
}
