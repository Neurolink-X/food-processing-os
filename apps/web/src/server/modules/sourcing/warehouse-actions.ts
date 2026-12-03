"use server";
import { redirect } from "next/navigation";
import { isLocale } from "../../../locales/messages";
import { identityClient } from "../identity/client";
export async function updateWarehouse(locale:string,command:"add"|"close"|"receive"|"link"|"move"|"count",form:FormData){
 const root=isLocale(locale)?`/${locale}`:"/en";
 const client=await identityClient(true);const session=await client?.auth.getUser();
 if(!client||!session?.data.user?.email_confirmed_at)redirect(`${root}/auth/login`);
 const field=(name:string)=>{const value=form.get(name);return typeof value==="string"?value.trim():""};
 const result=command==="count"?await client.rpc("count_warehouse_receipt",{target_pickup:field("pickup"),count_key:field("count"),source_warehouse:field("source"),actual_kg:field("actual")||null,observation:field("note")}):command==="link"?await client.rpc("link_warehouse_receipt",{target_pickup:field("pickup"),target_listing:field("listing"),confirmed:field("confirmed")==="yes"}):command==="move"?await client.rpc("move_warehouse_receipt",{target_pickup:field("pickup"),movement_key:field("movement"),source_warehouse:field("source"),destination_warehouse:field("destination"),document_ref:field("reference"),observation:field("note"),confirmed:field("confirmed")==="yes"}):command==="receive"?await client.rpc("receive_harvest_at_warehouse",{target_pickup:field("pickup"),target_warehouse:field("warehouse"),target_listing:field("listing")||null,batch:field("batch"),expiry:field("expiry"),received:field("received"),receipt_ref:field("reference"),note:field("note")}):await client.rpc("save_buyer_warehouse",{target_org:field("org"),warehouse_key:field("warehouse"),warehouse_name:field("name")||null,warehouse_address:field("address")||null,should_close:command==="close"});
 redirect(`${root}/account/warehouses?status=${result.error?"error":"saved"}`);
}
