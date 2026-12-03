type Selection = {id:string;group_id:string|null};
export function checkoutCents(value:string):bigint|null {
  const match=/^(\d{1,24})(?:\.(\d{1,2}))?$/.exec(value);
  if(!match)return null;
  const amount=BigInt(match[1])*100n+BigInt((match[2]??"").padEnd(2,"0"));
  return amount>0n?amount:null;
}
export function checkoutDecimal(value:bigint):string {
  if(value<0n)throw new RangeError("Negative checkout amount");
  return (value/100n).toString()+"."+(value%100n).toString().padStart(2,"0");
}
export function toggleCheckoutQuote(selected:string[],quote:Selection,quotes:Selection[]):string[] {
  if(selected.includes(quote.id))return selected.filter(id=>id!==quote.id);
  const remaining=selected.filter(id=>!quote.group_id||quotes.find(q=>q.id===id)?.group_id!==quote.group_id);
  return remaining.length>=10?selected:[...remaining,quote.id];
}
