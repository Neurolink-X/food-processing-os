-- Owner/manager operational analytics, exact amounts as strings, no currency mixing or revenue claims.
create function public.organisation_commerce_metrics(org uuid,start_on date,end_on date)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb; lo timestamptz; hi timestamptz;
begin
 perform food_identity.require_team_role(org,array['owner','manager']);
 if start_on is null or end_on is null or not isfinite(start_on) or not isfinite(end_on) or end_on<start_on or end_on-start_on>365 or end_on>(now() at time zone 'Asia/Kolkata')::date then raise exception 'Invalid reporting period' using errcode='22023';end if;
 lo:=start_on::timestamp at time zone 'Asia/Kolkata';hi:=(end_on+1)::timestamp at time zone 'Asia/Kolkata';
 select jsonb_build_object(
 'purchases', (select jsonb_build_object('orders',count(*),'quoted_inr',coalesce(sum(landed_total_inr),0)::text) from public.ingredient_purchase_orders where buyer_id=org and issued_at>=lo and issued_at<hi),
 'sales', (select jsonb_build_object('orders',count(*),'quoted_inr',coalesce(sum(landed_total_inr),0)::text) from public.ingredient_purchase_orders where supplier_id=org and issued_at>=lo and issued_at<hi),
 'checkouts',(select count(*) from public.ingredient_checkouts where buyer_id=org and created_at>=lo and created_at<hi),
 'manufacturing_projects',(select count(*) from public.manufacturing_projects where (buyer_id=org or manufacturer_id=org) and created_at>=lo and created_at<hi),
 'domestic_shipment_receipts',(select count(*) from public.ingredient_shipments s join public.ingredient_purchase_orders p on p.id=s.order_id where p.buyer_id=org and s.delivered_at>=lo and s.delivered_at<hi),
 'export_payments',(select coalesce(jsonb_agg(to_jsonb(t) order by currency,direction),'[]'::jsonb) from (
 select p.currency,case when e.buyer_id=org then 'outbound' else 'inbound' end as direction,count(*) as records,sum(p.amount)::text as matched_amount
 from public.export_payment_records p join public.harvest_enquiries e on e.id=p.enquiry_id
 where (e.buyer_id=org or e.supplier_id=org) and p.status='matched' and p.decided_at>=lo and p.decided_at<hi
 group by p.currency,case when e.buyer_id=org then 'outbound' else 'inbound' end
 )t)
 ) into result;
 return result;
end $$;
revoke all on function public.organisation_commerce_metrics(uuid,date,date) from public,anon,authenticated;
grant execute on function public.organisation_commerce_metrics(uuid,date,date) to authenticated;
