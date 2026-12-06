// Only explicit commercial destinations are accepted; never allow an external or arbitrary redirect.
export function safeQuoteReturn(locale:string,value:unknown):string {
 if(typeof value!=="string"||value.length>180||!["en","hi"].includes(locale))return "";
 const match=value.match(/^\/(en|hi)\/account\/(rfqs\?listing=|manufacturing\?maker=|services\?offer=|sourcing\?offer=|direct\?offer=)([\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})(?:&kind=(contract|private_label))?$/i);
 return match&&match[1]===locale&&(!match[4]||match[2]==="manufacturing?maker=")?value:"";
}
