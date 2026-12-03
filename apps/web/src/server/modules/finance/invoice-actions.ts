"use server";
import {redirect} from "next/navigation";
import {isLocale} from "../../../locales/messages";
import {identityClient} from "../identity/client";
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export async function updateInvoice(locale:string,request:string,order:string,command:"record"|"ack",body:FormData){
 const root=isLocale(locale)?`/${locale}`:"/en";
 if(!uuid.test(request)||!uuid.test(order))redirect(root+"/account/rfqs");
 const route=root+"/account/rfqs?request="+request;
 const client=await identityClient(true),session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(root+"/auth/login");
 const field=(key:string)=>{const value=body.get(key);return typeof value==="string"?value.trim():""};
 if(field("confirm")!=="yes")redirect(route+"&invoice=error");
 const result=command==="ack"?await client.rpc("acknowledge_ingredient_invoice",{target_order:order}):await client.rpc("record_ingredient_invoice",{target_order:order,invoice_no:field("number"),issued_on:field("date"),kind:field("kind"),seller_tax_id:field("seller"),buyer_tax_id:field("buyer"),classification:field("hsn"),supply_place:field("place"),seller_location:field("sellerAddress"),buyer_location:field("buyerAddress"),cgst:field("cgst"),sgst:field("sgst"),igst:field("igst"),other_tax:field("other"),source_ref:field("reference")});
 redirect(route+"&invoice="+(result.error?"error":"saved"));
}
