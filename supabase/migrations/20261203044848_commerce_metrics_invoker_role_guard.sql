CREATE OR REPLACE FUNCTION public.organisation_commerce_metrics(org uuid, start_on date, end_on date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare result jsonb; lo timestamptz; hi timestamptz;
begin
 if food_identity.verified_actor_email() is null or not exists(select 1 from public.organisation_memberships m where m.organisation_id=org and m.user_id=auth.uid() and m.role in('owner','manager')) then raise exception 'Owner or manager required' using errcode='42501';end if;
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
end $function$
