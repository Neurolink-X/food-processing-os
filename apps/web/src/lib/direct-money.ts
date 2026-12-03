// Fixed decimal strings -> integer gram / paise arithmetic, identical to positive SQL round().
function scaled(value:string,places:number):bigint{
 if(!/^\d+(?:\.\d+)?$/.test(value))throw new Error("Invalid decimal");
 const [whole,fraction=""]=value.split(".");
 if(fraction.length>places)throw new Error("Invalid precision");
 return BigInt(whole)*10n**BigInt(places)+BigInt(fraction.padEnd(places,"0")||"0");
}
export function directTotal(weight:string,price:string,tax:string,freight:string,count:number):string{
 if(!Number.isInteger(count)||count<1||count>100)throw new Error("Invalid pack count");
 const n=BigInt(count),goods=(scaled(weight,3)*scaled(price,2)*n+500n)/1000n;
 const paise=goods+scaled(tax,2)*n+scaled(freight,2);
 return String(paise/100n)+"."+String(paise%100n).padStart(2,"0");
}
