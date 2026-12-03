// Only explicit commercial destinations are accepted; never allow an external or arbitrary redirect.
export function safeQuoteReturn(locale:string,value:unknown):string {
 if(typeof value!=="string"||value.length>180||!["en","hi"].includes(locale))return "";
 const match=value.match(/^\/(en|hi)\/account\/(rfqs\?listing=|manufacturing\?maker=|services\?offer=|sourcing\?offer=)([\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/i);
 return match&&match[1]===locale?value:"";
}
